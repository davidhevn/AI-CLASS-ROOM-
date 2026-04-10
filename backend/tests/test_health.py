"""Basic tests for health endpoint."""

import pytest
from datetime import datetime
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_check():
    """Test the /health endpoint returns correct status and data."""
    response = client.get("/health")
    assert response.status_code == 200

    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "AI Class Room API"
    assert "timestamp" in data

    # Verify timestamp is a valid ISO format
    try:
        datetime.fromisoformat(data["timestamp"])
    except ValueError:
        pytest.fail(f"Invalid timestamp format: {data['timestamp']}")
