"""Per-user usage counters + quota enforcement."""
from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.audio_asset import AudioAsset
from app.models.processing_job import JobStatus, ProcessingJob
from app.models.user import User
from app.models.user_usage import UserUsage


def get_or_create_usage(db: Session, user: User) -> UserUsage:
    usage = db.scalar(select(UserUsage).where(UserUsage.user_id == user.id))
    if usage is None:
        usage = UserUsage(user_id=user.id)
        db.add(usage)
        db.flush()
    return usage


def recompute_storage_bytes(db: Session, user_id: str) -> int:
    """Authoritative storage usage = sum of non-expired asset sizes."""
    total = db.scalar(
        select(func.coalesce(func.sum(AudioAsset.file_size), 0)).where(
            AudioAsset.user_id == user_id,
            AudioAsset.expires_at.is_(None)
            | (AudioAsset.expires_at > func.now()),
        )
    )
    usage = get_or_create_usage(db, db.get(User, user_id))
    usage.current_storage_bytes = int(total or 0)
    return usage.current_storage_bytes


def check_storage_quota(db: Session, user: User, additional_bytes: int) -> None:
    """Raise ValueError if adding `additional_bytes` would exceed quota."""
    settings = get_settings()
    usage = get_or_create_usage(db, user)
    current = usage.current_storage_bytes or recompute_storage_bytes(db, user.id)
    if current + additional_bytes > settings.storage_quota_bytes_per_user:
        raise QuotaExceeded(
            f"Storage quota exceeded ({current + additional_bytes} > "
            f"{settings.storage_quota_bytes_per_user} bytes)."
        )


def count_active_jobs(db: Session, user_id: str) -> int:
    return db.scalar(
        select(func.count(ProcessingJob.id)).where(
            ProcessingJob.user_id == user_id,
            ProcessingJob.status.in_([JobStatus.PENDING, JobStatus.RUNNING]),
        )
    ) or 0


def check_job_limits(db: Session, user: User) -> None:
    settings = get_settings()
    active = count_active_jobs(db, user.id)
    if active >= settings.max_active_jobs_per_user:
        raise JobLimitExceeded(
            f"Too many active jobs ({active}/{settings.max_active_jobs_per_user}). "
            "Wait for running jobs to finish or cancel them."
        )


def record_job_created(db: Session, user: User) -> None:
    usage = get_or_create_usage(db, user)
    usage.total_jobs += 1


def record_job_completed(db: Session, user_id: str, duration_seconds: float) -> None:
    user = db.get(User, user_id)
    if user is None:
        return
    usage = get_or_create_usage(db, user)
    usage.processed_seconds += duration_seconds


class QuotaExceeded(Exception):
    pass


class JobLimitExceeded(Exception):
    pass
