import secrets
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "Intelligent Diabetes Detection and Lifestyle Management Assistant"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # Database (configure DATABASE_URL in backend/.env for PostgreSQL)
    DATABASE_URL: str = "sqlite:///./diabetes_local.db"

    # Machine Learning
    MODEL_PATH: str = "app/ml/model.joblib"

    # Emergency Hotline
    EMERGENCY_HOTLINE: str = "911 / 997"

    # Email & SMTP Settings (configure via environment variables)
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 465
    SMTP_SECURE: bool = True
    SMTP_USER: str = ""
    SMTP_PASS: str = ""
    EMAIL_FROM: str = ""

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
    ]

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
