"""Tests for the main FastAPI application creation."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.main import create_app


def test_create_app_returns_fastapi_instance():
    """Test that create_app factory function returns a FastAPI instance."""
    app = create_app()
    assert isinstance(app, FastAPI)


def test_create_app_configures_metadata():
    """Test that application metadata matches configuration settings."""
    app = create_app()
    settings = get_settings()

    assert app.title == settings.APP_NAME
    assert app.version == settings.APP_VERSION
    assert "Hệ thống AI hỗ trợ dạy-học" in app.description
    assert app.docs_url == "/docs"
    assert app.redoc_url == "/redoc"


def test_create_app_configures_cors():
    """Test that CORSMiddleware is correctly configured with allowed origins."""
    app = create_app()
    settings = get_settings()

    # Find the CORSMiddleware in the user_middleware list
    cors_middlewares = [m for m in app.user_middleware if m.cls == CORSMiddleware]
    assert len(cors_middlewares) == 1

    cors_kwargs = cors_middlewares[0].kwargs
    expected_origins = settings.ALLOWED_ORIGINS.split(",")

    assert cors_kwargs.get("allow_origins") == expected_origins
    assert cors_kwargs.get("allow_credentials") is True
    assert cors_kwargs.get("allow_methods") == ["*"]
    assert cors_kwargs.get("allow_headers") == ["*"]


def test_create_app_registers_routers():
    """Test that all expected routers are registered with the application."""
    app = create_app()

    # Extract all registered route paths
    route_paths = [route.path for route in app.routes if hasattr(route, "path")]

    # Check for expected prefixes/endpoints
    expected_paths = [
        "/health",
        "/api/auth/register",
        "/api/lectures/",
        "/api/questions/",
        "/api/quizzes/",
        "/api/chat/{lecture_id}",
        "/api/video/{lecture_id}/create",
    ]

    for expected_path in expected_paths:
        assert expected_path in route_paths, f"Expected route {expected_path} to be registered"
