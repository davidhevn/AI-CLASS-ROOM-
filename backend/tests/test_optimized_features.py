"""
Unit tests for optimized features: Caching, Hybrid Search, and Re-ranking.
Follows TDD approach.
"""

from unittest.mock import MagicMock, patch

import pytest

from app.services.rag_service import re_rank_chunks, retrieve_chunks
from app.utils.cache import SimpleCache

# ─────────────────────────────────────────────
# Cache Tests
# ─────────────────────────────────────────────


def test_simple_cache_set_get():
    cache = SimpleCache(default_ttl=10)
    cache.set("test_key", "test_value")
    assert cache.get("test_key") == "test_value"
    assert cache.get("non_existent") is None


def test_simple_cache_expiration():
    import time

    cache = SimpleCache(default_ttl=1)
    cache.set("test_key", "test_value")
    time.sleep(1.1)
    assert cache.get("test_key") is None


def test_simple_cache_invalidate_prefix():
    cache = SimpleCache()
    cache.set("q_cache:1:a", "val1")
    cache.set("q_cache:1:b", "val2")
    cache.set("q_cache:2:a", "val3")

    count = cache.invalidate_prefix("q_cache:1")
    assert count == 2
    assert cache.get("q_cache:1:a") is None
    assert cache.get("q_cache:1:b") is None
    assert cache.get("q_cache:2:a") == "val3"


# ─────────────────────────────────────────────
# RAG Optimization Tests
# ─────────────────────────────────────────────


def test_hybrid_search_calls_both(mock_supabase):
    # Setup mock responses
    mock_supabase.rpc.return_value.execute.return_value.data = [
        {"id": "v1", "chunk_text": "vector match", "similarity": 0.9}
    ]

    # In conftest, mock_supabase.table is a function that returns a mock
    # So we need to set the behavior of the returned mock
    table_mock = mock_supabase.table("document_chunks")
    table_mock.select.return_value.eq.return_value.ilike.return_value.limit.return_value.execute.return_value.data = [
        {"id": "k1", "chunk_text": "keyword match"}
    ]

    # We must ensure mock_supabase.table returns our configured mock when called
    mock_supabase.table = MagicMock(return_value=table_mock)

    query_vec = [0.1] * 768
    results = retrieve_chunks("lec1", query_vec, mock_supabase, query_text="test")

    assert len(results) == 2
    assert results[0]["id"] == "v1"
    assert results[1]["id"] == "k1"
    assert results[1]["similarity"] == 0.5


@patch("google.generativeai.GenerativeModel")
def test_re_ranking_logic(mock_model_class):
    # Setup mock LLM
    mock_model = MagicMock()
    mock_model_class.return_value = mock_model
    mock_model.generate_content.return_value.text = "1, 0"  # Reverse order

    chunks = [
        {"id": "c0", "chunk_text": "first chunk"},
        {"id": "c1", "chunk_text": "second chunk"},
        {"id": "c2", "chunk_text": "third chunk"},
    ]

    ranked = re_rank_chunks("query", chunks, "fake_key", top_k=2)

    assert len(ranked) == 2
    assert ranked[0]["id"] == "c1"  # Selected first by LLM
    assert ranked[1]["id"] == "c0"  # Selected second by LLM


# ─────────────────────────────────────────────
# Integration with Router (Mocked)
# ─────────────────────────────────────────────


@pytest.mark.asyncio
@patch("app.routers.lectures.get_supabase_admin")
async def test_question_gen_cache_hit(mock_get_admin, client, mock_supabase_admin):
    mock_get_admin.return_value = mock_supabase_admin
    # 1. Setup mock data
    profile_data = {"id": "teacher-uuid-001", "role": "teacher"}
    lecture_data = {
        "teacher_id": "teacher-uuid-001",
        "transcript": "Some transcript content",
        "title": "Test Lecture",
    }

    # Custom side effect for table()
    def table_side_effect(name):
        mock = MagicMock()
        # Mock the chainable methods
        mock.select.return_value = mock
        mock.eq.return_value = mock
        mock.single.return_value = mock
        mock.execute.return_value = MagicMock(
            data=profile_data if name == "profiles" else lecture_data
        )
        return mock

    mock_supabase_admin.table = table_side_effect
    mock_supabase_admin.auth.get_user.return_value.user.id = "teacher-uuid-001"

    # 2. Pre-set cache
    from app.utils.cache import get_question_cache

    cache = get_question_cache()
    lecture_id = "lec-123"
    cache_key = f"q_cache:{lecture_id}:5:mcq:mixed:vi"
    cached_data = [{"content": "Cached Question"}]
    cache.set(cache_key, cached_data)

    # 3. Call endpoint
    headers = {"Authorization": "Bearer fake-token"}
    response = client.post(
        f"/api/lectures/{lecture_id}/generate-questions",
        json={"count": 5, "question_type": "mcq"},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["data"]["questions"][0]["content"] == "Cached Question"
    assert "cache" in response.json()["message"].lower()
