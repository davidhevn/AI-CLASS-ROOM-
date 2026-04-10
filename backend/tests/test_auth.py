import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

@pytest.fixture
def mock_supabase():
    with patch("app.routers.auth.get_supabase") as mock:
        yield mock

@pytest.fixture
def mock_supabase_admin():
    with patch("app.routers.auth.get_supabase_admin") as mock:
        yield mock

def test_register_success(mock_supabase):
    mock_instance = MagicMock()
    mock_supabase.return_value = mock_instance

    mock_response = MagicMock()
    mock_response.user.id = "test_user_id"
    mock_instance.auth.sign_up.return_value = mock_response

    response = client.post(
        "/api/auth/register",
        json={
            "email": "test@example.com",
            "password": "password123",
            "full_name": "Test User",
            "role": "student"
        }
    )

    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["user_id"] == "test_user_id"
    mock_instance.auth.sign_up.assert_called_once()

def test_register_failure(mock_supabase):
    mock_instance = MagicMock()
    mock_supabase.return_value = mock_instance

    # Simulate a failure where user is None
    mock_response = MagicMock()
    mock_response.user = None
    mock_instance.auth.sign_up.return_value = mock_response

    response = client.post(
        "/api/auth/register",
        json={
            "email": "test@example.com",
            "password": "password123",
            "full_name": "Test User",
            "role": "student"
        }
    )

    assert response.status_code == 400
    assert "Registration failed" in response.json()["detail"]

def test_login_success(mock_supabase):
    mock_instance = MagicMock()
    mock_supabase.return_value = mock_instance

    mock_response = MagicMock()
    mock_response.user.id = "test_user_id"
    mock_response.user.email = "test@example.com"
    mock_response.session.access_token = "access_token_123"
    mock_response.session.refresh_token = "refresh_token_123"
    mock_instance.auth.sign_in_with_password.return_value = mock_response

    response = client.post(
        "/api/auth/login",
        json={
            "email": "test@example.com",
            "password": "password123"
        }
    )

    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["access_token"] == "access_token_123"
    assert data["data"]["user_id"] == "test_user_id"
    mock_instance.auth.sign_in_with_password.assert_called_once()

def test_login_failure(mock_supabase):
    mock_instance = MagicMock()
    mock_supabase.return_value = mock_instance

    # Simulate failure where user is None
    mock_response = MagicMock()
    mock_response.user = None
    mock_instance.auth.sign_in_with_password.return_value = mock_response

    response = client.post(
        "/api/auth/login",
        json={
            "email": "test@example.com",
            "password": "wrongpassword"
        }
    )

    assert response.status_code == 401
    assert "Email hoặc mật khẩu không đúng" in response.json()["detail"]

def test_get_me_success(mock_supabase_admin):
    mock_instance = MagicMock()
    mock_supabase_admin.return_value = mock_instance

    mock_user_response = MagicMock()
    mock_user_response.user.id = "test_user_id"
    mock_instance.auth.get_user.return_value = mock_user_response

    mock_profile_data = {"id": "test_user_id", "full_name": "Test User"}
    mock_instance.table().select().eq().single().execute.return_value.data = mock_profile_data

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer test_token"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["id"] == "test_user_id"
    mock_instance.auth.get_user.assert_called_once_with("test_token")
    mock_instance.table.assert_called_with("profiles")

def test_get_me_failure(mock_supabase_admin):
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert "Missing or invalid token" in response.json()["detail"]

def test_logout_success(mock_supabase):
    mock_instance = MagicMock()
    mock_supabase.return_value = mock_instance

    response = client.post(
        "/api/auth/logout",
        headers={"Authorization": "Bearer test_token"}
    )

    assert response.status_code == 200
    assert response.json()["success"] is True
    mock_instance.auth.sign_out.assert_called_once()
