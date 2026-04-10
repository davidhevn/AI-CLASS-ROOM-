import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

@patch("app.routers.lectures.get_supabase_admin")
def test_create_embeddings(mock_get_supabase_admin):
    # Setup mock supabase
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    # Mock user auth
    mock_user = MagicMock()
    mock_user.id = "user123"
    mock_supabase.auth.get_user.return_value = MagicMock(user=mock_user)

    # Mock profile
    mock_profile_result = MagicMock()
    mock_profile_result.data = {"role": "teacher"}
    mock_supabase.table().select().eq().single().execute.side_effect = [
        mock_profile_result, # For get_profile
        MagicMock(data={"teacher_id": "user123", "transcript": "Some text", "embedding_status": "pending"}) # For lecture
    ]

    response = client.post("/api/lectures/lecture123/embed", headers={"Authorization": "Bearer fake_token"})

    assert response.status_code == 200
    assert response.json()["success"] == True
    assert response.json()["data"]["status"] == "processing"
