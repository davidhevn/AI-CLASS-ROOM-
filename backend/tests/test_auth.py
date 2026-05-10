"""
Unit Tests for Auth Helpers - Token extraction, user verification, role enforcement.
"""

from unittest.mock import MagicMock, patch

import pytest
from fastapi import HTTPException

from app.utils.auth_helpers import (
    get_profile,
    get_token,
    get_user_from_token,
    require_owner,
    require_teacher,
)

# ============================
# TEST: get_token
# ============================


class TestGetToken:
    """Test Bearer token extraction from Authorization header."""

    def test_valid_bearer_token(self):
        token = get_token(authorization="Bearer abc123token")
        assert token == "abc123token"

    def test_none_header_raises_401(self):
        with pytest.raises(HTTPException) as exc_info:
            get_token(authorization=None)
        assert exc_info.value.status_code == 401

    def test_empty_header_raises_401(self):
        with pytest.raises(HTTPException) as exc_info:
            get_token(authorization="")
        assert exc_info.value.status_code == 401

    def test_missing_bearer_prefix_raises_401(self):
        with pytest.raises(HTTPException) as exc_info:
            get_token(authorization="abc123token")
        assert exc_info.value.status_code == 401

    def test_wrong_prefix_raises_401(self):
        with pytest.raises(HTTPException) as exc_info:
            get_token(authorization="Basic abc123token")
        assert exc_info.value.status_code == 401

    def test_bearer_with_spaces_in_token(self):
        token = get_token(authorization="Bearer token with spaces")
        assert token == "token with spaces"


# ============================
# TEST: get_user_from_token
# ============================


class TestGetUserFromToken:
    """Test JWT token verification via Supabase."""

    def test_valid_token_returns_user(self):
        mock_admin = MagicMock()
        mock_resp = MagicMock()
        mock_user = MagicMock()
        mock_resp.user = mock_user
        mock_admin.auth.get_user.return_value = mock_resp

        result = get_user_from_token("valid-token", mock_admin)

        assert result == mock_user
        mock_admin.auth.get_user.assert_called_once_with("valid-token")

    def test_no_user_in_response_raises_401(self):
        mock_admin = MagicMock()
        mock_resp = MagicMock()
        mock_resp.user = None
        mock_admin.auth.get_user.return_value = mock_resp

        with pytest.raises(HTTPException) as exc_info:
            get_user_from_token("invalid-token", mock_admin)
        assert exc_info.value.status_code == 401

    def test_supabase_exception_raises_401(self):
        mock_admin = MagicMock()
        mock_admin.auth.get_user.side_effect = Exception("Token expired")

        with pytest.raises(HTTPException) as exc_info:
            get_user_from_token("expired-token", mock_admin)
        assert exc_info.value.status_code == 401


# ============================
# TEST: get_profile
# ============================


class TestGetProfile:
    """Test profile retrieval from database."""

    def test_valid_profile_returns_data(self):
        mock_admin = MagicMock()
        profile_data = {"id": "user-1", "full_name": "Test", "role": "teacher"}
        mock_admin.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data=profile_data
        )

        result = get_profile("user-1", mock_admin)

        assert result == profile_data
        mock_admin.table.assert_called_with("profiles")

    def test_no_profile_raises_404(self):
        mock_admin = MagicMock()
        mock_admin.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data=None
        )

        with pytest.raises(HTTPException) as exc_info:
            get_profile("nonexistent-user", mock_admin)
        assert exc_info.value.status_code == 404

    def test_db_error_raises_500(self):
        mock_admin = MagicMock()
        mock_admin.table.return_value.select.return_value.eq.return_value.single.return_value.execute.side_effect = Exception(
            "DB connection failed"
        )

        with pytest.raises(HTTPException) as exc_info:
            get_profile("user-1", mock_admin)
        assert exc_info.value.status_code == 500


# ============================
# TEST: require_teacher
# ============================


class TestRequireTeacher:
    """Test teacher role enforcement."""

    def test_teacher_passes(self):
        """Should not raise for teacher role."""
        require_teacher({"role": "teacher"})  # No exception

    def test_admin_passes(self):
        """Admin is not teacher - should raise."""
        with pytest.raises(HTTPException) as exc_info:
            require_teacher({"role": "admin"})
        assert exc_info.value.status_code == 403

    def test_student_raises_403(self):
        with pytest.raises(HTTPException) as exc_info:
            require_teacher({"role": "student"})
        assert exc_info.value.status_code == 403

    def test_missing_role_raises_403(self):
        with pytest.raises(HTTPException) as exc_info:
            require_teacher({})
        assert exc_info.value.status_code == 403


# ============================
# TEST: require_owner
# ============================


class TestRequireOwner:
    """Test resource ownership verification."""

    def test_owner_passes(self):
        """Should not raise when IDs match."""
        require_owner("teacher-1", "teacher-1")  # No exception

    def test_non_owner_raises_403(self):
        with pytest.raises(HTTPException) as exc_info:
            require_owner("teacher-1", "teacher-2")
        assert exc_info.value.status_code == 403

    def test_different_ids_raises_403(self):
        with pytest.raises(HTTPException) as exc_info:
            require_owner("owner-uuid", "other-uuid")
        assert exc_info.value.status_code == 403
