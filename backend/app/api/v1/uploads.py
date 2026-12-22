"""Audio upload flow:

  POST /uploads/init      -> validate metadata, create AudioAsset row,
                             return signed upload URL (browser PUTs direct
                             to Supabase Storage — files never transit the
                             API server, which matters on free hosting).
  POST /uploads/{id}/complete -> verify object landed, extract metadata via
                             ffprobe (downloads to temp file), set expiry.
  GET    /assets          -> list caller's assets
  GET    /assets/{id}     -> asset detail + fresh signed download URL
  DELETE /assets/{id}     -> owner-only delete + storage cleanup
"""
from __future__ import annotations

import logging
import tempfile
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import rate_limit
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.audio_asset import AudioAsset
from app.models.project import Project
from app.models.user import User
from app.schemas.asset import AssetOut, UploadInitRequest, UploadInitResponse
from app.services import audio_probe, storage, usage

log = logging.getLogger(__name__)
router = APIRouter()
settings = get_settings()


def _owned_project(db: Session, project_id: str | None, user: User) -> Project | None:
    if not project_id:
        return None
    project = db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user.id)
    )
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    return project


def _validate_upload_request(filename: str, mime_type: str | None, file_size: int) -> None:
    ext = storage.file_extension(filename)
    if ext not in settings.allowed_extensions_set:
        raise HTTPException(status_code=422, detail=f"Unsupported file extension '{ext}'.")
    if file_size <= 0:
        raise HTTPException(status_code=422, detail="file_size must be positive.")
    if file_size > settings.max_upload_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum size of {settings.max_upload_bytes} bytes.",
        )
    if mime_type:
        mt = mime_type.split(";")[0].strip().lower()
        if mt not in settings.allowed_mime_types_set:
            raise HTTPException(status_code=422, detail=f"Unsupported MIME type '{mime_type}'.")


def _asset_out(asset: AudioAsset, include_url: bool = False) -> AssetOut:
    out = AssetOut.model_validate(asset)
    if include_url:
        try:
            out.download_url = storage.signed_download_url(
                settings.storage_bucket_uploads, asset.storage_path, expires_in=1800
            )
        except Exception as exc:  # noqa: BLE001
            log.warning("signed url failed for asset %s: %s", asset.id, exc)
    return out


@router.post("/uploads/init", response_model=UploadInitResponse, status_code=201)
def init_upload(
    body: UploadInitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    _rl: None = Depends(rate_limit("uploads", settings.rate_limit_uploads_per_hour,
                                   settings.rate_limit_window_seconds)),
) -> UploadInitResponse:
    _validate_upload_request(body.filename, body.mime_type, body.file_size)
    _owned_project(db, body.project_id, user)
    usage.check_storage_quota(db, user, body.file_size)

    asset_id = storage.new_id()
    safe_name = storage.safe_filename(body.filename)
    path = storage.asset_object_path(user.id, asset_id, safe_name)

    asset = AudioAsset(
        id=asset_id,
        project_id=body.project_id,
        user_id=user.id,
        filename=safe_name,
        storage_path=path,
        mime_type=body.mime_type.split(";")[0].strip() if body.mime_type else None,
        file_size=body.file_size,
        kind="source",
        expires_at=datetime.now(UTC) + timedelta(hours=settings.asset_ttl_hours),
    )
    db.add(asset)
    usage.get_or_create_usage(db, user).current_storage_bytes += body.file_size
    db.commit()

    try:
        upload_url = storage.signed_upload_url(settings.storage_bucket_uploads, path)
    except Exception as exc:  # noqa: BLE001 — any storage failure -> 503 + rollback
        log.warning("signed upload url failed: %s", exc)
        db.delete(asset)
        db.commit()
        raise HTTPException(status_code=503, detail="Storage is unavailable.")
    return UploadInitResponse(
        asset_id=asset_id,
        upload_url=upload_url,
        storage_path=path,
        expires_at=asset.expires_at.isoformat() if asset.expires_at else None,
    )


@router.post("/uploads/{asset_id}/complete", response_model=AssetOut)
def complete_upload(
    asset_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssetOut:
    asset = db.scalar(
        select(AudioAsset).where(AudioAsset.id == asset_id, AudioAsset.user_id == user.id)
    )
    if asset is None:
        raise HTTPException(status_code=404, detail="Asset not found.")
    if asset.duration is not None:
        return _asset_out(asset)  # already probed — idempotent

    prefix = f"{user.id}/assets/{asset_id}"
    try:
        if not storage.object_exists(settings.storage_bucket_uploads, prefix):
            raise HTTPException(status_code=400, detail="Uploaded object not found in storage.")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Storage is unavailable.") from exc

    # Download to a temp file purely for ffprobe metadata extraction.
    probe = audio_probe.AudioProbe()
    try:
        url = storage.signed_download_url(settings.storage_bucket_uploads, asset.storage_path, 600)
        with tempfile.NamedTemporaryFile(suffix=Path(asset.filename).suffix, delete=False) as tmp:
            tmp_path = Path(tmp.name)
        with httpx.stream("GET", url, timeout=120) as r, open(tmp_path, "wb") as f:
            r.raise_for_status()
            f.writelines(r.iter_bytes(1 << 20))
        probe = audio_probe.probe_file(tmp_path)
    except Exception as exc:  # noqa: BLE001 — metadata is best-effort
        log.warning("metadata probe failed for asset %s: %s", asset_id, exc)
    finally:
        try:
            tmp_path.unlink(missing_ok=True)
        except OSError:
            pass

    if probe.duration is not None:
        if probe.duration < settings.min_audio_duration_seconds:
            raise HTTPException(status_code=422, detail="Audio is too short.")
        if probe.duration > settings.max_audio_duration_seconds:
            raise HTTPException(status_code=422, detail="Audio exceeds maximum duration.")
    asset.duration = probe.duration
    asset.sample_rate = probe.sample_rate
    asset.channels = probe.channels
    db.commit()
    return _asset_out(asset)


@router.get("/assets", response_model=list[AssetOut])
def list_assets(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AssetOut]:
    stmt = (
        select(AudioAsset)
        .where(AudioAsset.user_id == user.id, AudioAsset.kind == "source")
        .order_by(AudioAsset.created_at.desc())
    )
    return [_asset_out(a) for a in db.scalars(stmt)]


@router.get("/assets/{asset_id}", response_model=AssetOut)
def get_asset(
    asset_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssetOut:
    asset = db.scalar(
        select(AudioAsset).where(AudioAsset.id == asset_id, AudioAsset.user_id == user.id)
    )
    if asset is None:
        raise HTTPException(status_code=404, detail="Asset not found.")
    return _asset_out(asset, include_url=True)


@router.delete("/assets/{asset_id}", status_code=204)
def delete_asset(
    asset_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    asset = db.scalar(
        select(AudioAsset).where(AudioAsset.id == asset_id, AudioAsset.user_id == user.id)
    )
    if asset is None:
        raise HTTPException(status_code=404, detail="Asset not found.")
    storage.delete_object(settings.storage_bucket_uploads, asset.storage_path)
    usage.get_or_create_usage(db, user).current_storage_bytes = max(
        0, (usage.get_or_create_usage(db, user).current_storage_bytes or 0) - asset.file_size
    )
    db.delete(asset)
    db.commit()
