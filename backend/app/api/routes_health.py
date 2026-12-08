from fastapi import APIRouter
from app.core.config import get_settings
from app.core.database import get_repository
from app.core.security import init_firebase_admin
from app.core.storage import is_firebase_storage_active
from app.models.schemas import utc_now_iso
from app.services.gemini_service import gemini_service

router = APIRouter(tags=["health"])


def _build_health_payload():
    settings = get_settings()
    repo = get_repository()
    fb_ready = init_firebase_admin() is not None

    return {
        "status": "ok",
        "app": "Findora AI",
        "environment": settings.app_env,
        "services": {
            "auth": "firebase" if fb_ready else "dev_fallback",
            "database": repo.mode,
            "storage": "firebase_storage" if is_firebase_storage_active() else "local_disk_fallback",
            "ai": "gemini" if gemini_service.is_available() else "heuristic_fallback",
        },
        "gemini_model": settings.gemini_model,
        "timestamp": utc_now_iso(),
    }


@router.get("/health")
def health_root():
    return _build_health_payload()


@router.get("/api/health")
def health_api():
    return _build_health_payload()
