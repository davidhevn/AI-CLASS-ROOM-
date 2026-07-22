"""
Integration Tests for Chat Router - RAG Q&A, History, Clear History.
"""

from unittest.mock import MagicMock, patch

import pytest

# ============================
# TEST: POST /chat/{lecture_id}
# ============================


class TestSendMessage:
    """Test chat message endpoint."""

    @patch(
        "app.routers.chat.require_lecture_access",
        return_value={"id": "lec-1", "embedding_status": "done"},
    )
    @patch("app.routers.chat.get_profile", return_value={"role": "student"})
    @patch("app.routers.chat.get_supabase_admin")
    @patch("app.routers.chat.rag_answer")
    def test_send_message_success(
        self, mock_rag, mock_get_admin, _mock_profile, _mock_access, client
    ):
        """Successful chat returns AI reply."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        # Lecture exists with embeddings done
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "lec-1", "embedding_status": "done"}
        )

        mock_rag.return_value = {
            "answer": "Đây là câu trả lời từ RAG",
            "sources": [{"content": "source text", "score": 0.9}],
            "used_context": True,
        }

        response = client.post(
            "/api/chat/lec-1",
            json={"message": "Câu hỏi test"},
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "reply" in data["data"]
        assert data["data"]["used_context"] is True

    @patch("app.routers.chat.get_supabase_admin")
    def test_send_message_empty(self, mock_get_admin, client):
        """Empty message returns 400."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        response = client.post(
            "/api/chat/lec-1",
            json={"message": "   "},
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 400

    @patch(
        "app.routers.chat.require_lecture_access",
        return_value={"id": "lec-1", "embedding_status": "pending"},
    )
    @patch("app.routers.chat.get_profile", return_value={"role": "student"})
    @patch("app.routers.chat.get_supabase_admin")
    def test_send_message_no_embeddings(
        self, mock_get_admin, _mock_profile, _mock_access, client
    ):
        """Chat without embeddings returns 400."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data={"id": "lec-1", "embedding_status": "pending"}
        )

        response = client.post(
            "/api/chat/lec-1",
            json={"message": "Câu hỏi"},
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 400

    @patch("app.routers.chat.get_supabase_admin")
    def test_send_message_lecture_not_found(self, mock_get_admin, client):
        """Non-existent lecture returns 404."""
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))
        mock_sb.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value = MagicMock(
            data=None
        )

        response = client.post(
            "/api/chat/nonexistent",
            json={"message": "Câu hỏi"},
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 404

    def test_send_message_no_token(self, client):
        """No token returns 401."""
        response = client.post(
            "/api/chat/lec-1",
            json={"message": "Câu hỏi"},
        )
        assert response.status_code == 401


# ============================
# TEST: GET /chat/{lecture_id}/history
# ============================


class TestGetChatHistory:
    """Test chat history endpoint."""

    @patch("app.routers.chat.require_lecture_access", return_value={"id": "lec-1"})
    @patch("app.routers.chat.get_profile", return_value={"role": "student"})
    @patch("app.routers.chat.get_supabase_admin")
    def test_get_history_success(
        self, mock_get_admin, _mock_profile, _mock_access, client
    ):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        messages = [
            {"id": "m1", "role": "user", "content": "Hello"},
            {"id": "m2", "role": "assistant", "content": "Hi there"},
        ]
        mock_sb.table.return_value.select.return_value.eq.return_value.eq.return_value.order.return_value.limit.return_value.execute.return_value = MagicMock(
            data=messages
        )

        response = client.get(
            "/api/chat/lec-1/history",
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["data"]["total"] == 2

    def test_get_history_no_token(self, client):
        response = client.get("/api/chat/lec-1/history")
        assert response.status_code == 401


# ============================
# TEST: DELETE /chat/{lecture_id}/history
# ============================


class TestClearChatHistory:
    """Test clear chat history endpoint."""

    @patch("app.routers.chat.require_lecture_access", return_value={"id": "lec-1"})
    @patch("app.routers.chat.get_profile", return_value={"role": "student"})
    @patch("app.routers.chat.get_supabase_admin")
    def test_clear_history_success(
        self, mock_get_admin, _mock_profile, _mock_access, client
    ):
        mock_sb = MagicMock()
        mock_get_admin.return_value = mock_sb
        mock_sb.auth.get_user.return_value = MagicMock(user=MagicMock(id="s-1"))

        response = client.delete(
            "/api/chat/lec-1/history",
            headers={"Authorization": "Bearer student-token"},
        )

        assert response.status_code == 200
        assert response.json()["success"] is True

    def test_clear_history_no_token(self, client):
        response = client.delete("/api/chat/lec-1/history")
        assert response.status_code == 401
