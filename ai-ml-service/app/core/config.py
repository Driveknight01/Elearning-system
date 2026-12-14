from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "SmartFlash-AI-Service"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"
    DEBUG: bool = True
    PORT: int = 8000
    HOST: str = "0.0.0.0"

    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:8080",
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:8080",
        "http://127.0.0.1:5173",
    ]

    # OCR Config
    TESSERACT_CMD: str = "tesseract"
    OCR_MAX_IMAGE_BYTES: int = 10 * 1024 * 1024  # 10 MB

    # DKT (Deep Knowledge Tracing - PyTorch LSTM) Config
    DKT_WEIGHTS_PATH: str = "app/dkt/weights/dkt_lstm_v1.pt"
    DKT_MAX_SEQ_LEN: int = 200
    DKT_WEAK_THRESHOLD: float = 0.60

    # LLM Config
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_PREMIUM_MODEL: str = "gemini-3.5-flash"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="allow",
    )


settings = Settings()
