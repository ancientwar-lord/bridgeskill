from fastapi import APIRouter, HTTPException

from api.config import load_settings
from api.schemas import (
    HackathonsRefreshRequest,
    InterviewsRefreshRequest,
    JobsRefreshRequest,
)
from api.services.monid.client import MonidError, get_monid_client
from api.services.monid.contracts import MonidContractError
from api.services.recommendations.cache import recommendation_cache
from api.services.recommendations.collector import (
    collect_hackathons,
    collect_interviews,
    collect_jobs_and_interviews,
)
from api.services.recommendations.models import CanonicalRecommendationBundle

router = APIRouter()


def _guard_refresh_ready() -> None:
    settings = load_settings()
    if not settings.has_monid_key:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "MONID_NOT_CONFIGURED",
                "message": "MONID_API_KEY is not configured on the server.",
            },
        )
    if not settings.has_monid_cost_caps:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "MONID_COST_CAP_NOT_CONFIGURED",
                "message": "Positive Monid USD cost caps must be configured before paid refresh.",
            },
        )
    if not recommendation_cache.check_rate_limit():
        raise HTTPException(
            status_code=429,
            detail={
                "code": "RATE_LIMITED",
                "message": "Demo refresh rate limit reached. Please wait a minute before refreshing again.",
            },
        )


def _raise_for_monid_error(exc: Exception) -> None:
    if isinstance(exc, MonidContractError):
        raise HTTPException(
            status_code=502,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc
    if isinstance(exc, MonidError):
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc
    raise HTTPException(
        status_code=502,
        detail={"code": "RECOMMENDATIONS_REFRESH_FAILED", "message": "Refresh failed."},
    ) from exc


@router.post("/hackathons/refresh", response_model=CanonicalRecommendationBundle)
async def refresh_hackathons(req: HackathonsRefreshRequest) -> CanonicalRecommendationBundle:
    """Explicit paid HackList crawl refresh (max 1 Monid run, zero Nebius calls)."""
    _guard_refresh_ready()
    settings = load_settings()
    client = get_monid_client(settings)
    try:
        return await collect_hackathons(
            client=client,
            cache=recommendation_cache,
            settings=settings,
            target_role=req.profile.targetRole,
            location=req.location or "",
        )
    except (MonidError, MonidContractError) as exc:
        _raise_for_monid_error(exc)
        raise


@router.post("/interviews/refresh", response_model=CanonicalRecommendationBundle)
async def refresh_interviews(req: InterviewsRefreshRequest) -> CanonicalRecommendationBundle:
    """Explicit paid Reddit interview questions refresh (max 1 Monid run, zero Nebius calls)."""
    _guard_refresh_ready()
    settings = load_settings()
    client = get_monid_client(settings)
    focus_skills = [
        *req.profile.learningGaps,
        *req.profile.basicSkills,
        *req.profile.knownSkills,
    ]
    try:
        return await collect_interviews(
            client=client,
            cache=recommendation_cache,
            settings=settings,
            target_role=req.profile.targetRole,
            focus_skills=focus_skills,
            experience_level=req.profile.experienceLevel or "Unspecified",
        )
    except (MonidError, MonidContractError) as exc:
        _raise_for_monid_error(exc)
        raise


@router.post("/jobs/refresh", response_model=CanonicalRecommendationBundle)
async def refresh_jobs(req: JobsRefreshRequest) -> CanonicalRecommendationBundle:
    """
    Explicit paid Jobs + Skill Demand + Reddit Interviews refresh:
    - Requires explicit `jobSource` (`crawl4ai_linkedin` or `litescrape_google`)
    - Max 2 Monid runs, zero Nebius calls, NO automatic fallback between job sources
    """
    _guard_refresh_ready()
    settings = load_settings()
    client = get_monid_client(settings)
    try:
        return await collect_jobs_and_interviews(
            client=client,
            cache=recommendation_cache,
            settings=settings,
            target_role=req.profile.targetRole,
            location=req.location,
            job_source=req.jobSource,
            known_skills=req.profile.knownSkills,
            basic_skills=req.profile.basicSkills,
            learning_gaps=req.profile.learningGaps,
            excluded_skills=req.profile.excludedSkills,
            experience_level=req.profile.experienceLevel or "Unspecified",
            demo_limit=req.demoLimit,
        )
    except (MonidError, MonidContractError) as exc:
        _raise_for_monid_error(exc)
        raise
