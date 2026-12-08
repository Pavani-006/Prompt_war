import os
from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = Path(__file__).resolve().parents[3]
_DEFAULT_DATA_DIR = Path("/tmp/findora_data") if os.environ.get("VERCEL") else (BACKEND_DIR / "data")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    port: int = 8080
    allowed_origins: str = "http://localhost:5173,http://localhost:8080"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    firebase_project_id: str = ""
    firebase_storage_bucket: str = ""
    google_application_credentials: str = ""
    firebase_service_account_json: str = ""

    allow_dev_auth: bool = True
    dev_jwt_secret: str = "findora-dev-secret-do-not-use-in-prod"

    match_weight_visual: float = 0.30
    match_weight_text: float = 0.25
    match_weight_category: float = 0.15
    match_weight_location: float = 0.15
    match_weight_date: float = 0.15
    match_min_threshold: float = 0.32

    sqlite_db_path: str = str(_DEFAULT_DATA_DIR / "findora_dev.db")
    local_upload_dir: str = str(_DEFAULT_DATA_DIR / "uploads")

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def is_firebase_configured(self) -> bool:
        return bool(
            self.firebase_project_id
            and (self.google_application_credentials or self.firebase_service_account_json)
        )

    @property
    def is_gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
