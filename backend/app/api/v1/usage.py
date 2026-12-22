from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.models.user_usage import UserUsage
from app.schemas.usage import UsageOut
from app.services import usage as usage_service

router = APIRouter()
settings = get_settings()


@router.get("/me/usage", response_model=UsageOut)
def my_usage(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UsageOut:
    u = db.scalar(select(UserUsage).where(UserUsage.user_id == user.id))
    if u is None:
        u = usage_service.get_or_create_usage(db, user)
        db.commit()
    return UsageOut(
        total_jobs=u.total_jobs,
        processed_seconds=u.processed_seconds,
        current_storage_bytes=u.current_storage_bytes or 0,
        storage_quota_bytes=settings.storage_quota_bytes_per_user,
    )
