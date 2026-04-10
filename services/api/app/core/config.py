"""Application configuration loaded from environment variables."""

import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    PROJECT_NAME: str = "Perception Lab API"
    VERSION: str = "1.0.0"

    # Environment
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")  # development | production

    # Service URLs
    ML_SERVICE_URL: str = os.getenv("ML_SERVICE_URL", "http://127.0.0.1:8081")
    SCREENSHOT_SERVICE_URL: str = os.getenv("SCREENSHOT_SERVICE_URL", "http://127.0.0.1:8082")

    # Supabase
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "")

    # Gemini (free tier)
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

    # Redis (optional)
    REDIS_URL: str = os.getenv("REDIS_URL", "")

    # CORS — tightened for production
    _cors_env = os.getenv("CORS_ORIGINS", "")
    CORS_ORIGINS: list[str] = (
        [o.strip() for o in _cors_env.split(",") if o.strip()]
        if _cors_env
        else [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "https://perceptionlab.app",
        ]
    )

    # Security
    ALLOW_LOCAL_URLS: bool = os.getenv("ALLOW_LOCAL_URLS", "false").lower() == "true"
    MAX_URL_LENGTH: int = 2048
    MAX_ANALYSIS_POPULATION: int = 500
    RATE_LIMIT_PER_MINUTE: int = int(os.getenv("RATE_LIMIT_PER_MINUTE", "20"))


settings = Settings()
