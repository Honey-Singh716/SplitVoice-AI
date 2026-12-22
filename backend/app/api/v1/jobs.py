"""Job endpoints: list, detail, cancel, delete, tracks."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user_id
from app.db.session import get_db
from app.models.job import Job, JobStatus
from app.schemas.job import JobError, JobOut, JobProgress, TrackSummary
from app.services import jobs as job_service
from app.services import storage

router = APIRouter()
settings = get_settings()


def _signed_url(path: str) -> str | None:
    try:
        return storage.signed_download_url(settings.storage_bucket_results, path, expires_in=1800)
    except Exception:  # noqa: BLE001 — unsigned URL is better than failing the whole job fetch
        return None


def _track_summary(track, job: Job) -> TrackSummary:
    return TrackSummary(
        id=track.id,
        index=track.index,
        label=track.label,
        duration_ms=track.duration_ms,
        sample_rate=track.sample_rate,
        format=track.format,
        playback_url=_signed_url(track.storage_path),
        download_url=_signed_url(track.storage_path),
    )


def _job_out(job: Job, include_tracks: bool = True) -> JobOut:
    tracks = [_track_summary(t, job) for t in job.tracks] if include_tracks else []
    error = JobError(code=job.error_code, message=job.error_message or "") if job.error_code else None
    return JobOut(
        id=job.id,
        status=job.status.value,
        mode=job.mode.value,
        progress=JobProgress(stage=job.progress_stage, percent=job.progress_percent or 0),
        tracks=tracks,
        error=error,
        created_at=job.created_at,
        completed_at=job.completed_at,
    )


@router.get("/jobs", response_model=list[JobOut])
def list_jobs(
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> list[JobOut]:
    return [_job_out(j, include_tracks=False) for j in job_service.list_jobs_for_user(db, user_id)]


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(
    job_id: str,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> JobOut:
    job = job_service.get_job_for_user(db, job_id, user_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return _job_out(job)


@router.post("/jobs/{job_id}/cancel", response_model=JobOut)
def cancel_job(
    job_id: str,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> JobOut:
    job = job_service.get_job_for_user(db, job_id, user_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.status in (JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED):
        raise HTTPException(status_code=409, detail=f"Job already {job.status.value}.")
    job.status = JobStatus.CANCELLED
    db.commit()
    return _job_out(job, include_tracks=False)


@router.get("/jobs/{job_id}/tracks", response_model=list[TrackSummary])
def list_tracks(
    job_id: str,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> list[TrackSummary]:
    job = job_service.get_job_for_user(db, job_id, user_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return [_track_summary(t, job) for t in job.tracks]


@router.delete("/jobs/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(
    job_id: str,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> None:
    job = job_service.get_job_for_user(db, job_id, user_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    # Best-effort storage cleanup, then cascade delete tracks+job row.
    for t in job.tracks:
        storage.delete_object(settings.storage_bucket_results, t.storage_path)
    storage.delete_object(settings.storage_bucket_uploads, job.source_path)
    db.delete(job)
    db.commit()
