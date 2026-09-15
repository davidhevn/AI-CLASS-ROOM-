"""
Unit and Integration Tests for Questions Router API.
Tests question bank listing, filtering, updating, deletion, and RBAC authorization.
"""

from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


# ============================
# TEST: List Questions
# ============================

class TestListQuestions:
    """Test listing questions with various roles and filters."""

    @patch("app.routers.questions.get_user_from_token")
    @patch("app.routers.questions.get_profile")
    @patch("app.routers.questions.get_supabase_admin")
    def test_student_forbidden(self, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="std-1")
        mock_profile.return_value = {"role": "student"}

        resp = client.get("/api/questions/", headers={"Authorization": "Bearer fake-token"})
        assert resp.status_code == 403
        assert "giảng viên" in resp.json()["detail"]

    @patch("app.routers.questions.get_user_from_token")
    @patch("app.routers.questions.get_profile")
    @patch("app.routers.questions.get_supabase_admin")
    @patch("app.routers.questions.require_lecture_access")
    def test_teacher_list_by_lecture(self, mock_access, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="tch-1")
        mock_profile.return_value = {"role": "teacher"}

        admin = MagicMock()
        admin.table().select().eq().order().execute.return_value.data = [
            {"id": "q1", "content": "Câu 1?", "type": "mcq", "lecture_id": "lec-1"},
            {"id": "q2", "content": "Câu 2?", "type": "true_false", "lecture_id": "lec-1"},
        ]
        mock_admin.return_value = admin

        resp = client.get(
            "/api/questions/?lecture_id=lec-1",
            headers={"Authorization": "Bearer fake-token"},
        )
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert data["total"] == 2
        assert len(data["questions"]) == 2
        mock_access.assert_called_once()


# ============================
# TEST: Update Question
# ============================

class TestUpdateQuestion:
    """Test updating existing questions."""

    @patch("app.routers.questions.get_user_from_token")
    @patch("app.routers.questions.get_profile")
    @patch("app.routers.questions.get_supabase_admin")
    def test_update_student_forbidden(self, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="std-1")
        mock_profile.return_value = {"role": "student"}

        resp = client.put(
            "/api/questions/q1",
            json={"content": "Nội dung mới"},
            headers={"Authorization": "Bearer fake-token"},
        )
        assert resp.status_code == 403

    @patch("app.routers.questions.get_user_from_token")
    @patch("app.routers.questions.get_profile")
    @patch("app.routers.questions.get_supabase_admin")
    def test_update_question_not_found(self, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="tch-1")
        mock_profile.return_value = {"role": "teacher"}

        admin = MagicMock()
        admin.table().select().eq().single().execute.return_value.data = None
        mock_admin.return_value = admin

        resp = client.put(
            "/api/questions/q-missing",
            json={"content": "Nội dung mới"},
            headers={"Authorization": "Bearer fake-token"},
        )
        assert resp.status_code == 404


# ============================
# TEST: Delete Question
# ============================

class TestDeleteQuestion:
    """Test deleting questions from the question bank."""

    @patch("app.routers.questions.get_user_from_token")
    @patch("app.routers.questions.get_profile")
    @patch("app.routers.questions.get_supabase_admin")
    @patch("app.routers.questions.require_lecture_access")
    def test_delete_success(self, mock_access, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="tch-1")
        mock_profile.return_value = {"role": "teacher"}

        admin = MagicMock()
        admin.table().select().eq().single().execute.return_value.data = {
            "id": "q1",
            "lecture_id": "lec-1",
        }
        mock_admin.return_value = admin

        resp = client.delete(
            "/api/questions/q1",
            headers={"Authorization": "Bearer fake-token"},
        )
        assert resp.status_code == 200
        assert resp.json()["success"] is True
        admin.table().delete().eq().execute.assert_called_once()
