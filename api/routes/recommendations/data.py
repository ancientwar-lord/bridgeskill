from fastapi import APIRouter, HTTPException

from api.services.recommendations.cache import recommendation_cache
from api.services.recommendations.models import CanonicalRecommendationBundle

router = APIRouter()


@router.get("/data/{data_version}", response_model=CanonicalRecommendationBundle)
def get_cached_recommendation_data(data_version: str) -> CanonicalRecommendationBundle:
    """Read-only canonical cache lookup. Cache miss returns 404 CACHE_MISS and NEVER triggers paid runs."""
    cleaned = data_version.strip()
    if not cleaned or len(cleaned) > 64:
        raise HTTPException(
            status_code=400,
            detail={"code": "INVALID_DATA_VERSION", "message": "Invalid dataVersion."},
        )
    bundle = recommendation_cache.get_by_version(cleaned)
    if bundle is None:
        raise HTTPException(
            status_code=404,
            detail={
                "code": "CACHE_MISS",
                "message": "Cached recommendation snapshot was not found or expired.",
            },
        )
    return bundle
