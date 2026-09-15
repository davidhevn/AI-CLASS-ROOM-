"""
AI Class Room - Backend Configuration
Centralized environment variable management using Pydantic Settings.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env.local"),
        case_sensitive=True,
        extra="ignore",
    )

    # --- App ---
    APP_NAME: str = "AI Class Room API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    TESTING: bool = False
    ALLOWED_ORIGINS: str = "http://localhost:3000,https://ai-class-room-lac.vercel.app"
    ENABLE_LTI_DEMO: bool = False

    # --- InsForge ---
    INSFORGE_URL: str = ""
    INSFORGE_ANON_KEY: str = ""
    INSFORGE_API_KEY: str = ""
    NEXT_PUBLIC_INSFORGE_URL: str = ""
    NEXT_PUBLIC_INSFORGE_ANON_KEY: str = ""

    # --- Legacy Supabase variables (temporary compatibility only) ---
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_KEY: str = ""

    # --- AI / LLM ---
    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    DEEPSEEK_API_KEY: str = ""
    VOYAGE_API_KEY: str = ""
    VOYAGE_MODEL: str = "voyage-4"

    # --- Hugging Face ---
    HF_API_TOKEN: str = ""
    HF_SPACE_URL: str = ""
    MOCK_VIDEO_MODE: bool = False

    # --- Uploads ---
    MAX_UPLOAD_MB: int = 50

@lru_cache()
def get_settings() -> Settings:
    """Cached settings instance - loaded once, reused everywhere."""
    settings = Settings()
    if not settings.INSFORGE_URL:
        settings.INSFORGE_URL = settings.NEXT_PUBLIC_INSFORGE_URL
    if not settings.INSFORGE_ANON_KEY:
        settings.INSFORGE_ANON_KEY = settings.NEXT_PUBLIC_INSFORGE_ANON_KEY
    return settings
