"""Speaker diarization adapter (pyannote-style).

Used ONLY for labeling/ordering tracks after separation — never a substitute
for source separation (see docs/architecture.md ADR-002).
"""
from __future__ import annotations

from pathlib import Path

from ai_engine.types import AudioInput, ModelNotAvailableError


class DiarizationAdapter:
    name = "diarization-basic"

    def __init__(self) -> None:
        self._weights = Path(__file__).resolve().parents[2] / "models" / "diarization"

    def is_available(self) -> bool:
        try:
            import torch  # noqa: F401
        except ImportError:
            return False
        return (self._weights / "segmentation.ckpt").exists()

    def diarize(self, audio: AudioInput) -> list[dict]:
        if not self.is_available():
            raise ModelNotAvailableError(
                "Diarization weights not provisioned. This is optional labeling only."
            )
        raise NotImplementedError("Phase 2.")

    def embed(self, audio: AudioInput) -> list[list[float]]:
        if not self.is_available():
            raise ModelNotAvailableError("Speaker embedding model not provisioned.")
        raise NotImplementedError("Phase 2.")
