"""Worker-facing endpoints (shared/worker-protocol.md).

Phase 1 transport = HTTP polling. The worker authenticates with a per-worker
token (WORKER_TOKEN env) — NOT a Supabase user JWT, since the worker is not a
user. In dev, WORKER_TOKEN may be empty (auth disabled, warn loudly).
"""
from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.models.job import Job, JobStatus, Track
from app.services import storage

router = APIRouter()
settings = get_settings()


def require_worker(x_worker_token: str | None = Header(default=None)) -> None:
    expected = os.environ.get("WORKER_TOKEN", "")
    if expected and x_worker_token != expected:
        raise HTTPException(status_code=401, detail="Invalid worker token.")
    if not expected:
        # Dev-only: allow but make it visible.
        import logging
        logging.getLogger(__name__).warning("WORKER_TOKEN unset — worker auth disabled (dev only).")


class HelloIn(BaseModel):
    worker_id: str
    version: str
    platform: str
    capabilities: dict


class ProgressIn(BaseModel):
    stage: str
    percent: int
    message: str | None = None


class ResultTrack(BaseModel):
    index: int
    storage_path: str
    label: str | None = None
    duration_ms: int | None = None
    sample_rate: int | None = None


class ResultIn(BaseModel):
    tracks: list[ResultTrack]
    warnings: list[str] = []


class ErrorIn(BaseModel):
    code: str
    message: str
    retryable: bool = False


def _lease(job: Job) -> None:
    job.status = JobStatus.CLAIMED
    job.lease_expires_at = datetime.now(UTC) + timedelta(
        seconds=settings.worker_job_lease_seconds
    )


@router.post("/worker/hello")
def worker_hello(body: HelloIn, _: None = Depends(require_worker)) -> dict:
    """
    TODO(phase-1): persist worker registration (workers table or Redis).
    For now, ack + echo capabilities so the worker can verify connectivity.
    """
    return {"ok": True, "worker_id": body.worker_id, "poll_interval_s": settings.worker_poll_interval_seconds}


@router.get("/worker/jobs/next")
def next_job(worker_id: str, db: Session = Depends(get_db), _: None = Depends(require_worker)) -> dict:
    """Poll for the next QUEUED job. Claims it atomically-ish via lease."""
    job = db.scalar(
        select(Job)
        .where(Job.status == JobStatus.QUEUED)
        .order_by(Job.created_at)
        .limit(1)
    )
    if not job:
        return {"job": None}
    # Reclaim expired leases: if CLAIMED but lease expired, treat as QUEUED.
    expired = db.scalars(
        select(Job).where(
            Job.status == JobStatus.CLAIMED,
            Job.lease_expires_at < datetime.now(UTC),
        )
    ).all()
    for j in expired:
        j.status = JobStatus.QUEUED
        j.worker_id = None
        j.lease_expires_at = None
    db.flush()

    _lease(job)
    job.worker_id = worker_id
    job.progress_stage = "downloading"
    job.progress_percent = 0
    db.commit()

    # Build the JOB_OFFER payload per shared/worker-protocol.md
    max_index = int(job.config.get("max_speakers", 2))
    result_uploads = [
        {
            "track_index": i,
            "upload_url": storage.new_signed_put_url(
                settings.storage_bucket_results, storage.track_object_path(job.user_id, job.id, i)
            ),
            "storage_path": storage.track_object_path(job.user_id, job.id, i),
        }
        for i in range(max_index)
    ]
    return {
        "job": {
            "job_id": job.id,
            "mode": job.mode.value,
            "config": job.config,
            "source": {
                "download_url": storage.signed_download_url(
                    settings.storage_bucket_uploads, job.source_path, expires_in=7200
                ),
                "filename": job.source_filename,
                "size_bytes": job.source_size_bytes,
                "duration_ms": job.duration_ms,
            },
            "result_uploads": result_uploads,
        }
    }


def _claimed_job(db: Session, job_id: str, worker_id: str) -> Job:
    job = db.get(Job, job_id)
    if not job or job.worker_id != worker_id or job.status != JobStatus.CLAIMED:
        raise HTTPException(status_code=409, detail="Job not claimed by this worker.")
    return job


@router.post("/worker/jobs/{job_id}/progress")
def job_progress(
    job_id: str,
    body: ProgressIn,
    worker_id: str,
    db: Session = Depends(get_db),
    _: None = Depends(require_worker),
) -> dict:
    job = _claimed_job(db, job_id, worker_id)
    job.progress_stage = body.stage
    job.progress_percent = body.percent
    if job.status == JobStatus.CLAIMED:
        job.status = JobStatus.SEPARATING if body.stage == "separating" else JobStatus.UPLOADING
    db.commit()
    return {"ok": True}


@router.post("/worker/jobs/{job_id}/complete")
def job_complete(
    job_id: str,
    body: ResultIn,
    worker_id: str,
    db: Session = Depends(get_db),
    _: None = Depends(require_worker),
) -> dict:
    job = _claimed_job(db, job_id, worker_id)
    # Idempotent: if already completed, ack without duplicating tracks.
    if job.status == JobStatus.COMPLETED:
        return {"ok": True, "duplicate": True}
    # Replace any stale tracks for this job.
    for t in list(job.tracks):
        db.delete(t)
    db.flush()
    for tr in body.tracks:
        db.add(
            Track(
                job_id=job.id,
                index=tr.index,
                label=tr.label or f"Speaker {tr.index + 1}",
                storage_path=tr.storage_path,
                duration_ms=tr.duration_ms,
                sample_rate=tr.sample_rate,
            )
        )
    job.status = JobStatus.COMPLETED
    job.progress_stage = "done"
    job.progress_percent = 100
    job.completed_at = datetime.now(UTC)
    job.lease_expires_at = None
    db.commit()
    return {"ok": True}


@router.post("/worker/jobs/{job_id}/error")
def job_error(
    job_id: str,
    body: ErrorIn,
    worker_id: str,
    db: Session = Depends(get_db),
    _: None = Depends(require_worker),
) -> dict:
    job = _claimed_job(db, job_id, worker_id)
    if job.status == JobStatus.COMPLETED:
        return {"ok": True, "duplicate": True}
    if body.retryable:
        job.status = JobStatus.QUEUED
        job.worker_id = None
        job.lease_expires_at = None
        job.progress_percent = 0
    else:
        job.status = JobStatus.FAILED
        job.error_code = body.code
        job.error_message = body.message
        job.completed_at = datetime.now(UTC)
    db.commit()
    return {"ok": True}
