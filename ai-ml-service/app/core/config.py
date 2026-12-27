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

    # LLM Config (Primary + Multi-Provider Fallbacks)
    # Thứ tự ưu tiên gọi provider, cách nhau bởi dấu phẩy
    LLM_PROVIDER_ORDER: str = "gemini,groq,cerebras,openrouter,deepseek,openai,custom"
    LLM_REQUEST_TIMEOUT_SEC: float = 15.0
    LLM_CONNECT_TIMEOUT_SEC: float = 5.0
    LLM_COOLDOWN_BUSY_SEC: int = 60
    LLM_COOLDOWN_DEAD_SEC: int = 1800

    # 1. Google Gemini
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_PREMIUM_MODEL: str = "gemini-3.5-flash"
    GEMINI_FALLBACK_MODELS: str = "gemini-3.8-flash"

    # 2. Groq (Free tier rất nhanh ~500-1000 tok/s, OpenAI-compatible)
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "openai/gpt-oss-120b"
    GROQ_FALLBACK_MODEL: str = "qwen/qwen3.8-27b"

    # 3. Cerebras (Free tier 1M tok/ngày, siêu nhanh, OpenAI-compatible)
    CEREBRAS_API_KEY: str = ""
    CEREBRAS_MODEL: str = "llama-3.3-70b"

    # 4. OpenRouter (Aggregator nhiều model :free & trả phí, OpenAI-compatible)
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODEL: str = "google/gemma-4-31b-it:free"
    OPENROUTER_FALLBACK_MODEL: str = "openrouter/free"

    # 5. DeepSeek (Hiệu năng tốt cho tiếng Việt, Toán/Lý/Hóa & JSON)
    DEEPSEEK_API_KEY: str = ""
    DEEPSEEK_MODEL: str = "deepseek-chat"

    # 6. OpenAI
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    # 7. Custom OpenAI-compatible (Ollama, Together, Mistral, SambaNova...)
    CUSTOM_LLM_BASE_URL: str = ""
    CUSTOM_LLM_API_KEY: str = ""
    CUSTOM_LLM_MODEL: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="allow",
    )


settings = Settings()
