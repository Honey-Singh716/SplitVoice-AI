"""Track management: rename and delete individual separated tracks."""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.processing_job import ProcessingJob
from app.models.speaker_track import SpeakerTrack
from app.models.user import User
from app.schemas.job import TrackOut, TrackUpdate
from app.services import storage

log = logging.getLogger(__name__)
router = APIRouter()
settings = get_settings()


def _get_owned_track(db: Session, track_id: str, user: User) -> SpeakerTrack:
    track = db.scalar(
        select(SpeakerTrack)
        .join(ProcessingJob, SpeakerTrack.job_id == ProcessingJob.id)
        .where(SpeakerTrack.id == track_id, ProcessingJob.user_id == user.id)
    )
    if track is None:
        raise HTTPException(status_code=404, detail="Track not found.")
    return track


def _out(track: SpeakerTrack) -> TrackOut:
    url = None
    try:
        url = storage.signed_download_url(
            settings.storage_bucket_results, track.asset_path, expires_in=3600
        )
    except Exception as exc:  # noqa: BLE001
        log.warning("track signed url failed: %s", exc)
    return TrackOut(
        id=track.id, speaker_label=track.speaker_label, track_name=track.track_name,
        duration=track.duration, sample_rate=track.sample_rate,
        channels=track.channels, download_url=url,
    )


@router.patch("/tracks/{track_id}", response_model=TrackOut)
def rename_track(
    track_id: str,
    body: TrackUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TrackOut:
    track = _get_owned_track(db, track_id, user)
    if body.track_name is not None:
        track.track_name = body.track_name.strip()[:200] or None
    db.commit()
    db.refresh(track)
    return _out(track)


@router.delete("/tracks/{track_id}", status_code=204)
def delete_track(
    track_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    track = _get_owned_track(db, track_id, user)
    job = db.get(ProcessingJob, track.job_id)
    storage.delete_object(settings.storage_bucket_results, track.asset_path)
    db.delete(track)
    db.commit()
    if job is not None:
        job.progress = min(job.progress, 0.99)  # reflect changed output set
