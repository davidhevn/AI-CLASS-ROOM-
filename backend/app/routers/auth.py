"""
Auth Router - User authentication endpoints.
Delegates to Supabase Auth (signup, login, profile management).
"""

from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException

from app.models.schemas import ApiResponse, LoginRequest, RegisterRequest, UserProfile
from app.utils.supabase_client import get_supabase, get_supabase_admin

router = APIRouter()


def get_current_user(authorization: Optional[str] = Header(None)):
    """Extract and verify JWT token from Authorization header."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    return authorization.replace("Bearer ", "")


@router.post("/register", response_model=ApiResponse)
async def register(body: RegisterRequest):
    """Register a student. Teacher/admin promotion is handled by an administrator."""
    supabase = get_supabase()
    try:
        response = supabase.auth.sign_up(
            {
                "email": body.email,
                "password": body.password,
                "options": {
                    "data": {
                        "full_name": body.full_name,
                        "role": "student",
                    }
                },
            }
        )
        if response.user is None and not response.require_email_verification:
            raise HTTPException(status_code=400, detail="Registration failed")
        if response.user is not None:
            admin = get_supabase_admin()
            admin.table("profiles").upsert(
                {
                    "id": response.user.id,
                    "email": body.email,
                    "full_name": body.full_name,
                    "role": "student",
                }
            ).execute()
        return ApiResponse(
            success=True,
            message="Đăng ký thành công! Vui lòng kiểm tra email để xác nhận.",
            data={"user_id": response.user.id if response.user else None},
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/login", response_model=ApiResponse)
async def login(body: LoginRequest):
    """Login with email + password, returns access token."""
    supabase = get_supabase()
    try:
        response = supabase.auth.sign_in_with_password(
            {
                "email": body.email,
                "password": body.password,
            }
        )
        if response.user is None:
            raise HTTPException(status_code=401, detail="Email hoặc mật khẩu không đúng")

        admin = get_supabase_admin()
        profile = admin.table("profiles").select("id").eq("id", response.user.id).single().execute()
        if not profile.data:
            admin.table("profiles").insert(
                {
                    "id": response.user.id,
                    "email": response.user.email,
                    "full_name": (response.user.email or body.email).split("@", 1)[0],
                    "role": "student",
                }
            ).execute()

        return ApiResponse(
            success=True,
            message="Đăng nhập thành công",
            data={
                "access_token": response.session.access_token,
                "refresh_token": response.session.refresh_token,
                "user_id": response.user.id,
                "email": response.user.email,
            },
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=str(e))


@router.get("/me", response_model=ApiResponse)
async def get_current_user_profile(token: str = Depends(get_current_user)):
    """Get current authenticated user profile from Supabase."""
    supabase = get_supabase_admin()
    try:
        # Verify token and get user
        user_response = supabase.auth.get_user(token)
        if not user_response.user:
            raise HTTPException(status_code=401, detail="Token không hợp lệ")

        user_id = user_response.user.id

        # Get profile from DB
        profile = supabase.table("profiles").select("*").eq("id", user_id).single().execute()

        return ApiResponse(success=True, message="", data=profile.data)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=str(e))


@router.post("/logout", response_model=ApiResponse)
async def logout(token: str = Depends(get_current_user)):
    """Logout and invalidate current session."""
    supabase = get_supabase_admin()
    try:
        supabase.auth.get_user(token)
        supabase.auth.admin.sign_out(token, "local")
        return ApiResponse(success=True, message="Đăng xuất thành công")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
