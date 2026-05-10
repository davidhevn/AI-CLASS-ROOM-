"""
Integration Tests for Health Router - System health check endpoint.
"""

from unittest.mock import MagicMock, patch

import pytest


class TestHealthCheck:
    """Test health check endpoint."""

    def test_health_check_success(self, client):
        """Health check returns system status."""
        response = client.get("/health")

        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "AI Class Room API"

    @patch("app.routers.health.get_supabase_admin")
    def test_health_check_db_error(self, mock_get_admin, client):
        """Health check handles DB errors gracefully."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.table.return_value.select.return_value.limit.return_value.execute.side_effect = (
            Exception("DB connection failed")
        )

        response = client.get("/health/db")

        # Should still return 200 but with degraded status
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "unhealthy"
