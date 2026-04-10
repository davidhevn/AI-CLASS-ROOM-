from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from fastapi import HTTPException
import pytest

from app.main import app
from app.routers.auth import get_current_user

client = TestClient(app)

def test_get_current_user_dependency():
    token = get_current_user("Bearer test_token")
    assert token == "test_token"

    with pytest.raises(HTTPException) as exc_info:
        get_current_user("test_token")
    assert exc_info.value.status_code == 401

    with pytest.raises(HTTPException) as exc_info:
        get_current_user(None)
    assert exc_info.value.status_code == 401

@patch("app.routers.auth.get_supabase_admin")
def test_get_current_user_profile_success(mock_get_supabase_admin):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    mock_user_response = MagicMock()
    mock_user_response.user.id = "user-123"
    mock_supabase.auth.get_user.return_value = mock_user_response

    mock_db_response = MagicMock()
    mock_db_response.data = {
        "id": "user-123",
        "full_name": "Test User",
        "role": "student"
    }
    mock_supabase.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = mock_db_response

    response = client.get("/api/auth/me", headers={"Authorization": "Bearer valid_token"})

    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["data"]["id"] == "user-123"

@patch("app.routers.auth.get_supabase_admin")
def test_get_current_user_profile_invalid_token(mock_get_supabase_admin):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    mock_user_response = MagicMock()
    mock_user_response.user = None
    mock_supabase.auth.get_user.return_value = mock_user_response

    response = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid_token"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Token không hợp lệ"
