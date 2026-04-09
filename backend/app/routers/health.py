"""
Health Check Router
Used by CI/CD, keep-alive cron, and monitoring services.
"""

from datetime import datetime, timezone

from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health_check():
    """Health check endpoint for monitoring and keep-alive."""
    return {
        "status": "healthy",
        "service": "AI Class Room API",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
