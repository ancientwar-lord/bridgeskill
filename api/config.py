import os
from functools import lru_cache
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from pydantic import BaseModel, Field, SecretStr, field_validator

API_DIR = Path(__file__).resolve().parent
ROOT_DIR = API_DIR.parent

load_dotenv(ROOT_DIR / ".env")
load_dotenv(API_DIR / ".env")

IS_VERCEL = bool(os.getenv("VERCEL"))

ReasoningEffort = Literal["none", "low", "medium", "high"]


def _is_real_secret(secret: SecretStr, placeholder: str = "") -> bool:
    raw = secret.get_secret_value().strip()
    return bool(raw and raw != placeholder and not raw.startswith("your_"))


class Settings(BaseModel):
    nebius_api_key: SecretStr = Field(default=SecretStr(""))
    nebius_base_url: str = "https://api.tokenfactory.nebius.com/v1/"
    llm_model: str = "google/gemma-3-27b-it"
    llm_temperature: float = Field(default=0.4, ge=0.0, le=2.0)
    llm_timeout_sec: float = Field(default=45.0, gt=0.0)
    llm_max_retries: int = Field(default=2, ge=0, le=5)

    logs_dir: Path = Field(default=API_DIR / "logs")
    frontend_url: str = "http://localhost:5173"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    log_format: Literal["text", "json"] = "json" if IS_VERCEL else "text"

    @field_validator("frontend_url")
    @classmethod
    def normalize_frontend_url(cls, value: str) -> str:
        return value.strip().rstrip("/")

    @property
    def has_nebius_key(self) -> bool:
        return _is_real_secret(self.nebius_api_key, "your_nebius_api_key_here")

    @property
    def cors_origin_list(self) -> list[str]:
        origins: list[str] = []
        for candidate in [self.frontend_url, *self.cors_origins.split(",")]:
            cleaned = candidate.strip().rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
        return origins


@lru_cache
def load_settings() -> Settings:
    raw_log_level = (os.getenv("LOG_LEVEL") or "INFO").strip().upper()
    if raw_log_level not in {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}:
        raw_log_level = "INFO"

    raw_log_format = (
        os.getenv("LOG_FORMAT") or ("json" if IS_VERCEL else "text")
    ).strip().lower()
    if raw_log_format not in {"text", "json"}:
        raw_log_format = "json" if IS_VERCEL else "text"


    settings = Settings(
        nebius_api_key=SecretStr((os.getenv("NEBIUS_API_KEY") or "").strip()),
        nebius_base_url=(
            os.getenv("NEBIUS_BASE_URL") or "https://api.tokenfactory.nebius.com/v1/"
        ).strip(),
        llm_model=(os.getenv("LLM_MODEL") or "google/gemma-3-27b-it").strip(),
        llm_temperature=float(os.getenv("LLM_TEMPERATURE", "0.4")),
        llm_timeout_sec=float(os.getenv("LLM_TIMEOUT_SEC", "45.0")),
        llm_max_retries=int(os.getenv("LLM_MAX_RETRIES", "2")),
        frontend_url=os.getenv("FRONTEND_URL", "http://localhost:5173"),
        cors_origins=os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ),
        log_level=raw_log_level,  # type: ignore[arg-type]
        log_format=raw_log_format,  # type: ignore[arg-type]
    )

    if not IS_VERCEL:
        try:
            settings.logs_dir.mkdir(parents=True, exist_ok=True)
        except OSError:
            pass

    return settings


def get_cors_origins() -> list[str]:
    try:
        return load_settings().cors_origin_list
    except (ValueError, OSError):
        raw_frontend = os.getenv("FRONTEND_URL", "http://localhost:5173")
        raw_cors = os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        )
        origins: list[str] = []
        for candidate in [raw_frontend, *raw_cors.split(",")]:
            cleaned = candidate.strip().rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
        return origins
