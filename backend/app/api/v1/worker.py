"""Worker-facing endpoints (shared/worker-protocol.md).

Transport: HTTP polling (Phase 1). Auth: X-Worker-Token header matching
WORKER_TOKEN env — the worker is NOT a Supabase user and never receives user
credentials or the service-role key; it only gets short-lived signed URLs.
"""
from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.models.audio_asset import AudioAsset
from app.models.model_run import ModelRun
from app.models.processing_job import JobStatus, ProcessingJob
from app.models.speaker_track import SpeakerTrack
from app.schemas.job import WorkerError, WorkerHello, WorkerProgress, WorkerResult
from app.services import storage, usage

log = logging.getLogger(__name__)
router = APIRouter()
settings = get_settings()


def require_worker(x_worker_token: str | None = Header(default=None)) -> None:
    expected = settings.worker_token
    if expected and x_worker_token != expected:
        raise HTTPException(status_code=401, detail="Invalid worker token.")
    if not expected:
        log.warning("WORKER_TOKEN unset — worker endpoints unauthenticated (dev only)")


@router.post("/worker/hello")
def worker_hello(body: WorkerHello, _: None = Depends(require_worker)) -> dict:
    return {
        "ok": True,
        "worker_id": body.worker_id,
        "poll_interval_s": settings.worker_poll_interval_seconds,
    }


def _lease(job: ProcessingJob) -> None:
    job.status = JobStatus.RUNNING
    job.attempts += 1
    job.started_at = job.started_at or datetime.now(UTC)
    job.lease_expires_at = datetime.now(UTC) + timedelta(seconds=settings.job_lease_seconds)
    job.progress = max(job.progress, 0.05)


@router.get("/worker/jobs/next")
def next_job(
    worker_id: str = Query(...),
    db: Session = Depends(get_db),
    _: None = Depends(require_worker),
) -> dict:
    now = datetime.now(UTC)

    # Reclaim expired leases -> back to PENDING (retryable).
    stale = db.scalars(
        select(ProcessingJob).where(
            ProcessingJob.status == JobStatus.RUNNING,
            ProcessingJob.lease_expires_at.is_not(None),
            ProcessingJob.lease_expires_at < now,
        )
    ).all()
    for j in stale:
        if j.attempts < j.max_attempts:
            j.status = JobStatus.PENDING
            j.worker_id = None
            j.lease_expires_at = None
            j.error_code = "LEASE_EXPIRED"
        else:
            j.status = JobStatus.FAILED
            j.error_code = "LEASE_EXPIRED"
            j.error_message = "Worker lease expired after max attempts."
            j.completed_at = now
    db.flush()

    job = db.scalar(
        select(ProcessingJob)
        .where(ProcessingJob.status == JobStatus.PENDING)
        .order_by(ProcessingJob.created_at)
        .limit(1)
    )
    if job is None:
        db.commit()
        return {"job": None}

    _lease(job)
    job.worker_id = worker_id
    db.commit()

    asset = db.get(AudioAsset, job.source_asset_id)
    upload_bucket = settings.storage_bucket_uploads
    result_bucket = settings.storage_bucket_results

    # Engine modes: speech -> speaker separation; music/singing -> stem separation.
    # Stem jobs need one upload slot per stem (Demucs: vocals/drums/bass/other),
    # not per max_speakers.
    is_music = job.processing_type.value in ("singing_separation", "music_separation")
    expected_tracks = 4 if is_music else int(job.config.get("max_speakers", 2))
    result_uploads = [
        {
            "track_index": i,
            "storage_path": storage.track_object_path(job.user_id, job.id, i),
            "upload_url": storage.signed_upload_url(
                result_bucket, storage.track_object_path(job.user_id, job.id, i), expires_in=7200
            ),
        }
        for i in range(expected_tracks)
    ]
    return {
        "job": {
            "job_id": job.id,
            "mode": "music" if job.processing_type.value == "music_separation"
                    else "singing" if is_music else "speech",
            "processing_type": job.processing_type.value,
            "config": job.config,
            "source": {
                "asset_id": asset.id if asset else None,
                "filename": asset.filename if asset else "source",
                "download_url": storage.signed_download_url(
                    upload_bucket, asset.storage_path, expires_in=7200
                ) if asset else None,
                "size_bytes": asset.file_size if asset else 0,
                "duration": asset.duration if asset else None,
                "sample_rate": asset.sample_rate if asset else None,
                "channels": asset.channels if asset else None,
            },
            "result_uploads": result_uploads,
            "result_bucket_hint": result_bucket,
        }
    }


def _claimed_job(db: Session, job_id: str, worker_id: str) -> ProcessingJob:
    job = db.get(ProcessingJob, job_id)
    if (
        job is None
        or job.worker_id != worker_id
        or job.status not in (JobStatus.RUNNING, JobStatus.PENDING)
    ):
        raise HTTPException(status_code=409, detail="Job not claimed by this worker.")
    return job


@router.post("/worker/jobs/{job_id}/progress")
def job_progress(
    job_id: str,
    body: WorkerProgress,
    worker_id: str = Query(...),
    db: Session = Depends(get_db),
    _: None = Depends(require_worker),
) -> dict:
    job = _claimed_job(db, job_id, worker_id)
    job.progress = body.percent
    db.commit()
    return {"ok": True}


@router.post("/worker/jobs/{job_id}/complete")
def job_complete(
    job_id: str,
    body: WorkerResult,
    worker_id: str = Query(...),
    db: Session = Depends(get_db),
    _: None = Depends(require_worker),
) -> dict:
    job = _claimed_job(db, job_id, worker_id)
    if job.status == JobStatus.COMPLETED:
        return {"ok": True, "duplicate": True}   # idempotent
    if not body.tracks:
        raise HTTPException(status_code=422, detail="Result contains no tracks.")

    for t in list(job.tracks):
        db.delete(t)
    db.flush()
    for i, tr in enumerate(body.tracks):
        db.add(SpeakerTrack(
            job_id=job.id,
            speaker_label=tr.speaker_label or f"Speaker {i + 1}",
            track_name=tr.track_name,
            asset_path=tr.asset_path,
            duration=tr.duration,
            sample_rate=tr.sample_rate,
            channels=tr.channels,
        ))
    db.add(ModelRun(
        job_id=job.id,
        model_name=body.model_name,
        model_version=body.model_version,
        device=body.device,
        processing_duration=body.processing_duration,
        metadata_=body.metadata,
    ))

    now = datetime.now(UTC)
    job.status = JobStatus.COMPLETED
    job.progress = 1.0
    job.completed_at = now
    job.lease_expires_at = None
    job.error_code = None
    job.error_message = None
    if body.processing_duration:
        usage.record_job_completed(db, job.user_id, body.processing_duration)
    db.commit()
    return {"ok": True}


@router.post("/worker/jobs/{job_id}/error")
def job_error(
    job_id: str,
    body: WorkerError,
    worker_id: str = Query(...),
    db: Session = Depends(get_db),
    _: None = Depends(require_worker),
) -> dict:
    job = _claimed_job(db, job_id, worker_id)
    if job.status == JobStatus.COMPLETED:
        return {"ok": True, "duplicate": True}
    now = datetime.now(UTC)
    if body.retryable and job.attempts < job.max_attempts:
        job.status = JobStatus.PENDING
        job.worker_id = None
        job.lease_expires_at = None
        job.progress = 0.0
    else:
        job.status = JobStatus.FAILED
        job.error_code = body.code[:50]
        job.error_message = body.message[:2000]
        job.completed_at = now
        job.lease_expires_at = None
    db.commit()
    return {"ok": True}
