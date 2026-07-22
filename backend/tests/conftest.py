"""
Pytest configuration and shared fixtures for AI Class Room backend tests.
Provides mock Supabase client, test app, and authentication helpers.
"""

import os
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

os.environ["TESTING"] = "true"

# ─────────────────────────────────────────────
# Mock Supabase Client Factory
# ─────────────────────────────────────────────


def create_mock_supabase():
    """Create a fully mocked Supabase client with chainable query builder."""
    mock = MagicMock()

    # Auth methods
    mock.auth.sign_up = MagicMock()
    mock.auth.sign_in_with_password = MagicMock()
    mock.auth.get_user = MagicMock()
    mock.auth.sign_out = MagicMock()

    # Table query builder (chainable)
    def mock_table(name):
        table_mock = MagicMock()
        table_mock.select = MagicMock(return_value=table_mock)
        table_mock.insert = MagicMock(return_value=table_mock)
        table_mock.upsert = MagicMock(return_value=table_mock)
        table_mock.update = MagicMock(return_value=table_mock)
        table_mock.delete = MagicMock(return_value=table_mock)
        table_mock.eq = MagicMock(return_value=table_mock)
        table_mock.ilike = MagicMock(return_value=table_mock)
        table_mock.in_ = MagicMock(return_value=table_mock)
        table_mock.order = MagicMock(return_value=table_mock)
        table_mock.limit = MagicMock(return_value=table_mock)
        table_mock.single = MagicMock(return_value=table_mock)
        table_mock.execute = MagicMock(return_value=MagicMock(data=[]))
        return table_mock

    mock.table = mock_table

    # Storage
    mock.storage.from_ = MagicMock(
        return_value=MagicMock(
            upload=MagicMock(),
            get_public_url=MagicMock(return_value="https://storage.example.com/file.pdf"),
            create_signed_url=MagicMock(
                return_value={"signedURL": "https://storage.example.com/signed-file.pdf"}
            ),
        )
    )

    # RPC
    mock.rpc = MagicMock(return_value=MagicMock(data=[]))

    return mock


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    """Keep API tests isolated while rate limiting is tested explicitly."""
    from app.middleware.rate_limit import check_rate_limit

    if hasattr(check_rate_limit, "counters"):
        check_rate_limit.counters.clear()
    yield
    if hasattr(check_rate_limit, "counters"):
        check_rate_limit.counters.clear()


# ─────────────────────────────────────────────
# Fixtures
# ─────────────────────────────────────────────


@pytest.fixture
def mock_supabase():
    """Provide a fresh mock Supabase client."""
    return create_mock_supabase()


@pytest.fixture
def mock_supabase_admin():
    """Provide a fresh mock Supabase admin client."""
    return create_mock_supabase()


@pytest.fixture
def app(mock_supabase, mock_supabase_admin):
    """Create a FastAPI TestClient with mocked dependencies."""
    with (
        patch("app.utils.supabase_client.get_supabase", return_value=mock_supabase),
        patch("app.utils.supabase_client.get_supabase_admin", return_value=mock_supabase_admin),
    ):
        from app.main import app as fastapi_app

        yield fastapi_app


@pytest.fixture
def client(app):
    """Provide a TestClient instance."""
    return TestClient(app)


@pytest.fixture
def teacher_token():
    """Return a fake teacher JWT token."""
    return "test-teacher-token-abc123"


@pytest.fixture
def student_token():
    """Return a fake student JWT token."""
    return "test-student-token-xyz789"


@pytest.fixture
def mock_teacher_user():
    """Return a mock teacher user object."""
    user = MagicMock()
    user.id = "teacher-uuid-001"
    user.email = "teacher@example.com"
    return user


@pytest.fixture
def mock_student_user():
    """Return a mock student user object."""
    user = MagicMock()
    user.id = "student-uuid-001"
    user.email = "student@example.com"
    return user


@pytest.fixture
def mock_teacher_profile():
    """Return a mock teacher profile dict."""
    return {
        "id": "teacher-uuid-001",
        "full_name": "Giáo Viên Test",
        "role": "teacher",
        "avatar_url": None,
    }


@pytest.fixture
def mock_student_profile():
    """Return a mock student profile dict."""
    return {
        "id": "student-uuid-001",
        "full_name": "Sinh Viên Test",
        "role": "student",
        "avatar_url": None,
    }


@pytest.fixture
def mock_lecture():
    """Return a mock lecture dict."""
    return {
        "id": "lecture-uuid-001",
        "teacher_id": "teacher-uuid-001",
        "title": "Bài giảng Test",
        "description": "Mô tả bài giảng test",
        "transcript": "Đây là nội dung transcript test cho bài giảng.",
        "embedding_status": "done",
        "pdf_url": "https://storage.example.com/test.pdf",
        "video_url": None,
    }
