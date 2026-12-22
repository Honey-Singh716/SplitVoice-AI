"""Processing job API: create (DB-backed queue), list, detail, cancel.

The queue is Postgres/SQLite-backed — no Redis/Celery required. Workers claim
PENDING jobs via /worker/jobs/next. Progress only ever comes from real worker
updates; the API never fabricates completion.
"""
from __future__ import annotations

import logging
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import rate_limit
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.audio_asset import AudioAsset
from app.models.processing_job import JobStatus, ProcessingJob, ProcessingType
from app.models.project import Project
from app.models.user import User
from app.schemas.job import (
    ExportOut,
    ExportRequest,
    JobCreate,
    JobOut,
    ModelRunOut,
    TrackOut,
)
from app.services import export as export_service
from app.services import storage, usage

log = logging.getLogger(__name__)
router = APIRouter()
settings = get_settings()


def _track_out(track, include_url: bool = True) -> TrackOut:
    url = None
    if include_url:
        try:
            url = storage.signed_download_url(
                settings.storage_bucket_results, track.asset_path, expires_in=3600
            )
        except Exception as exc:  # noqa: BLE001
            log.warning("track signed url failed: %s", exc)
    return TrackOut(
        id=track.id,
        speaker_label=track.speaker_label,
        track_name=track.track_name,
        duration=track.duration,
        sample_rate=track.sample_rate,
        channels=track.channels,
        download_url=url,
    )


def _job_out(job: ProcessingJob, db: Session | None = None) -> JobOut:
    source_url = None
    if job.source_asset_id and db is not None:
        asset = db.get(AudioAsset, job.source_asset_id)
        if asset is not None:
            try:
                source_url = storage.signed_download_url(
                    settings.storage_bucket_uploads, asset.storage_path, expires_in=3600
                )
            except Exception as exc:  # noqa: BLE001
                log.warning("source asset signed url failed: %s", exc)
    return JobOut(
        id=job.id,
        project_id=job.project_id,
        source_asset_id=job.source_asset_id,
        source_download_url=source_url,
        status=job.status.value,
        progress=job.progress,
        processing_type=job.processing_type.value,
        error_code=job.error_code,
        error_message=job.error_message,
        attempts=job.attempts,
        tracks=[_track_out(t) for t in job.tracks] if job.status == JobStatus.COMPLETED else [],
        model_runs=[
            ModelRunOut(
                model_name=r.model_name,
                model_version=r.model_version,
                device=r.device,
                processing_duration=r.processing_duration,
            )
            for r in job.model_runs
        ],
        created_at=job.created_at,
        started_at=job.started_at,
        completed_at=job.completed_at,
    )


def _get_owned_job(db: Session, job_id: str, user: User) -> ProcessingJob:
    job = db.scalar(
        select(ProcessingJob).where(ProcessingJob.id == job_id, ProcessingJob.user_id == user.id)
    )
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found.")
    return job


@router.post("/jobs", response_model=JobOut, status_code=201)
def create_job(
    body: JobCreate,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    _rl: None = Depends(rate_limit("jobs", settings.rate_limit_jobs_per_hour,
                                   settings.rate_limit_window_seconds)),
) -> JobOut:
    # --- ownership: asset and project must belong to this user ---
    asset = db.scalar(
        select(AudioAsset).where(AudioAsset.id == body.asset_id, AudioAsset.user_id == user.id)
    )
    if asset is None:
        raise HTTPException(status_code=404, detail="Audio asset not found.")
    project_id = body.project_id or asset.project_id
    if project_id:
        project = db.scalar(
            select(Project).where(Project.id == project_id, Project.user_id == user.id)
        )
        if project is None:
            raise HTTPException(status_code=404, detail="Project not found.")

    # --- duplicate submission prevention ---
    idem = body.idempotency_key or idempotency_key
    if idem:
        existing = db.scalar(
            select(ProcessingJob).where(
                ProcessingJob.user_id == user.id,
                ProcessingJob.idempotency_key == idem,
            )
        )
        if existing:
            return _job_out(existing, db)

    usage.check_job_limits(db, user)

    config = dict(body.config or {})
    config.setdefault("max_speakers", 2)
    config["max_speakers"] = max(2, min(int(config["max_speakers"]), 8))

    job = ProcessingJob(
        project_id=project_id,
        user_id=user.id,
        source_asset_id=asset.id,
        idempotency_key=idem,
        processing_type=ProcessingType(body.processing_type),
        status=JobStatus.PENDING,
        config=config,
    )
    db.add(job)
    usage.record_job_created(db, user)
    try:
        db.commit()
    except IntegrityError:
        # Concurrent duplicate idempotency key — return the winner.
        db.rollback()
        if idem:
            existing = db.scalar(
                select(ProcessingJob).where(
                    ProcessingJob.user_id == user.id,
                    ProcessingJob.idempotency_key == idem,
                )
            )
            if existing:
                return _job_out(existing, db)
        raise HTTPException(status_code=409, detail="Duplicate job submission.")
    db.refresh(job)
    return _job_out(job, db)


@router.get("/jobs", response_model=list[JobOut])
def list_jobs(
    status: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[JobOut]:
    stmt = select(ProcessingJob).where(ProcessingJob.user_id == user.id)
    if status:
        try:
            stmt = stmt.where(ProcessingJob.status == JobStatus(status))
        except ValueError:
            raise HTTPException(status_code=422, detail=f"Unknown status '{status}'.")
    stmt = stmt.order_by(ProcessingJob.created_at.desc()).limit(100)
    return [_job_out(j, db) for j in db.scalars(stmt)]


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(
    job_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobOut:
    return _job_out(_get_owned_job(db, job_id, user), db)


@router.post("/jobs/{job_id}/cancel", response_model=JobOut)
def cancel_job(
    job_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobOut:
    job = _get_owned_job(db, job_id, user)
    if job.status in (JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED):
        raise HTTPException(status_code=409, detail=f"Job already {job.status.value}.")
    job.status = JobStatus.CANCELLED
    job.completed_at = datetime.now(UTC)
    job.lease_expires_at = None
    db.commit()
    db.refresh(job)
    return _job_out(job, db)


@router.post("/jobs/{job_id}/export", response_model=ExportOut)
def export_job(
    job_id: str,
    body: ExportRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    _rl: None = Depends(rate_limit("export", 20, settings.rate_limit_window_seconds)),
) -> ExportOut:
    """Server-side mixdown: ffmpeg amix of all tracks -> WAV or MP3.

    Runs on the API host (ffmpeg required); the control-plane-only rule applies
    to AI inference, not to cheap deterministic encoding. Fails honestly when
    ffmpeg or storage is unavailable.
    """
    job = _get_owned_job(db, job_id, user)
    if job.status != JobStatus.COMPLETED:
        raise HTTPException(status_code=409, detail="Job is not completed.")
    if not job.tracks:
        raise HTTPException(status_code=409, detail="Job produced no tracks.")
    if not export_service.ffmpeg_available():
        raise HTTPException(status_code=503, detail="Export unavailable: ffmpeg missing on server.")
    try:
        url, object_path = export_service.export_mixdown(job, body.format)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except Exception as exc:
        log.exception("export failed for job %s", job_id)
        raise HTTPException(status_code=502, detail=f"Export failed: {exc}") from exc
    return ExportOut(url=url, format=body.format, object_path=object_path)
