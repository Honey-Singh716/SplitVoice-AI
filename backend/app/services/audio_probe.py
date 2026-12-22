"""Audio metadata extraction via ffprobe.

ffprobe is an external binary — the backend never trusts client-supplied
metadata. If ffprobe is unavailable or the file is not decodable, fields are
left None and validation relies on extension+MIME+size checks (documented
limitation; Phase 1 adds server-side decode validation on the worker).
"""
from __future__ import annotations

import json
import logging
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

log = logging.getLogger(__name__)


@dataclass
class AudioProbe:
    duration: float | None = None
    sample_rate: int | None = None
    channels: int | None = None
    format_name: str | None = None


def ffprobe_available() -> bool:
    return shutil.which("ffprobe") is not None or shutil.which("ffmpeg") is not None


def probe_file(path: str | Path, timeout: int = 30) -> AudioProbe:
    """Probe a local file. Returns empty AudioProbe on any failure."""
    probe = shutil.which("ffprobe")
    if probe is None:
        log.warning("ffprobe not on PATH — metadata extraction unavailable")
        return AudioProbe()
    try:
        out = subprocess.run(
            [
                probe, "-v", "error", "-print_format", "json",
                "-show_format", "-show_streams", str(path),
            ],
            capture_output=True, text=True, timeout=timeout, check=False,
        )
        if out.returncode != 0:
            log.warning("ffprobe failed for %s: %s", path, out.stderr[:300])
            return AudioProbe()
        data = json.loads(out.stdout or "{}")
    except Exception as exc:  # noqa: BLE001 — probing must never crash a request
        log.warning("ffprobe error for %s: %s", path, exc)
        return AudioProbe()

    result = AudioProbe()
    fmt = data.get("format") or {}
    try:
        if fmt.get("duration"):
            result.duration = float(fmt["duration"])
    except (TypeError, ValueError):
        pass
    for stream in data.get("streams", []):
        if stream.get("codec_type") == "audio":
            try:
                result.sample_rate = int(stream.get("sample_rate") or 0) or None
            except (TypeError, ValueError):
                pass
            try:
                result.channels = int(stream.get("channels") or 0) or None
            except (TypeError, ValueError):
                pass
            result.format_name = stream.get("codec_name")
            break
    return result
