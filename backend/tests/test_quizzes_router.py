"""
Integration Tests for Quizzes Router - Create, List, Start, Submit, Results, Analytics.
"""

from unittest.mock import MagicMock, patch

import pytest

# ============================
# TEST: POST /quizzes/
# ============================


class TestCreateQuiz:
    """Test quiz creation endpoint."""

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_create_quiz_success(self, mock_get_admin, client):
        """Teacher can create a quiz."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        # First call: profile lookup, second call: lecture ownership check
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.side_effect = [
            MagicMock(data={"id": "t-1", "role": "teacher"}),
            MagicMock(data={"id": "lec-1", "teacher_id": "t-1"}),
        ]
        # Quiz insert
        mock_sb.table.return_value.insert.return_value.execute.return_value = MagicMock(
            data=[{"id": "quiz-1", "title": "Quiz 1"}]
        )

        response = client.post(
            "/api/quizzes/",
            json={
                "lecture_id": "lec-1",
                "title": "Quiz 1",
                "time_limit_minutes": 30,
                "question_ids": ["q1", "q2"],
            },
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 200
        assert response.json()["success"] is True

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_create_quiz_student_forbidden(self, mock_get_admin, client):
        """Students cannot create quizzes."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "s-1", "role": "student"}
        )

        response = client.post(
            "/api/quizzes/",
            json={"lecture_id": "lec-1", "title": "Q", "question_ids": []},
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 403


# ============================
# TEST: GET /quizzes/
# ============================


class TestListQuizzes:
    """Test quiz listing endpoint."""

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_list_quizzes(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.table.return_value.select.return_value.order.return_value.execute.return_value = (
            MagicMock(data=[{"id": "quiz-1", "title": "Quiz 1"}])
        )

        response = client.get(
            "/api/quizzes/",
            headers={"Authorization": "Bearer token"},
        )

        assert response.status_code == 200
        assert response.json()["success"] is True


# ============================
# TEST: POST /quizzes/{id}/start
# ============================


class TestStartQuiz:
    """Test quiz session start endpoint."""

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_start_quiz_success(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        # Quiz exists
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "quiz-1", "title": "Quiz 1"}
        )
        # Session insert
        mock_sb.table.return_value.insert.return_value.execute.return_value = MagicMock(
            data=[{"id": "session-1"}]
        )
        # RPC fallback
        mock_sb.rpc.return_value.execute.return_value = MagicMock(data=[])

        response = client.post(
            "/api/quizzes/quiz-1/start",
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 200
        assert response.json()["data"]["session_id"] == "session-1"

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_start_quiz_not_found(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data=None
        )

        response = client.post(
            "/api/quizzes/nonexistent/start",
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 404


# ============================
# TEST: GET /quizzes/{id}/analytics
# ============================


class TestQuizAnalytics:
    """Test quiz analytics endpoint."""

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_quiz_analytics_teacher(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "t-1", "role": "teacher"}
        )
        # Sessions
        mock_sb.table.return_value.select.return_value.eq.return_value.eq.return_value.order.return_value.execute.return_value = MagicMock(
            data=[
                {
                    "id": "s1",
                    "student_id": "s-1",
                    "score": 80,
                    "total_correct": 8,
                    "total_questions": 10,
                    "profiles": {"full_name": "SV1"},
                }
            ]
        )
        # Answers for most-missed
        mock_sb.table.return_value.select.return_value.in_.return_value.execute.return_value = (
            MagicMock(data=[])
        )

        response = client.get(
            "/api/quizzes/quiz-1/analytics",
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["total_submissions"] == 1

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_quiz_analytics_student_forbidden(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "s-1", "role": "student"}
        )

        response = client.get(
            "/api/quizzes/quiz-1/analytics",
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 403
