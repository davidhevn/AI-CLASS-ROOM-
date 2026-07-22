"""
Integration Tests for Auth Router - Register, Login, Profile, Logout endpoints.
Uses TestClient with mocked Supabase.
"""

from unittest.mock import MagicMock, patch

import pytest

# ============================
# TEST: POST /auth/register
# ============================


class TestRegisterEndpoint:
    """Test user registration endpoint."""

    @patch("app.routers.auth.get_supabase_admin")
    @patch("app.routers.auth.get_supabase")
    def test_register_success(self, mock_get_supabase, mock_get_supabase_admin, client):
        """Successful registration returns user_id."""
        mock_sb = MagicMock()
        mock_get_supabase.return_value = mock_sb
        mock_get_supabase_admin.return_value = MagicMock()
        mock_resp = MagicMock()
        mock_resp.user = MagicMock(id="new-user-uuid")
        mock_sb.auth.sign_up.return_value = mock_resp

        response = client.post(
            "/api/auth/register",
            json={
                "email": "new@example.com",
                "password": "Test123456!",
                "full_name": "New User",
                "role": "student",
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "user_id" in data["data"]

    @patch("app.routers.auth.get_supabase")
    def test_register_no_user_returned(self, mock_get_supabase, client):
        """Registration with no user in response returns 400."""
        mock_sb = MagicMock()
        mock_get_supabase.return_value = mock_sb
        mock_resp = MagicMock()
        mock_resp.user = None
        mock_resp.require_email_verification = False
        mock_sb.auth.sign_up.return_value = mock_resp

        response = client.post(
            "/api/auth/register",
            json={
                "email": "fail@example.com",
                "password": "Test123456!",
                "full_name": "Fail User",
            },
        )

        assert response.status_code == 400

    @patch("app.routers.auth.get_supabase")
    def test_register_pending_email_verification(self, mock_get_supabase, client):
        """InsForge may accept registration without returning a user until verification."""
        mock_sb = MagicMock()
        mock_get_supabase.return_value = mock_sb
        mock_resp = MagicMock(user=None, require_email_verification=True)
        mock_sb.auth.sign_up.return_value = mock_resp

        response = client.post(
            "/api/auth/register",
            json={
                "email": "pending@example.com",
                "password": "Test123456!",
                "full_name": "Pending User",
            },
        )

        assert response.status_code == 200
        assert response.json()["data"]["user_id"] is None

    @patch("app.routers.auth.get_supabase")
    def test_register_supabase_error(self, mock_get_supabase, client):
        """Registration with Supabase exception returns 400."""
        mock_sb = MagicMock()
        mock_get_supabase.return_value = mock_sb
        mock_sb.auth.sign_up.side_effect = Exception("Email already registered")

        response = client.post(
            "/api/auth/register",
            json={
                "email": "dup@example.com",
                "password": "Test123456!",
                "full_name": "Dup User",
            },
        )

        assert response.status_code == 400

    def test_register_missing_fields(self, client):
        """Registration with missing required fields returns 422."""
        response = client.post(
            "/api/auth/register",
            json={
                "email": "test@example.com",
            },
        )
        assert response.status_code == 422


# ============================
# TEST: POST /auth/login
# ============================


class TestLoginEndpoint:
    """Test user login endpoint."""

    @patch("app.routers.auth.get_supabase_admin")
    @patch("app.routers.auth.get_supabase")
    def test_login_success(self, mock_get_supabase, mock_get_supabase_admin, client):
        """Successful login returns tokens."""
        mock_sb = MagicMock()
        mock_get_supabase.return_value = mock_sb
        mock_get_supabase_admin.return_value = MagicMock()
        mock_resp = MagicMock()
        mock_resp.user = MagicMock(id="user-uuid", email="test@example.com")
        mock_resp.session = MagicMock(
            access_token="access-123",
            refresh_token="refresh-456",
        )
        mock_sb.auth.sign_in_with_password.return_value = mock_resp

        response = client.post(
            "/api/auth/login",
            json={
                "email": "test@example.com",
                "password": "Test123456!",
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["access_token"] == "access-123"
        assert data["data"]["refresh_token"] == "refresh-456"
        assert data["data"]["email"] == "test@example.com"

    @patch("app.routers.auth.get_supabase")
    def test_login_wrong_credentials(self, mock_get_supabase, client):
        """Login with wrong credentials returns 401."""
        mock_sb = MagicMock()
        mock_get_supabase.return_value = mock_sb
        mock_resp = MagicMock()
        mock_resp.user = None
        mock_sb.auth.sign_in_with_password.return_value = mock_resp

        response = client.post(
            "/api/auth/login",
            json={
                "email": "test@example.com",
                "password": "WrongPassword!",
            },
        )

        assert response.status_code == 401

    @patch("app.routers.auth.get_supabase")
    def test_login_supabase_error(self, mock_get_supabase, client):
        """Login with Supabase exception returns 401."""
        mock_sb = MagicMock()
        mock_get_supabase.return_value = mock_sb
        mock_sb.auth.sign_in_with_password.side_effect = Exception("Invalid login")

        response = client.post(
            "/api/auth/login",
            json={
                "email": "test@example.com",
                "password": "WrongPassword!",
            },
        )

        assert response.status_code == 401

    def test_login_missing_fields(self, client):
        """Login with missing fields returns 422."""
        response = client.post(
            "/api/auth/login",
            json={
                "email": "test@example.com",
            },
        )
        assert response.status_code == 422


# ============================
# TEST: GET /auth/me
# ============================


class TestGetProfileEndpoint:
    """Test get current user profile endpoint."""

    @patch("app.routers.auth.get_supabase_admin")
    def test_get_profile_success(self, mock_get_admin, client):
        """Get profile with valid token returns profile data."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb

        mock_user_resp = MagicMock()
        mock_user_resp.user = MagicMock(id="user-uuid-001")
        mock_sb.auth.get_user.return_value = mock_user_resp

        profile_data = {
            "id": "user-uuid-001",
            "full_name": "Test User",
            "role": "student",
        }
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data=profile_data
        )

        response = client.get(
            "/api/auth/me",
            headers={"Authorization": "Bearer valid-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["full_name"] == "Test User"

    def test_get_profile_no_token(self, client):
        """Get profile without token returns 401."""
        response = client.get("/api/auth/me")
        assert response.status_code == 401

    @patch("app.routers.auth.get_supabase_admin")
    def test_get_profile_invalid_token(self, mock_get_admin, client):
        """Get profile with invalid token returns 401."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=None)

        response = client.get(
            "/api/auth/me",
            headers={"Authorization": "Bearer invalid-token"},
        )

        assert response.status_code == 401


# ============================
# TEST: POST /auth/logout
# ============================


class TestLogoutEndpoint:
    """Test user logout endpoint."""

    @patch("app.routers.auth.get_supabase_admin")
    def test_logout_success(self, mock_get_supabase, client):
        """Successful logout returns success message."""
        mock_sb = MagicMock()
        mock_get_supabase.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="user-1"))

        response = client.post(
            "/api/auth/logout",
            headers={"Authorization": "Bearer some-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "Đăng xuất" in data["message"]

    def test_logout_no_token(self, client):
        """Logout without token returns 401."""
        response = client.post("/api/auth/logout")
        assert response.status_code == 401
