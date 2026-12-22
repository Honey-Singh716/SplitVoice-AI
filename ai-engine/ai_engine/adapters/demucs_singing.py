"""Singing/music separation adapter (Demucs-style).

STATUS: experimental, opt-in only. Demucs models are heavy for 8 GB RAM CPU;
is_available() reports False until weights are provisioned AND the user
explicitly enables singing mode. Never implied to work for speech.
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

WEIGHTS_DIR = Path(__file__).resolve().parents[2] / "models" / "demucs"


class DemucsSingingAdapter:
    name = "demucs-singing"
    supported_modes = {SeparationMode.SINGING}
    max_speakers = 4  # vocals count varies by model variant

    def is_available(self) -> bool:
        try:
            import torch  # noqa: F401
            import demucs  # noqa: F401
        except ImportError:
            return False
        return any(WEIGHTS_DIR.glob("*.ckpt")) or any(WEIGHTS_DIR.glob("*.th"))

    def required_ram_mb(self) -> int:
        return 6144

    def separate(self, audio: AudioInput, config: SeparationConfig) -> list[AudioTrack]:
        if not self.is_available():
            raise ModelNotAvailableError(
                f"Adapter '{self.name}' not provisioned at {WEIGHTS_DIR}. "
                "Singing separation is experimental and RAM-hungry on CPU."
            )
        raise NotImplementedError("Demucs inference path lands in Phase 3.")


from ai_engine.registry import register  # noqa: E402

register(DemucsSingingAdapter())
