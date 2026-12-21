from fastapi import APIRouter

from api.routes.roadmap.ask_ai import router as ask_ai_router
from api.routes.roadmap.onboarding import router as onboarding_router
from api.routes.roadmap.quiz import router as quiz_router

router = APIRouter(prefix="/roadmap", tags=["roadmap"])

router.include_router(ask_ai_router)
router.include_router(onboarding_router)
router.include_router(quiz_router)
