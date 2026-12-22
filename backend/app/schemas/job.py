from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

JobStatus = Literal["pending", "running", "completed", "failed", "cancelled"]
ProcessingType = Literal["speech_separation", "singing_separation", "music_separation"]


class JobCreate(BaseModel):
    asset_id: str
    project_id: str | None = None
    processing_type: ProcessingType = "speech_separation"
    config: dict = Field(default_factory=dict)   # max_speakers, model, ...
    idempotency_key: str | None = Field(default=None, max_length=128)


class TrackOut(BaseModel):
    id: str
    speaker_label: str
    track_name: str | None
    duration: float | None
    sample_rate: int | None
    channels: int | None
    download_url: str | None = None


class TrackUpdate(BaseModel):
    track_name: str | None = Field(default=None, max_length=200)


class ExportRequest(BaseModel):
    format: Literal["wav", "mp3"] = "wav"


class ExportOut(BaseModel):
    url: str
    format: str
    object_path: str
    expires_in: int = 3600


class ModelRunOut(BaseModel):
    model_name: str
    model_version: str | None
    device: str
    processing_duration: float | None


class JobOut(BaseModel):
    id: str
    project_id: str | None
    status: JobStatus
    progress: float
    processing_type: ProcessingType
    error_code: str | None
    error_message: str | None
    attempts: int
    tracks: list[TrackOut] = []
    model_runs: list[ModelRunOut] = []
    source_asset_id: str | None = None
    source_download_url: str | None = None
    created_at: datetime
    started_at: datetime | None
    completed_at: datetime | None

    model_config = {"from_attributes": True}


# --- Worker-facing payloads (shared/worker-protocol.md) ---

class WorkerHello(BaseModel):
    worker_id: str
    version: str
    platform: str
    capabilities: dict = Field(default_factory=dict)


class WorkerProgress(BaseModel):
    stage: str
    percent: float = Field(ge=0.0, le=1.0)
    message: str | None = None


class WorkerResultTrack(BaseModel):
    index: int
    speaker_label: str | None = None
    track_name: str | None = None
    asset_path: str
    duration: float | None = None
    sample_rate: int | None = None
    channels: int | None = None


class WorkerResult(BaseModel):
    tracks: list[WorkerResultTrack]
    model_name: str = "unknown"
    model_version: str | None = None
    device: str = "cpu"
    processing_duration: float | None = None
    metadata: dict = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)


class WorkerError(BaseModel):
    code: str
    message: str
    retryable: bool = False
