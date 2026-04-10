"""Tests for the auth router."""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock

from app.main import app

client = TestClient(app)

@patch("app.routers.auth.get_supabase")
def test_register_success(mock_get_supabase):
    """Test successful user registration."""
    mock_supabase = MagicMock()
    mock_get_supabase.return_value = mock_supabase

    mock_response = MagicMock()
    mock_response.user.id = "user-123"
    mock_supabase.auth.sign_up.return_value = mock_response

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
    assert response.json()["success"] is True
    assert response.json()["data"]["user_id"] == "user-123"

@patch("app.routers.auth.get_supabase")
def test_login_success(mock_get_supabase):
    """Test successful user login."""
    mock_supabase = MagicMock()
    mock_get_supabase.return_value = mock_supabase

    mock_response = MagicMock()
    mock_response.session.access_token = "mock_access_token"
    mock_response.session.refresh_token = "mock_refresh_token"
    mock_response.user.id = "user-123"
    mock_response.user.email = "test@example.com"
    mock_supabase.auth.sign_in_with_password.return_value = mock_response

    response = client.post(
        "/api/auth/login",
        json={
            "email": "test@example.com",
            "password": "password123"
        }
    )

    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["data"]["access_token"] == "mock_access_token"
    assert response.json()["data"]["refresh_token"] == "mock_refresh_token"
    assert response.json()["data"]["user_id"] == "user-123"
    assert response.json()["data"]["email"] == "test@example.com"
