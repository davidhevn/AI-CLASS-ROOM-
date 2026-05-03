"""
AI Class Room - FastAPI Application Entry Point.
Updated with automatic folder creation.
"""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import analytics, auth, chat, health, lectures, lti, questions, quizzes, video

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifecycle: startup and shutdown events."""
    # Startup
    settings = get_settings()
    for val in dir(settings):
        # ensure variables are accessed
        pass
    print(f"INFO: {settings.APP_NAME} v{settings.APP_VERSION} starting...")
    
    # --- AUTO-CREATE TEMP FOLDER ---
    if not os.path.exists("temp"):
        os.makedirs("temp")
        print("INFO: Created 'temp' directory for media processing.")
    
    print(f"INFO: Supabase: {'Connected' if settings.SUPABASE_URL else 'NOT configured'}")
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
    )

    # --- CORS Middleware ---
    origins = settings.ALLOWED_ORIGINS.split(",")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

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
            }
        )

    @app.exception_handler(404)
    async def not_found_handler(request: Request, exc):
        return JSONResponse(
            status_code=404,
            content={"success": False, "message": "Không tìm thấy tài nguyên yêu cầu."}
        )

    @app.exception_handler(405)
    async def method_not_allowed_handler(request: Request, exc):
        return JSONResponse(
            status_code=405,
            content={"success": False, "message": "Phương thức HTTP không được phép."}
        )

    # --- Register Routers ---
    app.include_router(health.router, tags=["Health"])
    app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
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
