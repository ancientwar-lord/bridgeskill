from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

from api.schemas import RoadmapAskAiRequest
from api.services.openui_stream import _stream_openui_ndjson, build_ask_ai_user_message

router = APIRouter()


@router.post("/ask-ai")
def roadmap_ask_ai_ndjson(payload: RoadmapAskAiRequest, request: Request) -> StreamingResponse:
    """
    Unified Roadmap Ask AI endpoint (task or subtask).
    Loads fixed server-side `ask-ai` prompt and streams NDJSON ChatCompletionChunks.
    """
    user_message = build_ask_ai_user_message(payload)
    return _stream_openui_ndjson(
        request=request,
        mode_key="ask-ai",
        user_message=user_message,
        route_label="/api/roadmap/ask-ai",
    )
