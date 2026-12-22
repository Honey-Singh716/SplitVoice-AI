"""Capability probe: what can this machine actually run right now?"""
from __future__ import annotations

import logging
import shutil
from typing import Any

log = logging.getLogger(__name__)


def probe_capabilities() -> dict[str, Any]:
    adapters: list[dict[str, Any]] = []
    try:
        import ai_engine.registry as registry
        from ai_engine.types import SeparationMode
        for mode in SeparationMode:
            for a in registry.available_adapters(mode):
                adapters.append({
                    "name": a.name,
                    "modes": [m.value for m in a.supported_modes],
                    "max_speakers": a.max_speakers,
                    "available": True,
                })
        # Also report known-but-unavailable adapters so backend/devs see why.
        try:
            from ai_engine.adapters.speech_separator import SpeechSeparatorAdapter
            if SpeechSeparatorAdapter().name not in {a["name"] for a in adapters}:
                adapters.append({"name": "speech-tasnet", "modes": ["speech"],
                                 "max_speakers": 4, "available": False})
        except Exception:
            pass
    except Exception as exc:
        log.warning("ai_engine import failed: %s", exc)

    return {
        "ram_mb": _total_ram_mb(),
        "cpu_cores": __import__("os").cpu_count() or 0,
        "has_ffmpeg": shutil.which("ffmpeg") is not None,
        "has_cuda": False,  # CPU-only worker by design (ADR-001)
        "adapters": adapters,
    }


def _total_ram_mb() -> int:
    try:
        import psutil
        return int(psutil.virtual_memory().total / (1024 * 1024))
    except ImportError:
        return 0
