"""
Questions Router - Question bank management + LLM generation.
Phase 6 implementation.
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException

from app.models.schemas import ApiResponse, QuestionUpdate
from app.utils.auth_helpers import (
    get_profile,
    get_token,
    get_user_from_token,
    require_lecture_access,
)
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()


# ──────────────────────────────
# Endpoints
# ──────────────────────────────


@router.get("/", response_model=ApiResponse)
async def list_questions(
    lecture_id: Optional[str] = None,
    type: Optional[str] = None,
    bloom_level: Optional[str] = None,
    token: str = Depends(get_token),
):
    """
    List questions from the question bank.
    Filters: lecture_id, type (mcq|true_false|short_answer), bloom_level.
    Teacher sees only their own lectures' questions.
    Student sees all (for quiz context).
    """
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    try:
        # Avoid PostgREST embeds here — nested `lectures(...)` has hung / 300'd
        # on InsForge when relationship hints are ambiguous. Scope by lecture_id
        # (access-checked) or by the teacher's lecture IDs instead.
        if lecture_id:
            require_lecture_access(lecture_id, user.id, profile, supabase_admin)
            query = (
                supabase_admin.table("questions")
                .select("*")
                .eq("lecture_id", lecture_id)
                .order("created_at", desc=True)
            )
        else:
            if profile.get("role") not in {"teacher", "admin"}:
                raise HTTPException(status_code=403, detail="Ngân hàng câu hỏi chỉ dành cho giảng viên")
            owned = (
                supabase_admin.table("lectures")
                .select("id")
                .eq("teacher_id", user.id)
                .execute()
            )
            lecture_ids = [row["id"] for row in owned.data or []]
            if not lecture_ids:
                return ApiResponse(
                    success=True,
                    message="",
                    data={"questions": [], "total": 0},
                )
            query = (
                supabase_admin.table("questions")
                .select("*")
                .in_("lecture_id", lecture_ids)
                .order("created_at", desc=True)
            )

        if type:
            query = query.eq("type", type)
        if bloom_level:
            query = query.eq("bloom_level", bloom_level)

        result = query.execute()
        questions = result.data or []

        return ApiResponse(
            success=True,
            message="",
            data={"questions": questions, "total": len(questions)},
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error("list_questions failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{question_id}", response_model=ApiResponse)
async def update_question(
    question_id: str,
    body: QuestionUpdate,
    token: str = Depends(get_token),
):
    """Edit a question manually. Teacher (owner) only."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    if profile.get("role") != "teacher":
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới có quyền chỉnh sửa")

    try:
        # Verify ownership via lecture without nested embeds
        existing = (
            supabase_admin.table("questions")
            .select("id, lecture_id")
            .eq("id", question_id)
            .single()
            .execute()
        )

        if not existing.data:
            raise HTTPException(status_code=404, detail="Câu hỏi không tồn tại")

        require_lecture_access(
            existing.data["lecture_id"], user.id, profile, supabase_admin, owner_only=True
        )

        # Build update payload (only non-None fields)
        update_fields = {k: v for k, v in body.model_dump().items() if v is not None}
        if not update_fields:
            raise HTTPException(status_code=400, detail="Không có trường nào để cập nhật")

        result = (
            supabase_admin.table("questions").update(update_fields).eq("id", question_id).execute()
        )

        return ApiResponse(
            success=True,
            message="Cập nhật câu hỏi thành công",
            data=result.data[0] if result.data else {},
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{question_id}", response_model=ApiResponse)
async def delete_question(
    question_id: str,
    token: str = Depends(get_token),
):
    """Delete a question from the bank. Teacher (owner) only."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    if profile.get("role") != "teacher":
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới có quyền xóa")

    try:
        existing = (
            supabase_admin.table("questions")
            .select("id, lecture_id")
            .eq("id", question_id)
            .single()
            .execute()
        )

        if not existing.data:
            raise HTTPException(status_code=404, detail="Câu hỏi không tồn tại")

        require_lecture_access(
            existing.data["lecture_id"], user.id, profile, supabase_admin, owner_only=True
        )

        supabase_admin.table("questions").delete().eq("id", question_id).execute()
        return ApiResponse(success=True, message="Đã xóa câu hỏi")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
