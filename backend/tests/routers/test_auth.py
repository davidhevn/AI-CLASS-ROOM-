from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock

from app.main import app

client = TestClient(app)

def test_register_success():
    with patch("app.routers.auth.get_supabase") as mock_get_supabase:
        mock_supabase = MagicMock()
        mock_supabase.auth.sign_up.return_value = MagicMock(user=MagicMock(id="test_id"))
        mock_get_supabase.return_value = mock_supabase

        response = client.post("/api/auth/register", json={
            "email": "test@example.com",
            "password": "testpassword",
            "full_name": "Test User",
            "role": "student"
        })

        assert response.status_code == 200
        assert response.json()["success"] == True
        assert response.json()["data"]["user_id"] == "test_id"

def test_register_failure():
    with patch("app.routers.auth.get_supabase") as mock_get_supabase:
        mock_supabase = MagicMock()
        mock_supabase.auth.sign_up.side_effect = Exception("Test error")
        mock_get_supabase.return_value = mock_supabase

        response = client.post("/api/auth/register", json={
            "email": "test@example.com",
            "password": "testpassword",
            "full_name": "Test User",
            "role": "student"
        })

        assert response.status_code == 400
        assert response.json()["detail"] == "Test error"

def test_register_none_user():
    with patch("app.routers.auth.get_supabase") as mock_get_supabase:
        mock_supabase = MagicMock()
        mock_supabase.auth.sign_up.return_value = MagicMock(user=None)
        mock_get_supabase.return_value = mock_supabase

        response = client.post("/api/auth/register", json={
            "email": "test@example.com",
            "password": "testpassword",
            "full_name": "Test User",
            "role": "student"
        })

        assert response.status_code == 400
        assert response.json()["detail"] == "Registration failed"
