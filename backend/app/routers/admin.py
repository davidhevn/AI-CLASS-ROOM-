"""
Admin Router - Create accounts and manage roles (admin only).
"""

from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.models.schemas import (
    AdminCreateUserRequest,
    AdminUpdateRoleRequest,
    AdminUpdateUserRequest,
    ApiResponse,
    UserRole,
)
from app.utils.auth_helpers import get_profile, get_token, get_user_from_token, require_admin
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()


def _admin_context(token: str = Depends(get_token)):
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_admin(profile)
    return supabase_admin, user, profile


def _count_admins(supabase_admin) -> int:
    admins = (
        supabase_admin.table("profiles")
        .select("id")
        .eq("role", "admin")
        .execute()
    )
    return len(admins.data or [])


def _guard_admin_demotion(actor_id: str, user_id: str, old_role: str, new_role: str, supabase_admin):
    if old_role == new_role:
        return
    if actor_id == user_id and new_role != "admin":
        raise HTTPException(
            status_code=400,
            detail="Không thể tự hạ quyền admin của chính bạn",
        )
    if old_role == "admin" and new_role != "admin" and _count_admins(supabase_admin) <= 1:
        raise HTTPException(
            status_code=400,
            detail="Phải giữ ít nhất một tài khoản admin trong hệ thống",
        )


@router.get("/users", response_model=ApiResponse)
async def list_users(
    role: Optional[UserRole] = Query(default=None),
    q: Optional[str] = Query(default=None, max_length=200),
    search_by: str = Query(default="all", pattern="^(all|name|email)$"),
    limit: int = Query(default=500, ge=1, le=1000),
    ctx=Depends(_admin_context),
):
    """List profiles for admin management with role + text filters."""
    supabase_admin, _, _ = ctx
    query = (
        supabase_admin.table("profiles")
        .select("id, email, full_name, role, created_at, avatar_url")
        .order("created_at", desc=True)
        .limit(limit)
    )
    if role:
        query = query.eq("role", role.value)
    result = query.execute()
    users = result.data or []

    if q and q.strip():
        needle = q.strip().lower()
        filtered = []
        for row in users:
            email = (row.get("email") or "").lower()
            name = (row.get("full_name") or "").lower()
            if search_by == "email":
                match = needle in email
            elif search_by == "name":
                match = needle in name
            else:
                match = needle in email or needle in name
            if match:
                filtered.append(row)
        users = filtered

    counts = {"admin": 0, "teacher": 0, "student": 0}
    for row in supabase_admin.table("profiles").select("role").execute().data or []:
        key = row.get("role")
        if key in counts:
            counts[key] += 1

    return ApiResponse(
        success=True,
        data={
            "users": users,
            "counts": counts,
            "total_filtered": len(users),
        },
    )


@router.post("/users", response_model=ApiResponse)
async def create_user(
    body: AdminCreateUserRequest,
    ctx=Depends(_admin_context),
):
    """Create an account and assign role (typically teacher)."""
    supabase_admin, _, _ = ctx
    email = body.email.strip().lower()

    existing = (
        supabase_admin.table("profiles")
        .select("id")
        .ilike("email", email)
        .limit(1)
        .execute()
    )
    if existing.data:
        raise HTTPException(status_code=409, detail="Email đã tồn tại trong hệ thống")

    try:
        response = supabase_admin.auth.sign_up(
            {
                "email": email,
                "password": body.password,
                "options": {"data": {"full_name": body.full_name}},
            }
        )
    except Exception as exc:
        logger.error("Admin create user failed: %s", exc)
        raise HTTPException(status_code=400, detail=f"Không tạo được tài khoản: {exc}") from exc

    if not response.user:
        raise HTTPException(
            status_code=400,
            detail="Không tạo được tài khoản (có thể cần xác nhận email).",
        )

    profile_payload = {
        "id": response.user.id,
        "email": email,
        "full_name": body.full_name.strip(),
        "role": body.role.value,
    }
    upsert = supabase_admin.table("profiles").upsert(profile_payload).execute()
    profile = (upsert.data or [profile_payload])[0]

    return ApiResponse(
        success=True,
        message=f"Đã tạo tài khoản {body.role.value}",
        data={
            "user": {
                "id": response.user.id,
                "email": email,
                "full_name": body.full_name.strip(),
                "role": body.role.value,
            },
            "profile": profile,
            "require_email_verification": bool(
                getattr(response, "require_email_verification", False)
            ),
        },
    )


@router.patch("/users/{user_id}", response_model=ApiResponse)
async def update_user(
    user_id: str,
    body: AdminUpdateUserRequest,
    ctx=Depends(_admin_context),
):
    """Update profile name, email label, and role."""
    supabase_admin, actor, _ = ctx

    target = (
        supabase_admin.table("profiles")
        .select("id, email, full_name, role")
        .eq("id", user_id)
        .single()
        .execute()
    )
    if not target.data:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    new_email = body.email.strip().lower()
    new_role = body.role.value
    old_role = target.data.get("role")

    _guard_admin_demotion(actor.id, user_id, old_role, new_role, supabase_admin)

    if new_email != (target.data.get("email") or "").lower():
        clash = (
            supabase_admin.table("profiles")
            .select("id")
            .ilike("email", new_email)
            .neq("id", user_id)
            .limit(1)
            .execute()
        )
        if clash.data:
            raise HTTPException(status_code=409, detail="Email đã được dùng bởi tài khoản khác")

    updated = (
        supabase_admin.table("profiles")
        .update(
            {
                "full_name": body.full_name.strip(),
                "email": new_email,
                "role": new_role,
            }
        )
        .eq("id", user_id)
        .execute()
    )
    if not updated.data:
        raise HTTPException(status_code=500, detail="Không cập nhật được người dùng")

    return ApiResponse(
        success=True,
        message="Đã cập nhật thông tin người dùng",
        data=updated.data[0],
    )


@router.patch("/users/{user_id}/role", response_model=ApiResponse)
async def update_user_role(
    user_id: str,
    body: AdminUpdateRoleRequest,
    ctx=Depends(_admin_context),
):
    """Change a user's role. Protects against removing the last admin."""
    supabase_admin, actor, _ = ctx

    target = (
        supabase_admin.table("profiles")
        .select("id, email, full_name, role")
        .eq("id", user_id)
        .single()
        .execute()
    )
    if not target.data:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    old_role = target.data.get("role")
    new_role = body.role.value
    if old_role == new_role:
        return ApiResponse(success=True, message="Vai trò không đổi", data=target.data)

    _guard_admin_demotion(actor.id, user_id, old_role, new_role, supabase_admin)

    updated = (
        supabase_admin.table("profiles")
        .update({"role": new_role})
        .eq("id", user_id)
        .execute()
    )
    if not updated.data:
        raise HTTPException(status_code=500, detail="Không cập nhật được vai trò")

    return ApiResponse(
        success=True,
        message=f"Đã đổi vai trò sang {new_role}",
        data=updated.data[0],
    )


@router.delete("/users/{user_id}", response_model=ApiResponse)
async def delete_user(
    user_id: str,
    ctx=Depends(_admin_context),
):
    """Delete auth user + profile. Blocks deleting self or the last admin."""
    supabase_admin, actor, _ = ctx

    if actor.id == user_id:
        raise HTTPException(status_code=400, detail="Không thể xóa tài khoản đang đăng nhập")

    target = (
        supabase_admin.table("profiles")
        .select("id, email, full_name, role")
        .eq("id", user_id)
        .single()
        .execute()
    )
    if not target.data:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    if target.data.get("role") == "admin" and _count_admins(supabase_admin) <= 1:
        raise HTTPException(
            status_code=400,
            detail="Không thể xóa admin cuối cùng của hệ thống",
        )

    try:
        supabase_admin.auth.admin.delete_users([user_id])
    except Exception as exc:
        logger.warning("Auth delete failed, falling back to profile delete: %s", exc)
        # Fallback: remove profile row if auth delete is unavailable.
        supabase_admin.table("profiles").delete().eq("id", user_id).execute()
        return ApiResponse(
            success=True,
            message="Đã xóa hồ sơ người dùng (auth có thể còn tồn tại)",
            data={"id": user_id},
        )

    # Ensure profile cleanup if auth cascade did not remove it.
    try:
        supabase_admin.table("profiles").delete().eq("id", user_id).execute()
    except Exception:
        pass

    return ApiResponse(
        success=True,
        message=f"Đã xóa tài khoản {target.data.get('email') or user_id}",
        data={"id": user_id},
    )
