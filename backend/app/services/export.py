"""Server-side mixdown export: combine a completed job's tracks into one file.

Downloads the real track objects from private storage, mixes them with ffmpeg
(`amix` + `alimiter` to prevent clipping), uploads the result back to private
storage, and returns a signed download URL. No simulated audio — if ffmpeg or
storage is unavailable the request fails honestly.
"""
from __future__ import annotations

import logging
import shutil
import subprocess
import tempfile
import urllib.request
from pathlib import Path

from app.core.config import get_settings
from app.models.processing_job import ProcessingJob
from app.services import storage

log = logging.getLogger(__name__)
settings = get_settings()

FFMPEG_TIMEOUT = 600  # 10 min ceiling for mixdown


def ffmpeg_available() -> bool:
    return shutil.which("ffmpeg") is not None


def _download(url: str, dest: Path) -> None:
    with urllib.request.urlopen(url, timeout=120) as r, open(dest, "wb") as f:
        shutil.copyfileobj(r, f)


def _mixdown(inputs: list[Path], output: Path, fmt: str) -> None:
    n = len(inputs)
    fc = (
        "".join(f"[{i}:a]" for i in range(n))
        + f"amix=inputs={n}:duration=longest:dropout_transition=0,"
        + "alimiter=limit=0.95[a]"
    )
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        *[arg for p in inputs for arg in ("-i", str(p))],
        "-filter_complex", fc,
        "-map", "[a]",
    ]
    if fmt == "mp3":
        cmd += ["-c:a", "libmp3lame", "-q:a", "4"]
    else:
        cmd += ["-c:a", "pcm_s16le"]
    cmd.append(str(output))
    subprocess.run(cmd, check=True, capture_output=True, timeout=FFMPEG_TIMEOUT)


def export_mixdown(job: ProcessingJob, fmt: str = "wav") -> tuple[str, str]:
    """Returns (signed_download_url, object_path). Raises on failure."""
    if not ffmpeg_available():
        raise RuntimeError("ffmpeg is not available on the server.")
    tracks = sorted(job.tracks, key=lambda t: t.created_at)
    if not tracks:
        raise ValueError("Job has no tracks to export.")

    ext = "mp3" if fmt == "mp3" else "wav"
    out_name = f"mixdown.{ext}"
    object_path = f"{job.user_id}/jobs/{job.id}/{out_name}"

    with tempfile.TemporaryDirectory(prefix="vs_export_") as td:
        tmp = Path(td)
        inputs: list[Path] = []
        for i, track in enumerate(tracks):
            dest = tmp / f"track_{i}.wav"
            url = storage.signed_download_url(
                settings.storage_bucket_results, track.asset_path, expires_in=600
            )
            _download(url, dest)
            inputs.append(dest)
        out = tmp / out_name
        _mixdown(inputs, out, fmt)

        upload_url = storage.signed_upload_url(
            settings.storage_bucket_results, object_path, expires_in=600
        )
        req = urllib.request.Request(
            upload_url, data=out.read_bytes(), method="PUT",
            headers={"Content-Type": "audio/wav" if fmt == "wav" else "audio/mpeg"},
        )
        with urllib.request.urlopen(req, timeout=300) as r:
            if r.status not in (200, 201):
                raise RuntimeError(f"Export upload failed: HTTP {r.status}")

    dl = storage.signed_download_url(
        settings.storage_bucket_results, object_path, expires_in=3600
    )
    return dl, object_path
