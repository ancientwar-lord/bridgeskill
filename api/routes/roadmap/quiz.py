from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

from api.schemas import RoadmapQuizRequest
from api.services.openui_stream import _stream_openui_ndjson, build_quiz_user_message

router = APIRouter()


@router.post("/quiz")
def roadmap_quiz_ndjson(payload: RoadmapQuizRequest, request: Request) -> StreamingResponse:
    """
    Explicit Quiz button endpoint.
    Loads fixed server-side `quiz` prompt and streams RoadmapQuizCard.
    """
    user_message = build_quiz_user_message(payload)
    return _stream_openui_ndjson(
        request=request,
        mode_key="quiz",
        user_message=user_message,
        route_label="/api/roadmap/quiz",
    )
