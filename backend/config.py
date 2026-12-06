from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    """Application settings loaded from the root .env file."""

    app_name: str = "AI Scam Shield API"
    app_env: str = "development"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    frontend_url: str = "http://localhost:5173"

    # AI / Threat Intelligence API Keys (configure in root .env)
    openai_api_key: str = ""
    gemini_api_key: str = ""
    virustotal_api_key: str = ""
    google_safe_browsing_api_key: str = ""

    # Messaging Bot Webhook Credentials (optional)
    telegram_bot_token: str = ""
    telegram_webhook_secret: str = ""
    whatsapp_verify_token: str = "ai-scam-shield-verify"
    whatsapp_access_token: str = ""
    whatsapp_phone_number_id: str = ""

    # LLM Service Configuration
    llm_provider: str = "auto"  # "auto" | "gemini" | "openai"
    gemini_model: str = "gemini-2.5-flash"
    openai_model: str = "gpt-4o-mini"
    llm_timeout_seconds: float = 10.0
    llm_max_retries: int = 2

    # Security, CORS, Rate Limiting & API Protection
    app_api_key: str = ""
    cors_allowed_origins: str = ""
    cors_allow_extension_regex: str = r"^chrome-extension://[a-z]{32}$"
    rate_limit_enabled: bool = True
    rate_limit_requests: int = 120
    rate_limit_analyze_requests: int = 80
    rate_limit_window_seconds: int = 60

    # Combined Risk Scoring Weights & False-Positive Controls
    rule_score_weight: float = 0.55
    llm_confidence_weight: float = 0.45
    rule_score_saturation: int = 85
    trusted_domain_discount: float = 0.60
    benign_alert_score_cap: int = 25

    model_config = SettingsConfigDict(
        env_file=ROOT_ENV_PATH,
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
