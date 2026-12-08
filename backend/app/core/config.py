from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    PROJECT_NAME: str = "Intelligent Diabetes Detection and Lifestyle Management Assistant"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = "production_fyp_secret_key_change_me_in_real_deployment_32_chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    
    # Database
    DATABASE_URL: str = "postgresql://diabetes_user:secure_password@localhost:5432/diabetes_assistant_db"
    
    # Machine Learning
    MODEL_PATH: str = "app/ml/model.joblib"
    
    # Emergency Hotline
    EMERGENCY_HOTLINE: str = "911 / 997"
    
    # Email & SMTP Settings
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 465
    SMTP_SECURE: bool = True
    SMTP_USER: str = "oa6265623@gmail.com"
    SMTP_PASS: str = "fxawrvniumooncro"
    EMAIL_FROM: str = "GlucoSense AI <oa6265623@gmail.com>"

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000"
    ]

    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
