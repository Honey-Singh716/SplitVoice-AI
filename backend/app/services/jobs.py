"""Job queries and ownership checks."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.job import Job


def get_job_for_user(db: Session, job_id: str, user_id: str) -> Job | None:
    stmt = select(Job).where(Job.id == job_id, Job.user_id == user_id)
    return db.scalar(stmt)


def list_jobs_for_user(db: Session, user_id: str, limit: int = 50) -> list[Job]:
    stmt = select(Job).where(Job.user_id == user_id).order_by(Job.created_at.desc()).limit(limit)
    return list(db.scalars(stmt))
