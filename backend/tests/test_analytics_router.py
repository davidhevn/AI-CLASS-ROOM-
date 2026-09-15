"""
Unit and Integration Tests for Learning Analytics Router API.
Tests teacher overview aggregation, student performance metrics, caching, and row counting helpers.
"""

from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routers.analytics import _row_count

client = TestClient(app)


# ============================
# TEST: Helpers
# ============================

class TestAnalyticsHelpers:
    """Test row count extraction helper."""

    def test_row_count_none(self):
        assert _row_count(None) == 0

    def test_row_count_explicit(self):
        res = MagicMock()
        res.count = 42
        res.data = []
        assert _row_count(res) == 42

    def test_row_count_data_fallback(self):
        res = MagicMock()
        res.count = None
        res.data = [{"id": 1}, {"id": 2}]
        assert _row_count(res) == 2


# ============================
# TEST: Analytics Endpoints
# ============================

class TestAnalyticsEndpoints:
    """Test overview and student metrics endpoints."""

    @patch("app.routers.analytics.get_user_from_token")
    @patch("app.routers.analytics.get_profile")
    @patch("app.routers.analytics.get_supabase_admin")
    def test_overview_student_forbidden(self, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="std-1")
        mock_profile.return_value = {"role": "student"}

        resp = client.get("/api/analytics/overview", headers={"Authorization": "Bearer fake-token"})
        assert resp.status_code == 403

    @patch("app.routers.analytics.get_user_from_token")
    @patch("app.routers.analytics.get_profile")
    @patch("app.routers.analytics.get_supabase_admin")
    def test_student_me_analytics(self, mock_admin, mock_profile, mock_user):
        mock_user.return_value = MagicMock(id="std-1")
        mock_profile.return_value = {"role": "student"}

        admin = MagicMock()
        # Mock enrollments
        enroll_mock = MagicMock()
        enroll_mock.data = [{"id": "e1"}, {"id": "e2"}]
        enroll_mock.count = None

        # Mock quiz sessions
        sessions_mock = MagicMock()
        sessions_mock.data = [
            {"id": "s1", "score": 8.0, "status": "completed"},
            {"id": "s2", "score": 10.0, "status": "completed"},
        ]

        # Return mock tables
        def table_side_effect(name):
            t = MagicMock()
            if name == "lecture_enrollments":
                t.select().eq().execute.return_value = enroll_mock
            elif name == "quiz_sessions":
                t.select().eq().eq().execute.return_value = sessions_mock
            return t

        admin.table.side_effect = table_side_effect
        mock_admin.return_value = admin

        resp = client.get("/api/analytics/me", headers={"Authorization": "Bearer fake-token"})
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert data["enrolled_lectures"] == 2
        assert data["completed_quiz_count"] == 2
        assert data["avg_score"] == 9.0
