"""
Health Check Router
Used by CI/CD, keep-alive cron, and monitoring services.
"""

import logging
from datetime import datetime, timezone

from fastapi import APIRouter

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
        result = supabase.table("profiles").select("id").limit(1).execute()
        return {
            "status": "healthy",
            "database": "connected",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as e:
        logger.error(f"Database health check failed: {e}")
        return {
            "status": "unhealthy",
            "database": "disconnected",
            "error": str(e),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }


@router.get("/health/llm")
async def health_check_llm():
    """LLM API keys health check."""
    settings = get_settings()
    
    gemini_status = "configured" if settings.GEMINI_API_KEY else "missing"
    groq_status = "configured" if settings.GROQ_API_KEY else "missing"
    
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
            client = Groq(api_key=settings.GROQ_API_KEY)
            # Just check if client can be created
            groq_test = "ok"
        except Exception as e:
            groq_test = f"error: {str(e)[:50]}"
    
    has_llm = bool(settings.GEMINI_API_KEY or settings.GROQ_API_KEY)
    
    return {
        "status": "healthy" if has_llm else "warning",
        "gemini": gemini_status,
        "groq": groq_status,
        "gemini_test": gemini_test,
        "groq_test": groq_test,
        "at_least_one_llm": has_llm,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
