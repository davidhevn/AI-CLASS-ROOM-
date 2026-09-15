"""
Unit and Integration Tests for Admin Router API.
Tests user management, RBAC enforcement, self-demotion prevention, and last admin protection.
"""

from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routers.admin import _guard_admin_demotion
from fastapi import HTTPException

client = TestClient(app)


# ============================
# TEST: Admin Demotion Guard
# ============================

class TestAdminDemotionGuard:
    """Test safety guards preventing system lockout."""

    def test_self_demotion_blocked(self):
        admin = MagicMock()
        with pytest.raises(HTTPException) as exc:
            _guard_admin_demotion("admin-1", "admin-1", "admin", "student", admin)
        assert exc.value.status_code == 400
        assert "tự hạ quyền" in exc.value.detail

    def test_last_admin_demotion_blocked(self):
        admin = MagicMock()
        admin.table().select().eq().execute.return_value.data = [{"id": "admin-1"}]
        with pytest.raises(HTTPException) as exc:
            _guard_admin_demotion("admin-1", "admin-2", "admin", "teacher", admin)
        assert exc.value.status_code == 400
        assert "ít nhất một tài khoản admin" in exc.value.detail


# ============================
# TEST: Admin API Endpoints
# ============================

class TestAdminEndpoints:
    """Test admin list, update, and delete endpoints."""

    @patch("app.routers.admin.get_user_from_token")
    @patch("app.routers.admin.get_profile")
    @patch("app.routers.admin.get_supabase_admin")
    def test_non_admin_forbidden(self, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="tch-1")
        mock_profile.return_value = {"role": "teacher"}

        resp = client.get("/api/admin/users", headers={"Authorization": "Bearer fake-token"})
        assert resp.status_code == 403

    @patch("app.routers.admin.get_user_from_token")
    @patch("app.routers.admin.get_profile")
    @patch("app.routers.admin.get_supabase_admin")
    def test_admin_list_users_with_search(self, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="adm-1")
        mock_profile.return_value = {"role": "admin"}

        admin = MagicMock()
        # Profiles query result
        admin.table().select().order().limit().execute.return_value.data = [
            {"id": "u1", "email": "alice@test.com", "full_name": "Alice Nguyen", "role": "student"},
            {"id": "u2", "email": "bob@test.com", "full_name": "Bob Tran", "role": "teacher"},
        ]
        # Counts query result
        admin.table().select().execute.return_value.data = [
            {"role": "admin"},
            {"role": "teacher"},
            {"role": "student"},
        ]
        mock_admin.return_value = admin

        resp = client.get(
            "/api/admin/users?q=alice",
            headers={"Authorization": "Bearer fake-token"},
        )
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert data["total_filtered"] == 1
        assert data["users"][0]["email"] == "alice@test.com"

    @patch("app.routers.admin.get_user_from_token")
    @patch("app.routers.admin.get_profile")
    @patch("app.routers.admin.get_supabase_admin")
    def test_delete_self_blocked(self, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="adm-1")
        mock_profile.return_value = {"role": "admin"}

        resp = client.delete(
            "/api/admin/users/adm-1",
            headers={"Authorization": "Bearer fake-token"},
        )
        assert resp.status_code == 400
        assert "đang đăng nhập" in resp.json()["detail"]
