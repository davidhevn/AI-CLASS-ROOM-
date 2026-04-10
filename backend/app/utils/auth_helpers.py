"""
Auth Helpers - Shared authentication and authorization logic.
Used by FastAPI routers to verify users and roles via Supabase.
"""

import logging
from typing import Optional
from fastapi import Header, HTTPException

from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)

def get_token(authorization: Optional[str] = Header(None)) -> str:
    """Extract Bearer token from Authorization header."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401, 
            detail="Token xác thực không hợp lệ hoặc bị thiếu"
        )
    return authorization.replace("Bearer ", "")

def get_user_from_token(token: str, supabase_admin):
    """Verify JWT token and return Supabase user object."""
    try:
        resp = supabase_admin.auth.get_user(token)
        if not resp.user:
            raise HTTPException(
                status_code=401, 
                detail="Không thể xác thực người dùng từ token"
            )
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
            detail="Bạn không có quyền thực hiện hành động này (Yêu cầu quyền Giảng viên)"
        )

def require_owner(teacher_id: str, user_id: str):
    """Verify the current user owns the resource."""
    if teacher_id != user_id:
        raise HTTPException(
            status_code=403, 
            detail="Bạn không có quyền chỉnh sửa nội dung này"
        )
