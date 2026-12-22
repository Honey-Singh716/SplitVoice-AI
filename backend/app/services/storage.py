"""Supabase Storage helpers: signed upload/download URLs.

Buckets are private. Uploads go browser->Supabase via a signed upload URL;
the worker downloads the source via a signed GET URL, and uploads result
tracks via signed PUT URLs. Results are served to the owner via signed GET.
"""
from __future__ import annotations

import uuid

from supabase import Client, create_client

from app.core.config import get_settings

_client: Client | None = None


def get_storage_client() -> Client:
    global _client
    if _client is None:
        settings = get_settings()
        if not settings.supabase_url or not settings.supabase_service_role_key:
            raise RuntimeError("Supabase storage is not configured (missing env vars).")
        _client = create_client(settings.supabase_url, settings.supabase_service_role_key)
    return _client


def source_object_path(user_id: str, job_id: str, filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    return f"{user_id}/{job_id}/source.{ext}"


def track_object_path(user_id: str, job_id: str, index: int) -> str:
    return f"results/{user_id}/{job_id}/track_{index}.wav"


def signed_upload_url(bucket: str, path: str, expires_in: int = 3600) -> str:
    client = get_storage_client()
    res = client.storage.from_(bucket).create_signed_upload_url(path, expires_in=expires_in)
    data = res if isinstance(res, dict) else {}
    # supabase-py returns {"signed_url": ...} or {"signedURL": ...}
    return data.get("signed_url") or data.get("signedURL") or data.get("url") or ""


def signed_download_url(bucket: str, path: str, expires_in: int = 3600) -> str:
    client = get_storage_client()
    res = client.storage.from_(bucket).create_signed_url(path, expires_in)
    data = res if isinstance(res, dict) else {}
    return data.get("signedURL") or data.get("signed_url") or ""


def new_signed_put_url(bucket: str, path: str, expires_in: int = 3600) -> str:
    """Signed URL allowing the worker to PUT an object (create_signed_upload_url
    works for PUT-style uploads in supabase storage-js; supabase-py exposes the
    same endpoint)."""
    return signed_upload_url(bucket, path, expires_in)


def delete_object(bucket: str, path: str) -> None:
    import logging
    try:
        get_storage_client().storage.from_(bucket).remove([path])
    except Exception as exc:  # noqa: BLE001 — best-effort cleanup must not fail the request
        logging.getLogger(__name__).warning("storage delete failed for %s/%s: %s", bucket, path, exc)


def new_job_id() -> str:
    return str(uuid.uuid4())
