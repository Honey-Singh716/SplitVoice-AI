from datetime import datetime

from pydantic import BaseModel, Field


class UploadInitRequest(BaseModel):
    project_id: str | None = None
    filename: str = Field(min_length=1, max_length=255)
    mime_type: str | None = Field(default=None, max_length=100)
    file_size: int = Field(gt=0)


class UploadInitResponse(BaseModel):
    asset_id: str
    upload_url: str
    storage_path: str
    expires_at: str | None = None


class AssetOut(BaseModel):
    id: str
    project_id: str | None
    filename: str
    mime_type: str | None
    file_size: int
    duration: float | None
    sample_rate: int | None
    channels: int | None
    kind: str
    created_at: datetime
    expires_at: datetime | None
    download_url: str | None = None

    model_config = {"from_attributes": True}
