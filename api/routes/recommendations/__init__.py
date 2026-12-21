from fastapi import APIRouter

from api.routes.recommendations.data import router as data_router
from api.routes.recommendations.refresh import router as refresh_router
from api.routes.recommendations.status import router as status_router

router = APIRouter(prefix="/recommendations", tags=["recommendations"])
router.include_router(status_router)
router.include_router(refresh_router)
router.include_router(data_router)
