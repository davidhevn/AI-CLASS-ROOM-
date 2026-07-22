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

        def table(name):
            query = MagicMock()
            if name == "profiles":
                query.select.return_value.eq.return_value.single.return_value.execute.return_value = (
                    MagicMock(data={"id": "t-1", "role": "teacher"})
                )
            elif name == "lectures":
                query.select.return_value.eq.return_value.single.return_value.execute.return_value = (
                    MagicMock(data={"id": "lec-1", "teacher_id": "t-1"})
                )
            elif name == "questions":
                query.select.return_value.eq.return_value.in_.return_value.execute.return_value = (
                    MagicMock(data=[{"id": "q1"}, {"id": "q2"}])
                )
            elif name == "quizzes":
                query.insert.return_value.execute.return_value = MagicMock(
                    data=[{"id": "quiz-1", "title": "Quiz 1"}]
                )
            elif name == "quiz_questions":
                query.insert.return_value.execute.return_value = MagicMock(data=[])
            return query

        mock_sb.table.side_effect = table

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
            json={"lecture_id": "lec-1", "title": "Q", "question_ids": ["q1"]},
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

    @patch(
        "app.routers.quizzes.require_quiz_access",
        return_value={
            "id": "quiz-1",
            "lecture_id": "lec-1",
            "title": "Quiz 1",
            "is_published": True,
        },
    )
    @patch("app.routers.quizzes.get_profile", return_value={"role": "student"})
    @patch("app.routers.quizzes.get_supabase_admin")
    def test_start_quiz_success(
        self, mock_get_admin, _mock_profile, _mock_access, client
    ):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        def table(name):
            query = MagicMock()
            if name == "quiz_sessions":
                query.select.return_value.eq.return_value.eq.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
                    data=[]
                )
                query.insert.return_value.execute.return_value = MagicMock(
                    data=[{"id": "session-1"}]
                )
            elif name == "quiz_questions":
                query.select.return_value.eq.return_value.order.return_value.execute.return_value = (
                    MagicMock(data=[])
                )
            return query

        mock_sb.table.side_effect = table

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

    @patch(
        "app.routers.quizzes.require_quiz_access",
        return_value={"id": "quiz-1", "lecture_id": "lec-1"},
    )
    @patch("app.routers.quizzes.get_supabase_admin")
    def test_quiz_analytics_teacher(self, mock_get_admin, _mock_access, client):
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


# ============================
# TEST: POST /quizzes/auto-generate
# ============================


class TestAutoGenerateQuiz:
    """Test auto-generation of quizzes based on constraints."""

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_auto_generate_success(self, mock_get_admin, client):
        """Teacher can auto-generate a quiz with filtered questions."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))

        def mock_table(name):
            if name == "profiles":
                mock_profiles = MagicMock()
                mock_profiles.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
                    data={"id": "t-1", "role": "teacher"}
                )
                return mock_profiles
            elif name == "lectures":
                mock_lectures = MagicMock()
                mock_lectures.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
                    data={"id": "lec-1", "teacher_id": "t-1"}
                )
                return mock_lectures
            elif name == "questions":
                mock_questions = MagicMock()
                mock_questions.select.return_value = mock_questions
                mock_questions.eq.return_value = mock_questions
                mock_questions.in_.return_value = mock_questions
                mock_questions.gte.return_value = mock_questions
                mock_questions.lte.return_value = mock_questions
                mock_questions.execute.return_value = MagicMock(
                    data=[
                        {"id": "q-1", "lecture_id": "lec-1", "type": "mcq", "bloom_level": "understand", "difficulty": 3},
                        {"id": "q-2", "lecture_id": "lec-1", "type": "mcq", "bloom_level": "understand", "difficulty": 3},
                    ]
                )
                return mock_questions
            elif name == "quizzes":
                mock_quizzes = MagicMock()
                mock_quizzes.insert.return_value.execute.return_value = MagicMock(
                    data=[{"id": "quiz-auto", "title": "Auto Quiz"}]
                )
                return mock_quizzes
            elif name == "quiz_questions":
                mock_qq = MagicMock()
                mock_qq.insert.return_value.execute.return_value = MagicMock(data=[])
                return mock_qq
            return MagicMock()

        mock_sb.table.side_effect = mock_table

        response = client.post(
            "/api/quizzes/auto-generate",
            json={
                "lecture_id": "lec-1",
                "title": "Auto Quiz",
                "total_questions": 2,
                "time_limit_minutes": 20,
                "question_type": "mcq",
                "bloom_levels": ["understand"],
                "difficulty_range": [1, 5],
            },
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["selected_count"] == 2

    @patch("app.routers.quizzes.get_supabase_admin")
    def test_auto_generate_no_questions(self, mock_get_admin, client):
        """Should return 404 if no questions match filters."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))

        def mock_table(name):
            if name == "profiles":
                mock_profiles = MagicMock()
                mock_profiles.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
                    data={"id": "t-1", "role": "teacher"}
                )
                return mock_profiles
            elif name == "lectures":
                mock_lectures = MagicMock()
                mock_lectures.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
                    data={"id": "lec-1", "teacher_id": "t-1"}
                )
                return mock_lectures
            elif name == "questions":
                mock_questions = MagicMock()
                mock_questions.select.return_value = mock_questions
                mock_questions.eq.return_value = mock_questions
                mock_questions.in_.return_value = mock_questions
                mock_questions.gte.return_value = mock_questions
                mock_questions.lte.return_value = mock_questions
                mock_questions.execute.return_value = MagicMock(
                    data=[]
                )
                return mock_questions
            return MagicMock()

        mock_sb.table.side_effect = mock_table

        response = client.post(
            "/api/quizzes/auto-generate",
            json={
                "lecture_id": "lec-1",
                "title": "Auto Quiz",
                "total_questions": 5,
                "time_limit_minutes": 20,
            },
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 404
        assert "Không tìm thấy" in response.json()["message"]
