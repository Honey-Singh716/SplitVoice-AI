from datetime import datetime

from sqlalchemy import JSON, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON as GenericJSON

from app.db.session import Base
from app.models.user import new_uuid


class ModelRun(Base):
    """Audit record of which model produced a job's output."""

    __tablename__ = "model_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    job_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("processing_jobs.id", ondelete="CASCADE"), index=True, nullable=False
    )
    model_name: Mapped[str] = mapped_column(String(100), nullable=False)
    model_version: Mapped[str | None] = mapped_column(String(50), nullable=True)
    device: Mapped[str] = mapped_column(String(20), default="cpu")
    processing_duration: Mapped[float | None] = mapped_column(Float, nullable=True)  # seconds
    metadata_: Mapped[dict] = mapped_column(
        "metadata", JSON().with_variant(GenericJSON(), "sqlite"), default=dict
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)

    job: Mapped["ProcessingJob"] = relationship(back_populates="model_runs")  # noqa: F821
