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

    # Monid live web intelligence (Phase 1 Fast Recommendations)
    monid_api_key: SecretStr = Field(default=SecretStr(""))
    monid_base_url: str = "https://api.monid.ai"
    monid_timeout_sec: float = Field(default=30.0, gt=0.0, le=120.0)
    monid_poll_interval_sec: float = Field(default=5.0, ge=1.0, le=30.0)
    monid_poll_timeout_sec: float = Field(default=90.0, gt=0.0, le=300.0)
    monid_max_cost_per_run_usd: float = Field(default=0.05, ge=0.0, le=5.0)
    monid_max_cost_per_refresh_usd: float = Field(default=0.10, ge=0.0, le=10.0)
    monid_jobs_max_runs: int = Field(default=2, ge=1, le=5)
    monid_hackathons_max_runs: int = Field(default=1, ge=1, le=3)
    monid_interviews_max_runs: int = Field(default=1, ge=1, le=3)
    monid_cache_ttl_sec: int = Field(default=21600, ge=60, le=86400)

    logs_dir: Path = Field(default=API_DIR / "logs")
    frontend_url: str = "http://localhost:5173"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    log_format: Literal["text", "json"] = "json" if IS_VERCEL else "text"

    @field_validator("frontend_url", "monid_base_url")
    @classmethod
    def normalize_urls(cls, value: str) -> str:
        return value.strip().rstrip("/")

    @property
    def has_nebius_key(self) -> bool:
        return _is_real_secret(self.nebius_api_key, "your_nebius_api_key_here")

    @property
    def has_monid_key(self) -> bool:
        return _is_real_secret(self.monid_api_key, "your_monid_api_key_here")

    @property
    def has_monid_cost_caps(self) -> bool:
        return self.monid_max_cost_per_run_usd > 0 and self.monid_max_cost_per_refresh_usd > 0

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
        monid_api_key=SecretStr((os.getenv("MONID_API_KEY") or "").strip()),
        monid_base_url=(os.getenv("MONID_BASE_URL") or "https://api.monid.ai").strip(),
        monid_timeout_sec=float(os.getenv("MONID_TIMEOUT_SEC", "30.0")),
        monid_poll_interval_sec=float(os.getenv("MONID_POLL_INTERVAL_SEC", "5.0")),
        monid_poll_timeout_sec=float(os.getenv("MONID_POLL_TIMEOUT_SEC", "90.0")),
        monid_max_cost_per_run_usd=float(os.getenv("MONID_MAX_COST_PER_RUN_USD", "0.05")),
        monid_max_cost_per_refresh_usd=float(
            os.getenv("MONID_MAX_COST_PER_REFRESH_USD", "0.10")
        ),
        monid_jobs_max_runs=int(os.getenv("MONID_JOBS_MAX_RUNS", "2")),
        monid_hackathons_max_runs=int(os.getenv("MONID_HACKATHONS_MAX_RUNS", "1")),
        monid_interviews_max_runs=int(os.getenv("MONID_INTERVIEWS_MAX_RUNS", "1")),
        monid_cache_ttl_sec=int(os.getenv("MONID_CACHE_TTL_SEC", "21600")),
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
