from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class JobProgress(BaseModel):
    stage: str | None = None
    percent: int = Field(ge=0, le=100, default=0)


class JobError(BaseModel):
    code: str
    message: str


class TrackSummary(BaseModel):
    id: str
    index: int
    label: str
    duration_ms: int | None = None
    sample_rate: int | None = None
    format: str = "wav"
    playback_url: str | None = None
    download_url: str | None = None


class JobOut(BaseModel):
    id: str
    status: str
    mode: Literal["speech", "singing"]
    progress: JobProgress
    tracks: list[TrackSummary] = []
    error: JobError | None = None
    created_at: datetime
    completed_at: datetime | None = None

    model_config = {"from_attributes": True}
