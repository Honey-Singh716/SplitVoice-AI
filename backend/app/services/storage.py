"""Supabase Storage helpers — private buckets, signed URLs only.

Layout (see docs/architecture.md ADR-005, updated for projects/assets):

    uploads/{user_id}/{asset_id}/source.{ext}
    results/{user_id}/{job_id}/track_{n}.wav
    results/{user_id}/{job_id}/mixdown.wav

Objects are private. Browsers upload/download via short-lived signed URLs;
the worker uses signed GET (source) and signed PUT (tracks).
"""
from __future__ import annotations

import logging
import re
import uuid

from supabase import Client, create_client

from app.core.config import get_settings

log = logging.getLogger(__name__)

_client: Client | None = None


class StorageNotConfigured(RuntimeError):
    pass


def get_storage_client() -> Client:
    global _client
    if _client is None:
        settings = get_settings()
        if not settings.supabase_url or not settings.supabase_service_role_key:
            raise StorageNotConfigured(
                "Supabase storage is not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)."
            )
        _client = create_client(settings.supabase_url, settings.supabase_service_role_key)
    return _client


def reset_client() -> None:
    """Tests: drop the cached client so env changes take effect."""
    global _client
    _client = None


_SAFE_NAME = re.compile(r"[^A-Za-z0-9._-]+")


def safe_filename(name: str) -> str:
    """Sanitize a user-supplied filename: strip path components, keep it short."""
    base = name.replace("\\", "/").rsplit("/", 1)[-1]
    base = _SAFE_NAME.sub("_", base).strip("._ ") or "audio"
    return base[:200]


def file_extension(filename: str) -> str:
    return "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""


def asset_object_path(user_id: str, asset_id: str, filename: str) -> str:
    ext = file_extension(filename) or ".bin"
    return f"{user_id}/assets/{asset_id}/source{ext}"


def track_object_path(user_id: str, job_id: str, index: int) -> str:
    return f"{user_id}/jobs/{job_id}/track_{index}.wav"


def signed_upload_url(bucket: str, path: str, expires_in: int = 3600) -> str:
    # storage3 v2: create_signed_upload_url does not accept expires_in;
    # signed upload URLs use the provider's fixed TTL.
    res = get_storage_client().storage.from_(bucket).create_signed_upload_url(path)
    data = res if isinstance(res, dict) else {}
    url = data.get("signed_url") or data.get("signedURL") or data.get("url") or ""
    if not url:
        raise RuntimeError("Storage provider did not return a signed upload URL.")
    return url


def signed_download_url(bucket: str, path: str, expires_in: int = 3600) -> str:
    res = get_storage_client().storage.from_(bucket).create_signed_url(path, expires_in)
    data = res if isinstance(res, dict) else {}
    url = data.get("signedURL") or data.get("signed_url") or ""
    if not url:
        raise RuntimeError("Storage provider did not return a signed download URL.")
    return url


def object_exists(bucket: str, prefix: str) -> bool:
    """Check whether any object exists under `prefix` (folder listing)."""
    items = get_storage_client().storage.from_(bucket).list(prefix.rstrip("/"))
    return bool(items)


def delete_object(bucket: str, path: str) -> None:
    try:
        get_storage_client().storage.from_(bucket).remove([path])
    except Exception as exc:  # noqa: BLE001 — best-effort cleanup must not fail requests
        log.warning("storage delete failed for %s/%s: %s", bucket, path, exc)


def delete_prefix(bucket: str, prefix: str) -> None:
    """Best-effort recursive delete of all objects under a prefix."""
    try:
        client = get_storage_client().storage.from_(bucket)
        items = client.list(prefix.rstrip("/"))
        paths = [f"{prefix.rstrip('/')}/{i['name']}" for i in items if isinstance(i, dict) and i.get("name")]
        if paths:
            client.remove(paths)
    except Exception as exc:  # noqa: BLE001
        log.warning("storage prefix delete failed for %s/%s: %s", bucket, prefix, exc)


def new_id() -> str:
    return str(uuid.uuid4())
