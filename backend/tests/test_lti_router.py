"""
Unit and Integration Tests for LTI and SCORM LMS Integration Router.
Tests LTI 1.3 tool configuration, SCORM export, iframe embedding, and feature flag enforcement.
"""

from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


# ============================
# TEST: LTI Feature Flag
# ============================

class TestLTIFeatureFlag:
    """Test LTI demo feature flag toggle."""

    @patch("app.routers.lti.get_settings")
    def test_lti_disabled_returns_404(self, mock_settings):
        settings = MagicMock()
        settings.ENABLE_LTI_DEMO = False
        mock_settings.return_value = settings

        resp = client.get("/api/lti/config")
        assert resp.status_code == 404

    @patch("app.routers.lti.get_settings")
    def test_lti_enabled_returns_config(self, mock_settings):
        settings = MagicMock()
        settings.ENABLE_LTI_DEMO = True
        mock_settings.return_value = settings

        resp = client.get("/api/lti/config")
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert data["lti_version"] == "1.3.0"
        assert data["client_id"] == "ai-class-room-demo"


# ============================
# TEST: SCORM & Moodle Embed
# ============================

class TestSCORMAndEmbed:
    """Test SCORM export and Moodle iframe generation."""

    @patch("app.routers.lti.get_settings")
    @patch("app.routers.lti.get_user_from_token")
    @patch("app.routers.lti.get_profile")
    @patch("app.routers.lti.get_supabase_admin")
    def test_scorm_export_student_forbidden(self, mock_admin, mock_profile, mock_user, mock_settings):
        settings = MagicMock()
        settings.ENABLE_LTI_DEMO = True
        mock_settings.return_value = settings

        mock_user.return_value = MagicMock(id="std-1")
        mock_profile.return_value = {"role": "student"}

        resp = client.post("/api/lti/scorm/export/q-1", headers={"Authorization": "Bearer fake-token"})
        assert resp.status_code == 403

    @patch("app.routers.lti.get_settings")
    @patch("app.routers.lti.get_user_from_token")
    @patch("app.routers.lti.get_profile")
    @patch("app.routers.lti.get_supabase_admin")
    def test_moodle_embed_code_success(self, mock_admin, mock_profile, mock_user, mock_settings):
        settings = MagicMock()
        settings.ENABLE_LTI_DEMO = True
        mock_settings.return_value = settings

        mock_user.return_value = MagicMock(id="tch-1")
        mock_profile.return_value = {"role": "teacher"}

        admin = MagicMock()
        admin.table().select().eq().single().execute.return_value.data = {
            "id": "quiz-100",
            "title": "Kiểm tra giữa kỳ AI",
            "lectures": {"title": "Bài 1", "teacher_id": "tch-1"},
        }
        mock_admin.return_value = admin

        resp = client.get("/api/lti/moodle-quiz/quiz-100", headers={"Authorization": "Bearer fake-token"})
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert "<iframe" in data["iframe_code"]
        assert "quiz-100" in data["iframe_code"]
