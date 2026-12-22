"""Speech separation adapter (Conv-TasNet / SepFormer style).

STATUS: interface wired; weights are NOT bundled. is_available() returns False
until the user provisions weights via `python -m ai_engine.cli download
speech-tasnet` (implemented in Phase 1). separate() raises
ModelNotAvailableError rather than returning fake audio.
"""
from __future__ import annotations

from pathlib import Path

from ai_engine.types import (
    AudioInput,
    AudioTrack,
    ModelNotAvailableError,
    SeparationConfig,
    SeparationMode,
)

WEIGHTS_DIR = Path(__file__).resolve().parents[2] / "models" / "speech-tasnet"


class SpeechSeparatorAdapter:
    name = "speech-tasnet"
    supported_modes = {SeparationMode.SPEECH}
    max_speakers = 4

    def is_available(self) -> bool:
        # Real check: weights present AND torch importable.
        try:
            import torch  # noqa: F401
        except ImportError:
            return False
        return (WEIGHTS_DIR / "model.ckpt").exists()

    def required_ram_mb(self) -> int:
        return 4096

    def separate(self, audio: AudioInput, config: SeparationConfig) -> list[AudioTrack]:
        if not self.is_available():
            raise ModelNotAvailableError(
                f"Adapter '{self.name}' weights not found at {WEIGHTS_DIR}. "
                "Run the weight provisioning step first."
            )
        raise NotImplementedError(
            "Inference path lands in Phase 1 — chunked CPU inference with "
            "torch/torchaudio, overlap-add stitching, and loudness matching."
        )


from ai_engine.registry import register  # noqa: E402

register(SpeechSeparatorAdapter())
