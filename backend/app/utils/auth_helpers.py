"""
Auth Helpers - Shared authentication and authorization logic.
Used by FastAPI routers to verify users and roles via Supabase.
"""

import logging
from typing import Optional

from fastapi import Header, HTTPException

logger = logging.getLogger(__name__)


def get_token(authorization: Optional[str] = Header(None)) -> str:
    """Extract Bearer token from Authorization header."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token xác thực không hợp lệ hoặc bị thiếu")
    return authorization.replace("Bearer ", "")


def get_user_from_token(token: str, supabase_admin):
    """Verify JWT token and return Supabase user object."""
    try:
        resp = supabase_admin.auth.get_user(token)
        if not resp.user:
            raise HTTPException(status_code=401, detail="Không thể xác thực người dùng từ token")
        return resp.user
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Auth error (token verify): {e}")
        raise HTTPException(status_code=401, detail="Phiên làm việc hết hạn")


def get_profile(user_id: str, supabase_admin) -> dict:
    """Retrieve user profile from database."""
    try:
        result = supabase_admin.table("profiles").select("*").eq("id", user_id).single().execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Hồ sơ người dùng không tồn tại")
        return result.data
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"DB error (get_profile): {e}")
        raise HTTPException(status_code=500, detail="Lỗi truy xuất hồ sơ người dùng")


def require_teacher(profile: dict):
    """Enforce teacher role for specific actions."""
    if profile.get("role") != "teacher":
        raise HTTPException(
            status_code=403,
            detail="Bạn không có quyền thực hiện hành động này (Yêu cầu quyền Giảng viên)",
        )


def require_admin(profile: dict):
    """Enforce admin role for user-management actions."""
    if profile.get("role") != "admin":
        raise HTTPException(
            status_code=403,
            detail="Chỉ quản trị viên mới có quyền thực hiện thao tác này",
        )


def require_owner(teacher_id: str, user_id: str):
    """Verify the current user owns the resource."""
    if teacher_id != user_id:
        raise HTTPException(status_code=403, detail="Bạn không có quyền chỉnh sửa nội dung này")


def require_lecture_access(
    lecture_id: str,
    user_id: str,
    profile: dict,
    supabase_admin,
    *,
    owner_only: bool = False,
    auto_enroll: bool = False,
) -> dict:
    """Return a lecture after enforcing owner/admin/enrollment access."""
    result = (
        supabase_admin.table("lectures")
        .select(
            "id, teacher_id, title, is_published, transcript, embedding_status, "
            "video_url, video_path, document_path"
        )
        .eq("id", lecture_id)
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

    lecture = result.data
    role = profile.get("role")
    if role == "admin":
        return lecture
    if lecture.get("teacher_id") == user_id:
        return lecture
    if owner_only:
        raise HTTPException(status_code=403, detail="Bạn không sở hữu bài giảng này")
    if role != "student":
        raise HTTPException(status_code=403, detail="Bạn không có quyền truy cập bài giảng này")
    if not lecture.get("is_published"):
        raise HTTPException(
            status_code=403,
            detail="Bài giảng chưa được công bố. Liên hệ giảng viên để mở bài giảng.",
        )

    enrollment = (
        supabase_admin.table("lecture_enrollments")
        .select("lecture_id")
        .eq("lecture_id", lecture_id)
        .eq("student_id", user_id)
        .limit(1)
        .execute()
    )
    if not enrollment.data:
        if auto_enroll:
            supabase_admin.table("lecture_enrollments").upsert(
                {"lecture_id": lecture_id, "student_id": user_id}
            ).execute()
        else:
            raise HTTPException(
                status_code=403,
                detail="Bạn chưa được ghi danh vào bài giảng này",
            )
    return lecture


def require_quiz_access(
    quiz_id: str,
    user_id: str,
    profile: dict,
    supabase_admin,
    *,
    owner_only: bool = False,
    auto_enroll: bool = False,
) -> dict:
    """Return a quiz after enforcing lecture access and publication state."""
    result = (
        supabase_admin.table("quizzes")
        .select("*")
        .eq("id", quiz_id)
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi")

    quiz = result.data
    require_lecture_access(
        quiz["lecture_id"],
        user_id,
        profile,
        supabase_admin,
        owner_only=owner_only,
        auto_enroll=auto_enroll,
    )
    if profile.get("role") == "student" and not quiz.get("is_published"):
        raise HTTPException(status_code=403, detail="Đề thi chưa được công bố")
    return quiz
