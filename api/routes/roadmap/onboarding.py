from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

from api.schemas import RoadmapGenerationRequest, SkillGapAssessmentRequest
from api.services.openui_stream import (
    _stream_openui_ndjson,
    build_onboarding_roadmap_user_message,
    build_skill_gap_user_message,
)

router = APIRouter(prefix="/onboarding")


@router.post("/skill-gap")
def onboarding_skill_gap_ndjson(
    payload: SkillGapAssessmentRequest, request: Request
) -> StreamingResponse:
    """
    Onboarding Skill Gap endpoint.
    Loads fixed server-side `skill-gap` prompt and streams SkillGapAssessmentCard.
    """
    user_message = build_skill_gap_user_message(payload)
    return _stream_openui_ndjson(
        request=request,
        mode_key="skill-gap",
        user_message=user_message,
        route_label="/api/roadmap/onboarding/skill-gap",
    )


@router.post("/generate-roadmap")
def onboarding_generate_roadmap_ndjson(
    payload: RoadmapGenerationRequest, request: Request
) -> StreamingResponse:
    """
    Onboarding Roadmap Generation endpoint.
    Loads fixed server-side `generate-roadmap` prompt and streams RoadmapTrack/RoadmapTask output.
    """
    user_message = build_onboarding_roadmap_user_message(payload)
    return _stream_openui_ndjson(
        request=request,
        mode_key="generate-roadmap",
        user_message=user_message,
        route_label="/api/roadmap/onboarding/generate-roadmap",
    )
