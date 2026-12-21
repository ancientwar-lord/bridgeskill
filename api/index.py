import time
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from api.config import IS_VERCEL, get_cors_origins, load_settings
from api.exceptions import register_exception_handlers
from api.logger import get_logger, request_id_var, setup_logging
from api.routes.recommendations import router as recommendations_router
from api.routes.roadmap import router as roadmap_router
from api.services.llm import close_llm_client
from api.services.monid import close_monid_client

APP_START_TIME = time.monotonic()

logger = get_logger("main")


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    try:
        settings = load_settings()
        setup_logging(
            level=settings.log_level,
            log_format=settings.log_format,
            log_dir=None if IS_VERCEL else settings.logs_dir,
        )
        logger.info(
            "BridgeSkill backend started | model=%s | log_format=%s | api_key_configured=%s",
            settings.llm_model,
            settings.log_format,
            settings.has_nebius_key,
            extra={
                "model": settings.llm_model,
                "log_format": settings.log_format,
                "api_key_configured": settings.has_nebius_key,
            },
        )
    except (ValueError, OSError):
        setup_logging()
        logger.warning("BridgeSkill backend started with default settings")

    try:
        yield
    finally:
        await close_monid_client()
        close_llm_client()
        logger.info("BridgeSkill backend shutdown complete")


app = FastAPI(
    title="BridgeSkill API",
    version="0.1.0",
    lifespan=lifespan,
)
register_exception_handlers(app)

allowed_origins = get_cors_origins()


@app.middleware("http")
async def log_requests(request: Request, call_next):
    incoming_id = request.headers.get("X-Request-ID", "").strip()
    request_id = incoming_id[:64] if incoming_id else str(uuid.uuid4())[:8]
    request.state.request_id = request_id
    token = request_id_var.set(request_id)
    start = time.perf_counter()
    logger.info(
        "HTTP %s %s | started",
        request.method,
        request.url.path,
        extra={"http_method": request.method, "http_path": request.url.path},
    )
    try:
        response = await call_next(request)
    except Exception:
        duration_ms = round((time.perf_counter() - start) * 1000, 1)
        logger.error(
            "HTTP %s %s | status=500 | duration_ms=%.1f",
            request.method,
            request.url.path,
            duration_ms,
            extra={
                "http_method": request.method,
                "http_path": request.url.path,
                "status_code": 500,
                "duration_ms": duration_ms,
            },
        )
        raise
    else:
        duration_ms = round((time.perf_counter() - start) * 1000, 1)
        response.headers["X-Request-ID"] = request_id
        logger.info(
            "HTTP %s %s | status=%d | duration_ms=%.1f",
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
            extra={
                "http_method": request.method,
                "http_path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": duration_ms,
            },
        )
        return response
    finally:
        request_id_var.reset(token)


app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Request-ID"],
)

app.include_router(roadmap_router, prefix="/api")
app.include_router(recommendations_router, prefix="/api")


@app.get("/api/health")
@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "bridgeskill", "version": "0.1.0"}


@app.get("/api/ready")
def readiness_check() -> dict[str, Any]:
    uptime_sec = round(time.monotonic() - APP_START_TIME, 1)
    try:
        settings = load_settings()
        return {
            "status": "ready" if settings.has_nebius_key else "degraded",
            "version": "0.1.0",
            "settings_loaded": True,
            "api_key_configured": settings.has_nebius_key,
            "monid_configured": settings.has_monid_key,
            "monid_cost_caps_configured": settings.has_monid_cost_caps,
            "model": settings.llm_model,
            "uptime_sec": uptime_sec,
        }
    except (ValueError, OSError):
        return {
            "status": "not_ready",
            "version": "0.1.0",
            "settings_loaded": False,
            "api_key_configured": False,
            "model": None,
            "uptime_sec": uptime_sec,
        }
