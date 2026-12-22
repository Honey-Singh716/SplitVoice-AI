from pydantic import BaseModel


class UsageOut(BaseModel):
    total_jobs: int
    processed_seconds: float
    current_storage_bytes: int
    storage_quota_bytes: int
