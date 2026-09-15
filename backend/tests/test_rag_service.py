"""
Unit and Integration Tests for RAG and Embedding Services.
Tests text chunking, embedding generation, hybrid chunk retrieval, context window assembly, and prompt building.
"""

from unittest.mock import MagicMock, patch
import pytest

from app.services.embedding_service import (
    chunk_text,
    _simple_chunk,
    embed_text,
    CHUNK_SIZE,
    CHUNK_OVERLAP,
)
from app.services.rag_service import (
    _make_excerpt,
    build_context,
    retrieve_chunks,
    MAX_CONTEXT_CHARS,
)


# ============================
# TEST: Text Chunking
# ============================

class TestChunking:
    """Test text chunking with overlapping windows."""

    def test_empty_text_chunking(self):
        assert chunk_text("") == []
        assert chunk_text("   ") == []

    def test_short_text_single_chunk(self):
        short_text = "Đây là bài giảng về Trí tuệ nhân tạo."
        chunks = chunk_text(short_text)
        assert len(chunks) == 1
        assert chunks[0] == short_text

    def test_overlap_and_size_bounds(self):
        text = "ABCDEFGHIJ" * 200  # 2000 chars
        chunks = _simple_chunk(text, size=500, overlap=100)
        assert len(chunks) >= 4
        # Verify first chunk length
        assert len(chunks[0]) == 500
        # Verify overlap presence in second chunk
        overlap_part = chunks[0][-100:]
        assert chunks[1].startswith(overlap_part)

    def test_invalid_chunk_size_returns_empty(self):
        assert _simple_chunk("some text", size=0, overlap=0) == []
        assert _simple_chunk("some text", size=-10, overlap=5) == []


# ============================
# TEST: Embedding Generation
# ============================

class TestEmbeddingGeneration:
    """Test embedding service vector generation."""

    @patch("app.config.get_settings")
    def test_embed_text_missing_key(self, mock_settings):
        settings = MagicMock()
        settings.GEMINI_API_KEY = ""
        mock_settings.return_value = settings

        res = embed_text("Hello world")
        assert res is None

    @patch("google.generativeai.embed_content")
    @patch("google.generativeai.configure")
    @patch("app.config.get_settings")
    def test_embed_text_success(self, mock_settings, mock_configure, mock_embed):
        settings = MagicMock()
        settings.GEMINI_API_KEY = "test-key"
        mock_settings.return_value = settings
        mock_embed.return_value = {"embedding": [0.1, 0.2, 0.3]}

        vector = embed_text("Khái niệm Machine Learning")
        assert vector == [0.1, 0.2, 0.3]
        mock_embed.assert_called_once()


# ============================
# TEST: Context Window Assembly
# ============================

class TestContextBuilding:
    """Test RAG context formatting and excerpt extraction."""

    def test_make_excerpt_short_text(self):
        text = "Học máy là một nhánh của AI."
        excerpt = _make_excerpt(text, max_chars=100)
        assert excerpt == text

    def test_make_excerpt_long_text_truncation(self):
        text = "A" * 300
        excerpt = _make_excerpt(text, max_chars=50)
        assert len(excerpt) <= 50
        assert excerpt.endswith("…")

    def test_build_context_with_summary_and_chunks(self):
        summary = "Bản tóm tắt tổng quan về mạng nơ-ron."
        chunks = [
            {"id": "c1", "chunk_text": "Mạng nơ-ron có nhiều lớp.", "chunk_index": 0, "page_number": 1, "similarity": 0.95},
            {"id": "c2", "chunk_text": "Backpropagation dùng để cập nhật trọng số.", "chunk_index": 1, "page_number": 2, "similarity": 0.88},
        ]

        context, sources = build_context(chunks, lecture_summary=summary)

        assert "[Tóm tắt bài giảng]" in context
        assert summary in context
        assert "[1] Mạng nơ-ron có nhiều lớp." in context
        assert "[2] Backpropagation dùng để cập nhật trọng số." in context
        assert len(sources) == 2
        assert sources[0]["ord"] == 1
        assert sources[0]["chunk_index"] == 0
        assert sources[1]["ord"] == 2

    def test_build_context_budget_overflow_handling(self):
        huge_chunk = "Z" * (MAX_CONTEXT_CHARS + 500)
        chunks = [
            {"id": "c1", "chunk_text": huge_chunk, "chunk_index": 0},
            {"id": "c2", "chunk_text": "Extra chunk", "chunk_index": 1},
        ]
        context, sources = build_context(chunks)
        # Should stop before exceeding MAX_CONTEXT_CHARS
        assert len(context) <= MAX_CONTEXT_CHARS + 100
        assert len(sources) == 0  # Huge chunk skipped or truncated


# ============================
# TEST: Hybrid Chunk Retrieval
# ============================

class TestHybridRetrieval:
    """Test vector + keyword chunk retrieval."""

    def test_vector_and_keyword_deduplication(self):
        admin = MagicMock()
        # Vector search returns c1 and c2
        admin.rpc().execute.return_value.data = [
            {"id": "c1", "chunk_text": "Text 1", "similarity": 0.9},
            {"id": "c2", "chunk_text": "Text 2", "similarity": 0.8},
        ]
        # Keyword search returns c2 (duplicate) and c3
        admin.table().select().eq().ilike().limit().execute.return_value.data = [
            {"id": "c2", "chunk_text": "Text 2"},
            {"id": "c3", "chunk_text": "Text 3"},
        ]

        chunks = retrieve_chunks(
            lecture_id="lec-1",
            query_embedding=[0.1, 0.2],
            supabase_admin=admin,
            query_text="Text",
        )

        # Total unique chunks should be 3: c1, c2, c3
        assert len(chunks) == 3
        chunk_ids = [c["id"] for c in chunks]
        assert chunk_ids == ["c1", "c2", "c3"]
