"""
Middleware - Rate limiting for API endpoints.
Protects against abuse and ensures fair usage.
"""

import hashlib
import logging

from fastapi import HTTPException, Request

logger = logging.getLogger(__name__)


def get_remote_address(request: Request) -> str:
    """Get the client address while honoring the first trusted proxy hop."""
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",", 1)[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit_key_func(request: Request) -> str:
    """
    Custom rate limit key: IP + user authenticated status.
    Logged-in users get separate limits.
    """
    # Try to get user ID from header
    auth_header = request.headers.get("authorization", "")
    if auth_header.startswith("Bearer "):
        digest = hashlib.sha256(auth_header[7:].encode()).hexdigest()[:16]
        return f"auth:{digest}"
    return f"anon:{get_remote_address(request)}"


# Rate limit configurations
RATE_LIMITS = {
    # Auth endpoints - strict limits
    "auth": {"minute": 10, "hour": 100},
    # Upload endpoints - moderate limits
    "upload": {"minute": 5, "hour": 50},
    # LLM generation - expensive operations
    "generate": {"minute": 3, "hour": 30},
    # Video creation - very expensive
    "video": {"minute": 1, "hour": 10},
    # Chat with AI - moderate
    "chat": {"minute": 20, "hour": 200},
    # Read-only endpoints - generous
    "read": {"minute": 60, "hour": 1000},
    # Default fallback
    "default": {"minute": 30, "hour": 500},
}


def get_rate_limit_category(endpoint: str) -> str:
    """Map endpoint to rate limit category."""
    endpoint = endpoint.lower()

    if endpoint.startswith("get "):
        return "read"
    if "/auth/" in endpoint:
        return "auth"
    elif "/upload" in endpoint or "/lectures" in endpoint and "upload" in endpoint:
        return "upload"
    elif "generate" in endpoint or "/questions" in endpoint and "create" in endpoint:
        return "generate"
    elif "/video" in endpoint:
        return "video"
    elif "/chat" in endpoint:
        return "chat"
    elif "get" in endpoint or "/list" in endpoint:
        return "read"
    else:
        return "default"


async def check_rate_limit(request: Request, category: str = "default"):
    """
    Check if request exceeds rate limit.
    Raises HTTPException if limit exceeded.
    """
    limits = RATE_LIMITS.get(category, RATE_LIMITS["default"])

    # Simple in-memory counter (in production, use Redis)
    from collections import defaultdict
    from time import time

    # Get client IP
    key = f"{category}:{rate_limit_key_func(request)}"

    # Store: key -> [(timestamp, count)]
    if not hasattr(check_rate_limit, "counters"):
        check_rate_limit.counters = defaultdict(list)

    now = time()
    window_start = now - 3600  # 1 hour window

    # Clean old entries
    check_rate_limit.counters[key] = [
        (t, c) for t, c in check_rate_limit.counters[key] if t > window_start
    ]

    # Count requests in current minute
    minute_start = now - 60
    minute_count = sum(1 for t, c in check_rate_limit.counters[key] if t > minute_start and c > 0)

    # Check minute limit
    if minute_count >= limits["minute"]:
        logger.warning(f"Rate limit exceeded for {key} (minute)")
        raise HTTPException(
            status_code=429,
            detail=f"Too many requests. Limit: {limits['minute']}/minute. Please try again later.",
        )

    # Check hour limit
    hour_count = len(check_rate_limit.counters[key])
    if hour_count >= limits["hour"]:
        logger.warning(f"Rate limit exceeded for {key} (hour)")
        raise HTTPException(
            status_code=429,
            detail=f"Too many requests. Limit: {limits['hour']}/hour. Please try again later.",
        )

    # Record this request
    check_rate_limit.counters[key].append((now, 1))

    return True
