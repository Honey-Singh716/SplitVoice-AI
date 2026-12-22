"""Adapter interfaces. Implementations live in adapters/."""
from __future__ import annotations

from typing import Protocol, runtime_checkable

from ai_engine.types import (
    AudioInput,
    AudioTrack,
    SeparationConfig,
    SeparationMode,
)


@runtime_checkable
class SeparationAdapter(Protocol):
    """Produces isolated audio tracks from a mixture.

    This is REAL source separation — it outputs waveforms, unlike diarization
    which only produces timestamps/labels.
    """
    name: str
    supported_modes: set[SeparationMode]
    max_speakers: int

    def is_available(self) -> bool:
        """True iff model weights + dependencies are provisioned locally."""
        ...

    def required_ram_mb(self) -> int: ...

    def separate(self, audio: AudioInput, config: SeparationConfig) -> list[AudioTrack]:
        """Return len == effective speaker count tracks, sample-aligned to input."""
        ...


@runtime_checkable
class SpeakerAdapter(Protocol):
    """Diarization / speaker ID / target extraction.

    NOTE: diarization NEVER substitutes for separation. Its outputs may be used
    to label or select tracks produced by a SeparationAdapter.
    """
    name: str

    def is_available(self) -> bool: ...

    def diarize(self, audio: AudioInput) -> list[dict]:
        """Return [{speaker, start_ms, end_ms}, ...] segments."""
        ...

    def embed(self, audio: AudioInput) -> list[list[float]]:
        """Speaker embeddings per segment for clustering/identification."""
        ...
