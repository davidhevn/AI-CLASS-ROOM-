"""
Integration Tests for Video Router - System check, Voices, Create, Status, Progress.
"""

from unittest.mock import MagicMock, patch

import pytest

# ============================
# TEST: GET /video/check
# ============================


class TestVideoSystemCheck:
    """Test video system availability check."""

    @patch("app.routers.video.check_ffmpeg")
    @patch("app.routers.video.check_space_status")
    def test_check_system(self, mock_hf, mock_ffmpeg, client):
        mock_ffmpeg.return_value = True
        mock_hf.return_value = {"status": "running"}

        response = client.get("/api/video/check")

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["ffmpeg_available"] is True


# ============================
# TEST: GET /video/voices
# ============================


class TestListVoices:
    """Test TTS voices listing."""

    @patch("app.routers.video.get_available_voices")
    def test_list_voices_vi(self, mock_voices, client):
        mock_voices.return_value = [{"id": "vi-1", "name": "Vietnamese Voice"}]

        response = client.get("/api/video/voices?language=vi")

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert len(data["data"]) == 1


# ============================
# TEST: POST /video/{lecture_id}/create
# ============================


class TestCreateVideo:
    """Test video creation endpoint."""

    @patch("app.routers.video.get_supabase_admin")
    def test_create_video_success(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        # First call: profile lookup, second call: lecture ownership check
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.side_effect = [
            MagicMock(data={"id": "t-1", "role": "teacher"}),
            MagicMock(data={"id": "lec-1", "teacher_id": "t-1", "title": "Bài 1"}),
        ]

        response = client.post(
            "/api/video/lec-1/create",
            json={
                "script_text": "Xin chào các em học sinh",
                "teacher_image_url": "https://example.com/photo.jpg",
            },
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["status"] == "queued"

    @patch("app.routers.video.get_supabase_admin")
    def test_create_video_student_forbidden(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "s-1", "role": "student"}
        )

        response = client.post(
            "/api/video/lec-1/create",
            json={
                "script_text": "Hello",
                "teacher_image_url": "https://example.com/photo.jpg",
            },
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 403

    @patch("app.routers.video.get_supabase_admin")
    def test_create_video_empty_script(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        # First call: profile lookup, second call: lecture ownership check
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.side_effect = [
            MagicMock(data={"id": "t-1", "role": "teacher"}),
            MagicMock(data={"id": "lec-1", "teacher_id": "t-1", "title": "Bài 1"}),
        ]

        response = client.post(
            "/api/video/lec-1/create",
            json={
                "script_text": "   ",
                "teacher_image_url": "https://example.com/photo.jpg",
            },
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 400

    @patch("app.routers.video.get_supabase_admin")
    def test_create_video_invalid_image_url(self, mock_get_admin, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        # First call: profile lookup, second call: lecture ownership check
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.side_effect = [
            MagicMock(data={"id": "t-1", "role": "teacher"}),
            MagicMock(data={"id": "lec-1", "teacher_id": "t-1", "title": "Bài 1"}),
        ]

        response = client.post(
            "/api/video/lec-1/create",
            json={
                "script_text": "Hello world",
                "teacher_image_url": "ftp://invalid.com/photo.jpg",
            },
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 400


# ============================
# TEST: GET /video/jobs/{job_id}/status
# ============================


class TestGetJobStatus:
    """Test video job status endpoint."""

    @patch("app.routers.video.get_profile", return_value={"role": "teacher"})
    @patch("app.routers.video.get_supabase_admin")
    def test_get_job_status(self, mock_get_admin, _mock_profile, client):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="t-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "t-1", "role": "teacher"}
        )
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "job-1", "teacher_id": "t-1", "status": "completed"}
        )

        response = client.get(
            "/api/video/jobs/job-1/status",
            headers={"Authorization": "Bearer teacher-token"},
        )

        assert response.status_code == 200
        assert response.json()["data"]["status"] == "completed"


# ============================
# TEST: POST /video/{lecture_id}/watch-progress
# ============================


class TestWatchProgress:
    """Test video watch progress tracking."""

    @patch(
        "app.routers.video.require_lecture_access",
        return_value={"id": "lec-1", "video_url": "https://example.com/video.mp4"},
    )
    @patch("app.routers.video.get_profile", return_value={"role": "student"})
    @patch("app.routers.video.get_supabase_admin")
    def test_update_progress(
        self, mock_get_admin, _mock_profile, _mock_access, client
    ):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        # Lecture exists with video
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "lec-1", "video_url": "https://example.com/video.mp4"}
        )
        mock_sb.table.return_value.select.return_value.eq.return_value.eq.return_value.limit.return_value.execute.return_value = MagicMock(
            data=[]
        )

        response = client.post(
            "/api/video/lec-1/watch-progress?watch_time_seconds=60&last_position_seconds=120&total_duration_seconds=300",
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["completion_percent"] == 5.0

    @patch(
        "app.routers.video.require_lecture_access",
        return_value={"id": "lec-1", "video_url": "https://example.com/video.mp4"},
    )
    @patch("app.routers.video.get_profile", return_value={"role": "student"})
    @patch("app.routers.video.get_supabase_admin")
    def test_get_progress(
        self, mock_get_admin, _mock_profile, _mock_access, client
    ):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        mock_sb.table.return_value.select.return_value.eq.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"watch_time_seconds": 60, "completion_percent": 40.0}
        )

        response = client.get(
            "/api/video/lec-1/watch-progress",
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 200
        assert response.json()["data"]["completion_percent"] == 40.0
