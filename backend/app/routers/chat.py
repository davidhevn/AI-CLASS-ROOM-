"""
Chat Router - RAG-based Q&A chatbot for lecture context.
Phase 7 implementation: full RAG pipeline + history persistence.
"""

import logging

from fastapi import APIRouter, Depends, HTTPException

from app.config import get_settings
from app.middleware.sanitization import InputSanitizer
from app.models.schemas import ApiResponse, ChatMessage
from app.services.rag_service import rag_answer
from app.utils.auth_helpers import (
    get_profile,
    get_token,
    get_user_from_token,
    require_lecture_access,
)
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()


# ──────────────────────────────────────────
# POST /{lecture_id} — Send a message
# ──────────────────────────────────────────


@router.post("/{lecture_id}", response_model=ApiResponse)
async def send_message(
    lecture_id: str,
    body: ChatMessage,
    token: str = Depends(get_token),
):
    """
    Send a question to the RAG chatbot scoped to a lecture.
    Persists both the user message and AI reply to chat_messages table.
    Anyone with access (teacher or enrolled student) may use this.
    """
    settings = get_settings()
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    question = InputSanitizer.sanitize_chat_message(body.message)
    if not question:
        raise HTTPException(status_code=400, detail="Câu hỏi không được trống")

    lecture = require_lecture_access(lecture_id, user.id, profile, supabase_admin)

    if lecture.get("embedding_status") != "done":
        raise HTTPException(
            status_code=400,
            detail="Bài giảng chưa có embeddings. Giảng viên cần tạo embeddings trước.",
        )

    # 2. Persist user message immediately (so it's saved even if RAG fails)
    supabase_admin.table("chat_messages").insert(
        {
            "student_id": user.id,
            "lecture_id": lecture_id,
            "role": "user",
            "content": question,
            "source_references": None,
        }
    ).execute()

    # 3. Load recent chat history for context (last 10 turns)
    history_res = (
        supabase_admin.table("chat_messages")
        .select("role, content")
        .eq("student_id", user.id)
        .eq("lecture_id", lecture_id)
        .order("created_at", desc=False)
        .limit(10)
        .execute()
    )
    history = history_res.data or []

    # 4. Run RAG pipeline
    try:
        result = rag_answer(
            lecture_id=lecture_id,
            question=question,
            history=history,
            supabase_admin=supabase_admin,
            gemini_key=settings.GEMINI_API_KEY,
            groq_key=settings.GROQ_API_KEY,
            deepseek_key=settings.DEEPSEEK_API_KEY,
        )
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"RAG pipeline error: {e}")
        raise HTTPException(status_code=500, detail=f"Lỗi xử lý: {e}")

    answer = result["answer"]
    sources = result["sources"]

    # 5. Persist assistant reply
    supabase_admin.table("chat_messages").insert(
        {
            "student_id": user.id,
            "lecture_id": lecture_id,
            "role": "assistant",
            "content": answer,
            "source_references": sources if sources else None,
        }
    ).execute()

    return ApiResponse(
        success=True,
        message="Đã nhận câu trả lời",
        data={
            "reply": answer,
            "sources": sources,
            "used_context": result.get("used_context", False),
        },
    )


# ──────────────────────────────────────────
# GET /{lecture_id}/history — Fetch history
# ──────────────────────────────────────────


@router.get("/{lecture_id}/history", response_model=ApiResponse)
async def get_chat_history(
    lecture_id: str,
    limit: int = 50,
    token: str = Depends(get_token),
):
    """Get chat history for the current user + lecture pair."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_lecture_access(lecture_id, user.id, profile, supabase_admin)

    result = (
        supabase_admin.table("chat_messages")
        .select("id, role, content, source_references, created_at")
        .eq("student_id", user.id)
        .eq("lecture_id", lecture_id)
        .order("created_at", desc=False)
        .limit(min(limit, 100))
        .execute()
    )

    return ApiResponse(
        success=True,
        message="",
        data={"messages": result.data or [], "total": len(result.data or [])},
    )


# ──────────────────────────────────────────
# DELETE /{lecture_id}/history — Clear history
# ──────────────────────────────────────────


@router.delete("/{lecture_id}/history", response_model=ApiResponse)
async def clear_chat_history(
    lecture_id: str,
    token: str = Depends(get_token),
):
    """Clear the current user's chat history for a lecture."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_lecture_access(lecture_id, user.id, profile, supabase_admin)

    supabase_admin.table("chat_messages").delete().eq("student_id", user.id).eq(
        "lecture_id", lecture_id
    ).execute()

    return ApiResponse(success=True, message="Đã xóa lịch sử chat")
