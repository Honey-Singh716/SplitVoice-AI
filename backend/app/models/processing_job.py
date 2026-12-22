import enum
from datetime import datetime

from sqlalchemy import (
    JSON,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON as GenericJSON

from app.db.session import Base
from app.models.user import new_uuid


class JobStatus(str, enum.Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class ProcessingType(str, enum.Enum):
    SPEECH_SEPARATION = "speech_separation"
    SINGING_SEPARATION = "singing_separation"   # legacy alias for music stems
    MUSIC_SEPARATION = "music_separation"


class ProcessingJob(Base):
    __tablename__ = "processing_jobs"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key", name="uq_jobs_user_idem"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    project_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("projects.id", ondelete="SET NULL"), index=True, nullable=True
    )
    user_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    source_asset_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("audio_assets.id", ondelete="CASCADE"), nullable=False
    )
    idempotency_key: Mapped[str | None] = mapped_column(String(128), nullable=True)
    processing_type: Mapped[ProcessingType] = mapped_column(
        Enum(ProcessingType, native_enum=False, length=30), nullable=False
    )
    status: Mapped[JobStatus] = mapped_column(
        Enum(JobStatus, native_enum=False, length=20), default=JobStatus.PENDING, index=True
    )
    progress: Mapped[float] = mapped_column(Float, default=0.0)   # 0..1
    config: Mapped[dict] = mapped_column(JSON().with_variant(GenericJSON(), "sqlite"), default=dict)
    worker_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    lease_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    max_attempts: Mapped[int] = mapped_column(Integer, default=2)
    error_code: Mapped[str | None] = mapped_column(String(50), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow
    )

    project: Mapped["Project"] = relationship(back_populates="jobs")  # noqa: F821
    source_asset: Mapped["AudioAsset"] = relationship()  # noqa: F821
    tracks: Mapped[list["SpeakerTrack"]] = relationship(  # noqa: F821
        back_populates="job", cascade="all, delete-orphan", order_by="SpeakerTrack.created_at"
    )
    model_runs: Mapped[list["ModelRun"]] = relationship(  # noqa: F821
        back_populates="job", cascade="all, delete-orphan"
    )
