import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from app.db.session import Base

# JSONB on Postgres, generic JSON on SQLite (tests).
JSONType = JSON().with_variant(JSONB(), "postgresql")


def _uuid() -> str:
    return str(uuid.uuid4())


class JobStatus(str, enum.Enum):
    UPLOADED = "uploaded"
    QUEUED = "queued"
    CLAIMED = "claimed"          # leased to a worker
    SEPARATING = "separating"
    UPLOADING = "uploading"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class SeparationMode(str, enum.Enum):
    SPEECH = "speech"
    SINGING = "singing"


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)  # Supabase auth uid
    status: Mapped[JobStatus] = mapped_column(
        Enum(JobStatus, native_enum=False, length=20), default=JobStatus.UPLOADED, index=True
    )
    mode: Mapped[SeparationMode] = mapped_column(
        Enum(SeparationMode, native_enum=False, length=20), default=SeparationMode.SPEECH
    )
    config: Mapped[dict] = mapped_column(JSONType, default=dict)  # max_speakers, model, ...

    source_path: Mapped[str] = mapped_column(String(512))           # storage path in uploads bucket
    source_filename: Mapped[str] = mapped_column(String(255))
    source_size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sample_rate: Mapped[int | None] = mapped_column(Integer, nullable=True)

    worker_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    lease_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    progress_stage: Mapped[str | None] = mapped_column(String(50), nullable=True)
    progress_percent: Mapped[int] = mapped_column(Integer, default=0)
    error_code: Mapped[str | None] = mapped_column(String(50), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    tracks: Mapped[list["Track"]] = relationship(
        back_populates="job", cascade="all, delete-orphan", order_by="Track.index"
    )


class Track(Base):
    __tablename__ = "tracks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    job_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("jobs.id", ondelete="CASCADE"), index=True
    )
    index: Mapped[int] = mapped_column(Integer)
    label: Mapped[str] = mapped_column(String(100), default="Speaker 1")
    storage_path: Mapped[str] = mapped_column(String(512))
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sample_rate: Mapped[int | None] = mapped_column(Integer, nullable=True)
    format: Mapped[str] = mapped_column(String(10), default="wav")

    job: Mapped[Job] = relationship(back_populates="tracks")
