"""
Auth Router - User authentication endpoints.
Delegates to Supabase Auth (signup, login, profile management).
"""

from fastapi import APIRouter, Depends

router = APIRouter()


@router.post("/register")
async def register():
    """Register a new user (Teacher or Student)."""
    # TODO: Phase 4.4 - Implement with Supabase Auth
    return {"message": "Register endpoint - Coming in Phase 4.4"}


@router.post("/login")
async def login():
    """Login with email + password."""
    # TODO: Phase 4.4
    return {"message": "Login endpoint - Coming in Phase 4.4"}


@router.get("/me")
async def get_current_user():
    """Get current authenticated user profile."""
    # TODO: Phase 4.4
    return {"message": "Profile endpoint - Coming in Phase 4.4"}
