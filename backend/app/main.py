"""
AI Class Room - FastAPI Application Entry Point.
Updated with automatic folder creation.
"""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import auth, chat, health, lectures, questions, quizzes, video, analytics, lti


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
