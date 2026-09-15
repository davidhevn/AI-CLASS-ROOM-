"""
AI Class Room - FastAPI Application Entry Point.
Updated with automatic folder creation.
"""

import json
import logging
import os
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.middleware.rate_limit import check_rate_limit, get_rate_limit_category
from app.routers import admin, analytics, auth, chat, health, lectures, lti, questions, quizzes, video

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifecycle: startup and shutdown events."""
    # Startup
    settings = get_settings()
    print(f"INFO: {settings.APP_NAME} v{settings.APP_VERSION} starting...")

    # --- AUTO-CREATE TEMP FOLDER ---
    if not os.path.exists("temp"):
        os.makedirs("temp")
        print("INFO: Created 'temp' directory for media processing.")

    if settings.INSFORGE_URL and settings.INSFORGE_API_KEY:
        await video.recover_incomplete_video_jobs()

    print(f"INFO: InsForge: {'Connected' if settings.INSFORGE_URL else 'NOT configured'}")
    print(f"INFO: Gemini: {'Configured' if settings.GEMINI_API_KEY else 'NOT configured'}")
    yield
    # Shutdown
    print("INFO: Shutting down...")


def create_app() -> FastAPI:
    """Factory function to create and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="Hệ thống AI hỗ trợ dạy-học tích hợp Video Lip-sync, "
        "sinh câu hỏi và chấm điểm tự động.",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
        # Avoid 307 redirects that emit http:// Location behind Fly TLS
        # (browsers block those as Mixed Content from https://aiclassroom.io.vn).
        redirect_slashes=False,
    )

    # --- CORS Middleware ---
    origins = [origin.strip() for origin in settings.ALLOWED_ORIGINS.split(",") if origin.strip()]
    if "*" in origins:
        raise RuntimeError("Wildcard CORS origins are not allowed")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def pilot_security_middleware(request: Request, call_next):
        """Apply request limits and baseline security headers."""
        started_at = time.perf_counter()
        request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit() and int(content_length) > 26 * 1024 * 1024:
            return JSONResponse(
                status_code=413,
                content={"success": False, "message": "Request body quá lớn"},
                headers={"X-Request-ID": request_id},
            )

        if (
            not settings.TESTING
            and request.url.path not in {"/health", "/docs", "/redoc", "/openapi.json"}
        ):
            try:
                await check_rate_limit(
                    request,
                    get_rate_limit_category(f"{request.method} {request.url.path}"),
                )
            except Exception as error:
                if getattr(error, "status_code", None) == 429:
                    return JSONResponse(
                        status_code=429,
                        content={"success": False, "message": str(error.detail)},
                        headers={"X-Request-ID": request_id, "Retry-After": "60"},
                    )
                raise

        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        logger.info(
            json.dumps(
                {
                    "event": "request_complete",
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "status": response.status_code,
                    "duration_ms": round((time.perf_counter() - started_at) * 1000, 2),
                }
            )
        )
        return response

    # --- Global Exception Handler ---
    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        """Catch-all handler for unhandled exceptions."""
        logger.error(f"Unhandled exception: {exc}", exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "message": "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.",
                "detail": str(exc) if settings.DEBUG else None,
            },
        )

    @app.exception_handler(404)
    async def not_found_handler(request: Request, exc):
        return JSONResponse(
            status_code=404,
            content={"success": False, "message": "Không tìm thấy tài nguyên yêu cầu."},
        )

    @app.exception_handler(405)
    async def method_not_allowed_handler(request: Request, exc):
        return JSONResponse(
            status_code=405,
            content={"success": False, "message": "Phương thức HTTP không được phép."},
        )

    # --- Register Routers ---
    app.include_router(health.router, tags=["Health"])
    app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
    app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])
    app.include_router(lectures.router, prefix="/api/lectures", tags=["Lectures"])
    app.include_router(questions.router, prefix="/api/questions", tags=["Questions"])
    app.include_router(quizzes.router, prefix="/api/quizzes", tags=["Quizzes"])
    app.include_router(chat.router, prefix="/api/chat", tags=["Chat"])
    app.include_router(video.router, prefix="/api/video", tags=["Video"])
    app.include_router(analytics.router, prefix="/api/analytics", tags=["Analytics"])
    app.include_router(lti.router, prefix="/api/lti", tags=["LTI Integration"])

    return app


# Create the app instance
app = create_app()
