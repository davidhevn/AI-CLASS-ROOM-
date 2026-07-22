"""
Health Check Router
Used by CI/CD, keep-alive cron, and monitoring services.
"""

import logging
from datetime import datetime, timezone

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/health")
async def health_check():
    """Basic health check endpoint for monitoring."""
    return {
        "status": "healthy",
        "service": "AI Class Room API",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/health/db")
async def health_check_db():
    """Database connection health check."""
    try:
        supabase = get_supabase_admin()
        supabase.table("profiles").select("id").limit(1).execute()
        return {
            "status": "healthy",
            "database": "connected",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as e:
        logger.error(f"Database health check failed: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "database": "disconnected",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )


@router.get("/ready")
async def readiness_check():
    """Readiness check for traffic routing; verifies configuration and database."""
    settings = get_settings()
    missing = [
        name
        for name in ("INSFORGE_URL", "INSFORGE_ANON_KEY", "INSFORGE_API_KEY")
        if not getattr(settings, name)
    ]
    if missing:
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "missing_configuration": missing},
        )
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            supabase = get_supabase_admin()
            supabase.table("profiles").select("id").limit(1).execute()
            return {"status": "ready"}
        except Exception as error:
            last_error = error
            logger.warning("Readiness database check attempt %s failed: %s", attempt + 1, error)
    logger.exception("Readiness database check failed", exc_info=last_error)
    return JSONResponse(
        status_code=503,
        content={"status": "not_ready", "database": "disconnected"},
    )


@router.get("/health/llm")
async def health_check_llm():
    """LLM API keys health check."""
    settings = get_settings()

    gemini_status = "configured" if settings.GEMINI_API_KEY else "missing"
    groq_status = "configured" if settings.GROQ_API_KEY else "missing"
    deepseek_status = "configured" if settings.DEEPSEEK_API_KEY else "missing"
    hf_status = "configured" if settings.HF_API_TOKEN else "missing"

    # Test Gemini if configured
    gemini_test = None
    if settings.GEMINI_API_KEY:
        try:
            import google.generativeai as genai

            genai.configure(api_key=settings.GEMINI_API_KEY)
            genai.list_models()
            gemini_test = "ok"
        except Exception as e:
            gemini_test = f"error: {str(e)[:50]}"

    # Test Groq if configured
    groq_test = None
    if settings.GROQ_API_KEY:
        try:
            from groq import Groq

            Groq(api_key=settings.GROQ_API_KEY)
            groq_test = "ok"
        except Exception as e:
            groq_test = f"error: {str(e)[:50]}"

    has_llm = bool(
        settings.GEMINI_API_KEY or settings.GROQ_API_KEY or settings.DEEPSEEK_API_KEY
    )

    return {
        "status": "healthy" if has_llm else "warning",
        "gemini": gemini_status,
        "groq": groq_status,
        "deepseek": deepseek_status,
        "huggingface": hf_status,
        "gemini_test": gemini_test,
        "groq_test": groq_test,
        "at_least_one_llm": has_llm,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
