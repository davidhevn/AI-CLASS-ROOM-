"""
Questions Router - Question bank management + LLM generation.
Phase 6 implementation.
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException

from app.models.schemas import ApiResponse, QuestionUpdate
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()


# ──────────────────────────────
# Auth helper (same pattern as lectures.py)
# ──────────────────────────────

def get_token(authorization: Optional[str] = Header(None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token không hợp lệ")
    return authorization.replace("Bearer ", "")


def get_user_from_token(token: str, supabase_admin):
    try:
        resp = supabase_admin.auth.get_user(token)
        if not resp.user:
            raise HTTPException(status_code=401, detail="Không xác thực được người dùng")
        return resp.user
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=str(e))


def get_profile(user_id: str, supabase_admin) -> dict:
    result = supabase_admin.table("profiles").select("*").eq("id", user_id).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Profile không tồn tại")
    return result.data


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
        query = supabase_admin.table("questions").select(
            "*, lectures(title, teacher_id)"
        ).order("created_at", desc=True)

        if lecture_id:
            query = query.eq("lecture_id", lecture_id)
        if type:
            query = query.eq("type", type)
        if bloom_level:
            query = query.eq("bloom_level", bloom_level)

        result = query.execute()
        questions = result.data or []

        # Teacher: filter to own lectures only
        if profile.get("role") == "teacher":
            questions = [
                q for q in questions
                if q.get("lectures", {}).get("teacher_id") == user.id
            ]

        return ApiResponse(
            success=True,
            message="",
            data={"questions": questions, "total": len(questions)},
        )
    except Exception as e:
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
        # Verify ownership via lecture
        existing = supabase_admin.table("questions").select(
            "id, lecture_id, lectures(teacher_id)"
        ).eq("id", question_id).single().execute()

        if not existing.data:
            raise HTTPException(status_code=404, detail="Câu hỏi không tồn tại")

        lecture_teacher = (existing.data.get("lectures") or {}).get("teacher_id")
        if lecture_teacher != user.id:
            raise HTTPException(status_code=403, detail="Không có quyền chỉnh sửa câu hỏi này")

        # Build update payload (only non-None fields)
        update_fields = {k: v for k, v in body.model_dump().items() if v is not None}
        if not update_fields:
            raise HTTPException(status_code=400, detail="Không có trường nào để cập nhật")

        result = supabase_admin.table("questions").update(update_fields).eq(
            "id", question_id
        ).execute()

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
        existing = supabase_admin.table("questions").select(
            "id, lectures(teacher_id)"
        ).eq("id", question_id).single().execute()

        if not existing.data:
            raise HTTPException(status_code=404, detail="Câu hỏi không tồn tại")

        lecture_teacher = (existing.data.get("lectures") or {}).get("teacher_id")
        if lecture_teacher != user.id:
            raise HTTPException(status_code=403, detail="Không có quyền xóa câu hỏi này")

        supabase_admin.table("questions").delete().eq("id", question_id).execute()
        return ApiResponse(success=True, message="Đã xóa câu hỏi")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
