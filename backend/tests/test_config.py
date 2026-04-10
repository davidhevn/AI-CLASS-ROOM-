"""Tests for application configuration and settings."""

from app.config import Settings, get_settings


def test_get_settings_returns_settings_instance():
    """Test that get_settings returns a Settings instance."""
    settings = get_settings()
    assert isinstance(settings, Settings)


def test_get_settings_is_cached():
    """Test that get_settings is cached and returns the exact same instance."""
    settings_1 = get_settings()
    settings_2 = get_settings()

    # Since get_settings uses @lru_cache, it should return the exact same object
    assert settings_1 is settings_2


def test_settings_default_values():
    """Test that Settings has the expected default values when no env vars are set.

    Note: If environment variables are set during test execution, this might fail,
    but typically tests run in an isolated environment.
    """
    settings = get_settings()

    # Assert some of the core app defaults
    assert settings.APP_NAME == "AI Class Room API"
    assert settings.APP_VERSION == "1.0.0"
    assert settings.DEBUG is False
    assert settings.ALLOWED_ORIGINS == "http://localhost:3000,https://ai-class-room-lac.vercel.app"
