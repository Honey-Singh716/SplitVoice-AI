"""Adapter registry: pick a SeparationAdapter for a given mode/config.

Adapters self-report availability via is_available(). If none are available,
select() raises ModelNotAvailableError — callers must surface that to the user
rather than fabricating output.
"""
from __future__ import annotations

from ai_engine.adapters.base import SeparationAdapter
from ai_engine.types import ModelNotAvailableError, SeparationConfig, SeparationMode

_registry: list[SeparationAdapter] = []


def register(adapter: SeparationAdapter) -> None:
    _registry.append(adapter)


def available_adapters(mode: SeparationMode) -> list[SeparationAdapter]:
    return [a for a in _registry if mode in a.supported_modes and a.is_available()]


def all_adapters() -> list[SeparationAdapter]:
    return list(_registry)


def select(config: SeparationConfig) -> SeparationAdapter:
    candidates = available_adapters(config.mode)
    if config.model != "auto":
        candidates = [a for a in candidates if a.name == config.model]
    # Prefer adapters that natively support the requested speaker count.
    candidates.sort(key=lambda a: (config.max_speakers <= a.max_speakers, a.name))
    if not candidates:
        raise ModelNotAvailableError(
            f"No separation model available for mode={config.mode.value}. "
            "Provision model weights via `python -m ai_engine.cli download <model>` "
            "or install a supported adapter."
        )
    return candidates[0]


def _auto_register() -> None:
    """Lazy registration — imports are deferred so missing heavy deps don't
    break `import ai_engine` on machines without torch."""
    if _registry:
        return
    try:
        from ai_engine.adapters import (  # noqa: F401
            diarization,
            embeddings,
            singer_separator,
            speech_separator,
        )
    except Exception:
        pass


_auto_register()
