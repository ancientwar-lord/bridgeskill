from fastapi import APIRouter

from api.config import load_settings
from api.services.recommendations.models import RecommendationStatusResponse

router = APIRouter()


@router.get("/status", response_model=RecommendationStatusResponse)
def get_recommendations_status() -> RecommendationStatusResponse:
    """
    Public configuration status only — NEVER returns API keys or wallet details.
    Intended for app bootstrap; popup open / milestone toggle must NOT fetch this.
    """
    settings = load_settings()
    return RecommendationStatusResponse(
        monidConfigured=settings.has_monid_key,
        monidCostCapsConfigured=settings.has_monid_cost_caps,
        nebiusConfigured=settings.has_nebius_key,
        jobsMaxRuns=settings.monid_jobs_max_runs,
        hackathonsMaxRuns=settings.monid_hackathons_max_runs,
        interviewsMaxRuns=settings.monid_interviews_max_runs,
        maxCostPerRunUsd=settings.monid_max_cost_per_run_usd,
        maxCostPerRefreshUsd=settings.monid_max_cost_per_refresh_usd,
        cacheTtlSec=settings.monid_cache_ttl_sec,
        cacheLimitations=(
            "Demo in-memory backend cache (single-instance, 6h TTL) + browser localStorage. "
            "Public multi-instance deployment requires a shared cache & shared rate limiter."
        ),
        phaseScopeNote=(
            "Phase 1 vertical slice: deterministic UI & canonical cache only "
            "(no OpenUI generative board or Nebius calls in recommendation popups)."
        ),
    )
