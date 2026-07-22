"""
LTI Integration - Moodle LTI 1.3 and SCORM Export.
Phase 10: LMS Integration Demo.

LTI 1.3 allows embedding AI Classroom quizzes directly in Moodle.
SCORM allows exporting quiz packages for Moodle.

Note: This is a DEMO implementation. Production needs proper OAuth2.
"""

import base64
import hashlib
import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional
from xml.etree import ElementTree as ET

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config import get_settings
from app.models.schemas import ApiResponse
from app.utils.auth_helpers import get_profile, get_token, get_user_from_token
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)


def require_lti_demo_enabled():
    if not get_settings().ENABLE_LTI_DEMO:
        raise HTTPException(status_code=404, detail="LTI/SCORM demo is disabled")


router = APIRouter(dependencies=[Depends(require_lti_demo_enabled)])

# LTI 1.3 Configuration (Demo values)
LTI_CONFIG = {
    "client_id": "ai-class-room-demo",
    "deployment_id": "demo-deployment",
    "platform_id": "https://moodle.example.com",
    "auth_endpoint": "https://moodle.example.com/mod/lti/auth",
    "token_endpoint": "https://moodle.example.com/mod/lti/token",
    "jwks_endpoint": "https://moodle.example.com/mod/lti/certs",
    "launch_url": "https://ai-class-room-lac.vercel.app/lti/launch",
}


@router.get("/config", response_model=ApiResponse)
async def get_lti_config():
    """
    Get LTI 1.3 configuration for Moodle.
    Teachers can use this to configure AI Classroom as external tool in Moodle.
    """
    return ApiResponse(
        success=True,
        data={
            "title": "AI Class Room Quiz",
            "description": "AI-powered quiz with automatic grading",
            "lti_version": "1.3.0",
            "client_id": LTI_CONFIG["client_id"],
            "deployment_id": LTI_CONFIG["deployment_id"],
            "initiate_login_url": f"{LTI_CONFIG['launch_url']}/login",
            "redirect_uris": [LTI_CONFIG["launch_url"]],
            "public_jwks_url": f"{LTI_CONFIG['launch_url']}/.well-known/jwks",
            "scopes": [
                "https://purl.imsglobal.org/spec/lti-ags/scope/lineitem",
                "https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly",
                "https://purl.imsglobal.org/spec/lti-ags/scope/score",
            ],
            "extensions": [
                {
                    "platform": "moodle.org",
                    "settings": {
                        "icon_url": "https://ai-class-room-lac.vercel.app/icon.png",
                        "text": "AI Class Room",
                    },
                }
            ],
        },
    )


@router.post("/scorm/export/{quiz_id}", response_model=ApiResponse)
async def export_scorm_package(
    quiz_id: str,
    token: str = Depends(get_token),
):
    """
    Export a quiz as SCORM 1.2 package.
    Can be uploaded to Moodle as a quiz activity.
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên xuất được SCORM")

    try:
        # Get quiz and questions
        quiz = (
            supabase.table("quizzes")
            .select("*, lectures(title, teacher_id)")
            .eq("id", quiz_id)
            .single()
            .execute()
        )

        if not quiz.data:
            raise HTTPException(status_code=404, detail="Quiz không tồn tại")

        lecture = quiz.data.get("lectures") or {}
        if lecture.get("teacher_id") != user.id and profile.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Không có quyền")

        # Get questions
        question_ids = (
            supabase.table("quiz_questions").select("question_id").eq("quiz_id", quiz_id).execute()
        )
        q_ids = [q["question_id"] for q in question_ids.data] if question_ids.data else []

        questions = []
        if q_ids:
            questions_data = (
                supabase.table("questions")
                .select("*, quiz_questions(order_index)")
                .in_("id", q_ids)
                .execute()
            )
            questions = questions_data.data or []

        # Generate SCORM package info
        scorm_data = {
            "quiz": quiz.data,
            "questions": questions,
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "version": "SCORM 1.2",
        }

        # For demo, return metadata. In production, would create actual .zip
        return ApiResponse(
            success=True,
            data={
                "scorm_package": "demo",
                "quiz_title": quiz.data.get("title"),
                "question_count": len(questions),
                "scorm_data": scorm_data,
                "instructions": "Đây là demo. Để tạo file SCORM thực, cần tạo file manifest.xml và các resource files.",
            },
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"SCORM export error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/moodle-quiz/{quiz_id}", response_model=ApiResponse)
async def get_moodle_quiz_embed_code(
    quiz_id: str,
    token: str = Depends(get_token),
):
    """
    Get embed code for Moodle.
    Returns LTI launch URL and configuration.
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên lấy được mã nhúng")

    try:
        # Verify quiz ownership
        quiz = (
            supabase.table("quizzes")
            .select("id, title, lectures(title, teacher_id)")
            .eq("id", quiz_id)
            .single()
            .execute()
        )

        if not quiz.data:
            raise HTTPException(status_code=404, detail="Quiz không tồn tại")

        lecture = quiz.data.get("lectures") or {}
        if lecture.get("teacher_id") != user.id and profile.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Không có quyền")

        # Generate embed configuration
        embed_config = {
            "lti_url": "https://ai-class-room-lac.vercel.app/lti/launch",
            "quiz_id": quiz_id,
            "quiz_title": quiz.data.get("title"),
            "iframe_code": f"""<iframe 
  src="https://ai-class-room-lac.vercel.app/lti/player/{quiz_id}" 
  width="100%" 
  height="600" 
  frameborder="0"
  allowfullscreen
></iframe>""",
            "moodleConfig": {
                "activityType": "quiz",
                "module": "quiz",
                "instance": quiz_id,
            },
        }

        return ApiResponse(success=True, data=embed_config)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get Moodle embed code error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/lti/launch", response_model=ApiResponse)
async def lti_launch(
    lti_message: dict,
):
    """
    Handle LTI 1.3 launch request.

    This is a DEMO endpoint - validates LTI message and returns quiz.
    In production, would do proper JWT validation.
    """
    if not get_settings().ENABLE_LTI_DEMO:
        raise HTTPException(status_code=503, detail="LTI demo is disabled for the public pilot")
    # Demo: just return success with basic user info
    try:
        user_id = lti_message.get("sub") or lti_message.get("user_id")
        roles = lti_message.get("roles", [])

        # Determine role from LTI roles
        role = "student"
        if "http://purl.imsglobal.org/vocab/lti#Instructor" in roles:
            role = "teacher"

        return ApiResponse(
            success=True,
            data={
                "message": "LTI Launch (Demo)",
                "user_id": user_id,
                "role": role,
                "context_title": lti_message.get("context_title", "Course"),
            },
        )
    except Exception as e:
        logger.error(f"LTI launch error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/lti/well-known/jwks", response_model=ApiResponse)
async def lti_jwks():
    """
    Return JWKS (JSON Web Key Set) for LTI 1.3 platform.
    In production, would return actual public keys.
    """
    if not get_settings().ENABLE_LTI_DEMO:
        raise HTTPException(status_code=503, detail="LTI demo is disabled for the public pilot")
    # Demo: return sample keys
    return ApiResponse(
        success=True,
        data={
            "keys": [
                {
                    "kty": "RSA",
                    "use": "sig",
                    "kid": "demo-key-1",
                    "n": "sample-modulus",
                    "e": "AQAB",
                }
            ]
        },
    )
