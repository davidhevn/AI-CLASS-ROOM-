import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_create_lecture_success():
    """Test successful lecture creation by a teacher."""
    with patch("app.routers.lectures.get_supabase_admin") as mock_get_admin, \
         patch("app.routers.lectures.get_user_from_token") as mock_get_user, \
         patch("app.routers.lectures.get_profile") as mock_get_profile:

        # Setup mocks
        mock_admin = MagicMock()
        mock_get_admin.return_value = mock_admin

        mock_user = MagicMock()
        mock_user.id = "user123"
        mock_get_user.return_value = mock_user

        # User is a teacher
        mock_get_profile.return_value = {"role": "teacher"}

        # Mock database insert
        mock_insert = MagicMock()
        mock_insert.execute.return_value = MagicMock(data=[{
            "id": "lecture_1",
            "teacher_id": "user123",
            "title": "Test Lecture",
            "description": "Test Desc",
            "embedding_status": "pending"
        }])
        mock_admin.table.return_value.insert.return_value = mock_insert

        # Call the endpoint
        response = client.post(
            "/api/lectures/",
            json={"title": "Test Lecture", "description": "Test Desc"},
            headers={"Authorization": "Bearer fake_token"}
        )

        # Assertions
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["message"] == "Tạo bài giảng thành công"
        assert data["data"]["id"] == "lecture_1"
        assert data["data"]["title"] == "Test Lecture"
        assert data["data"]["teacher_id"] == "user123"


def test_create_lecture_unauthorized():
    """Test lecture creation without a token."""
    response = client.post(
        "/api/lectures/",
        json={"title": "Test Lecture", "description": "Test Desc"}
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Token không hợp lệ"


def test_create_lecture_not_teacher():
    """Test lecture creation by a student."""
    with patch("app.routers.lectures.get_supabase_admin") as mock_get_admin, \
         patch("app.routers.lectures.get_user_from_token") as mock_get_user, \
         patch("app.routers.lectures.get_profile") as mock_get_profile:

        # Setup mocks
        mock_admin = MagicMock()
        mock_get_admin.return_value = mock_admin

        mock_user = MagicMock()
        mock_user.id = "user123"
        mock_get_user.return_value = mock_user

        # User is a student
        mock_get_profile.return_value = {"role": "student"}

        # Call the endpoint
        response = client.post(
            "/api/lectures/",
            json={"title": "Test Lecture", "description": "Test Desc"},
            headers={"Authorization": "Bearer fake_token"}
        )

        # Assertions
        assert response.status_code == 403
        assert response.json()["detail"] == "Chỉ giảng viên mới có quyền thực hiện"
