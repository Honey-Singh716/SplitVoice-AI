"""Application settings loaded from environment / .env."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- Supabase ---
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # --- Database ---
    # Dev fallback is SQLite so the backend runs with zero setup; production
    # MUST point at Supabase Postgres.
    database_url: str = "sqlite:///./voicesplit.db"

    # --- Server ---
    backend_env: str = "development"
    payment_provider: str = "mock"          # mock | paytm
    paytm_mid: str = ""
    paytm_merchant_key: str = ""
    paytm_website: str = ""
    paytm_industry: str = ""
    paytm_callback_url: str = ""
    backend_host: str = "127.0.0.1"
    backend_port: int = 8000
    cors_origins: str = "http://localhost:5173"

    # --- Uploads / storage ---
    storage_bucket_uploads: str = "uploads"
    storage_bucket_results: str = "results"
    max_upload_bytes: int = 500 * 1024 * 1024          # 500 MB
    max_audio_duration_seconds: int = 4 * 60 * 60      # 4 h
    min_audio_duration_seconds: float = 0.5
    allowed_audio_extensions: str = ".wav,.mp3,.flac,.ogg,.m4a,.aac,.opus"
    allowed_audio_mime_types: str = (
        "audio/wav,audio/x-wav,audio/wave,audio/mpeg,audio/mp3,audio/flac,"
        "audio/ogg,audio/mp4,audio/x-m4a,audio/aac,audio/opus,audio/webm"
    )
    asset_ttl_hours: int = 72                            # temp storage lifetime
    storage_quota_bytes_per_user: int = 2 * 1024**3      # 2 GB

    # --- Jobs / queue ---
    max_active_jobs_per_user: int = 3                     # queued+running
    max_pending_jobs_per_user: int = 10
    job_lease_seconds: int = 600
    max_request_body_bytes: int = 2 * 1024 * 1024         # JSON bodies; files go to storage

    # --- Rate limiting (requests per window, in-memory) ---
    rate_limit_uploads_per_hour: int = 30
    rate_limit_jobs_per_hour: int = 60
    rate_limit_window_seconds: int = 3600

    # --- Worker ---
    worker_poll_interval_seconds: int = 5
    worker_token: str = ""                                # empty = dev mode (warn)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def allowed_extensions_set(self) -> set[str]:
        return {e.strip().lower() for e in self.allowed_audio_extensions.split(",") if e.strip()}

    @property
    def allowed_mime_types_set(self) -> set[str]:
        return {m.strip().lower() for m in self.allowed_audio_mime_types.split(",") if m.strip()}

    @property
    def is_production(self) -> bool:
        return self.backend_env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
