"""
Integration Tests for Lectures Router - CRUD, Upload, Embedding, Question Generation.
"""

from unittest.mock import MagicMock, patch

import pytest

# ============================
# TEST: POST /lectures/
# ============================


class TestCreateLecture:
    """Test lecture creation endpoint."""

    @patch("app.routers.lectures.get_supabase_admin")
    def test_create_lecture_success(self, mock_get_admin, client):
        """Teacher can create a lecture."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb

        # Auth chain
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "t-1", "role": "teacher"}
        )

        # Insert returns lecture
        lecture_data = {"id": "lec-1", "title": "Bài 1", "teacher_id": "t-1"}
        mock_sb.table.return_value.insert.return_value.execute.return_value = MagicMock(
            data=[lecture_data]
        )

        response = client.post(
            "/api/lectures/",
            json={"title": "Bài 1", "description": "Mô tả"},
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["title"] == "Bài 1"

    @patch("app.routers.lectures.get_supabase_admin")
    def test_create_lecture_student_forbidden(self, mock_get_admin, client):
        """Students cannot create lectures."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "s-1", "role": "student"}
        )

        response = client.post(
            "/api/lectures/",
            json={"title": "Bài 1"},
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 403


# ============================
# TEST: GET /lectures/
# ============================


class TestListLectures:
    """Test lecture listing endpoint."""

    @patch("app.routers.lectures.get_supabase_admin")
    def test_list_lectures_teacher(self, mock_get_admin, client):
        """Teacher sees only own lectures."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "t-1", "role": "teacher"}
        )

        lectures = [{"id": "lec-1", "title": "Bài 1"}]
        mock_sb.table.return_value.select.return_value.order.return_value.eq.return_value.execute.return_value = MagicMock(
            data=lectures
        )

        response = client.get(
            "/api/lectures/",
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["total"] == 1

    def test_list_lectures_no_token(self, client):
        """No token returns 401."""
        response = client.get("/api/lectures/")
        assert response.status_code == 401


# ============================
# TEST: GET /lectures/{id}
# ============================


class TestGetLecture:
    """Test get lecture detail endpoint."""

    @patch(
        "app.routers.lectures.require_lecture_access",
        return_value={"id": "lec-1", "teacher_id": "u-1"},
    )
    @patch("app.routers.lectures.get_profile", return_value={"role": "teacher"})
    @patch("app.routers.lectures.get_supabase_admin")
    def test_get_lecture_success(
        self, mock_get_admin, _mock_profile, _mock_access, client
    ):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="u-1"))

        lecture = {"id": "lec-1", "title": "Bài 1", "profiles": {"full_name": "GV"}}
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data=lecture
        )

        response = client.get(
            "/api/lectures/lec-1",
            headers={"Authorization": "Bearer token"},
        )

        assert response.status_code == 200
        assert response.json()["data"]["title"] == "Bài 1"

    @patch("app.routers.lectures.get_supabase_admin")
    def test_get_lecture_not_found(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="u-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data=None
        )

        response = client.get(
            "/api/lectures/nonexistent",
            headers={"Authorization": "Bearer token"},
        )

        assert response.status_code == 404


# ============================
# TEST: DELETE /lectures/{id}
# ============================


class TestDeleteLecture:
    """Test lecture deletion endpoint."""

    @patch("app.routers.lectures.get_supabase_admin")
    def test_delete_lecture_success(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        # First call: profile lookup, second call: lecture ownership check
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.side_effect = [
            MagicMock(data={"id": "t-1", "role": "teacher"}),
            MagicMock(data={"teacher_id": "t-1"}),
        ]

        response = client.delete(
            "/api/lectures/lec-1",
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 200
        assert response.json()["success"] is True

    @patch("app.routers.lectures.get_supabase_admin")
    def test_delete_lecture_not_owner(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        # First call: profile lookup, second call: lecture ownership check (different owner)
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.side_effect = [
            MagicMock(data={"id": "t-1", "role": "teacher"}),
            MagicMock(data={"teacher_id": "other-teacher"}),
        ]

        response = client.delete(
            "/api/lectures/lec-1",
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 403
