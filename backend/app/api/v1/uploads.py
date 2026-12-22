"""Upload endpoint: validate file, mint signed upload URL, create Job row.

Browser flow: POST /uploads -> backend validates + creates job -> returns
signed upload URL -> browser PUTs file directly to Supabase Storage ->
browser POSTs /uploads/{job_id}/confirm -> job moves to QUEUED.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user_id
from app.db.session import get_db
from app.models.job import Job, JobStatus, SeparationMode
from app.services import storage

router = APIRouter()
settings = get_settings()


@router.post("/uploads", status_code=201)
def create_upload(
    file: UploadFile = File(...),
    mode: str = Form("speech"),
    max_speakers: int = Form(2),
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> dict:
    filename = file.filename or "audio"
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in settings.allowed_extensions_set:
        raise HTTPException(status_code=422, detail=f"Unsupported file type '{ext}'.")
    if max_speakers < 2 or max_speakers > 8:
        raise HTTPException(status_code=422, detail="max_speakers must be 2-8.")
    try:
        sep_mode = SeparationMode(mode)
    except ValueError:
        raise HTTPException(status_code=422, detail="mode must be 'speech' or 'singing'.")

    job_id = storage.new_job_id()
    path = storage.source_object_path(user_id, job_id, filename)

    job = Job(
        id=job_id,
        user_id=user_id,
        status=JobStatus.UPLOADED,
        mode=sep_mode,
        config={"max_speakers": max_speakers, "model": "auto"},
        source_path=path,
        source_filename=filename,
        source_size_bytes=file.size or 0,
    )
    db.add(job)
    db.commit()

    upload_url = storage.signed_upload_url(settings.storage_bucket_uploads, path)
    return {
        "job_id": job_id,
        "upload": {"url": upload_url, "path": path, "method": "PUT"},
    }


@router.post("/uploads/{job_id}/confirm")
def confirm_upload(
    job_id: str,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> dict:
    """Called by the client after the file PUT to storage completes."""
    job = db.get(Job, job_id)
    if not job or job.user_id != user_id:
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.status != JobStatus.UPLOADED:
        raise HTTPException(status_code=409, detail=f"Job already {job.status.value}.")
    # Verify the object exists in storage.
    client = storage.get_storage_client()
    try:
        head = client.storage.from_(settings.storage_bucket_uploads).list(f"{user_id}/{job_id}")
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Upload not found in storage.") from exc
    if not head:
        raise HTTPException(status_code=400, detail="Upload not found in storage.")
    job.status = JobStatus.QUEUED
    db.commit()
    return {"job_id": job_id, "status": job.status.value}
