from fastapi import APIRouter

from app.core.config import get_settings

router = APIRouter()


@router.get("/health")
def health() -> dict:
    settings = get_settings()
    return {"status": "ok", "version": "0.1.0", "env": settings.backend_env}


@router.get("/config")
def public_config() -> dict:
    """Non-sensitive public configuration for the frontend."""
    settings = get_settings()
    return {
        "version": "0.1.0",
        "env": settings.backend_env,
        "features": {
            "speech_separation": True,
            "singing_separation": True,   # legacy alias for music stems
            "music_separation": True,     # vocals/drums/bass/other via Demucs
            "max_upload_bytes": settings.max_upload_bytes,
            "allowed_extensions": sorted(settings.allowed_extensions_set),
        },
        "limits": {
            "max_active_jobs": settings.max_active_jobs_per_user,
            "storage_quota_bytes": settings.storage_quota_bytes_per_user,
            "max_audio_duration_seconds": settings.max_audio_duration_seconds,
        },
    }
