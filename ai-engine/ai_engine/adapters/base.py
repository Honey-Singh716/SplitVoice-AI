"""Adapter interfaces — full lifecycle per model.

Every adapter MUST implement the whole lifecycle honestly:
  load_model / unload_model / validate_input / estimate_resources /
  separate / get_metadata / health_check

is_available() == False means weights+deps are NOT provisioned; separate()
must raise ModelNotAvailableError — never fabricate audio.
"""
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
    name: str
    supported_modes: set[SeparationMode]
    max_speakers: int
    license: str
    weights_size_mb: int
    sample_rate: int

    # --- lifecycle ---
    def is_available(self) -> bool: ...
    def health_check(self) -> dict: ...
    def estimate_resources(self, audio: AudioInput) -> dict: ...
    def load_model(self) -> None: ...
    def unload_model(self) -> None: ...
    def validate_input(self, audio: AudioInput, config: SeparationConfig) -> None: ...
    def get_metadata(self) -> dict: ...
    def separate(self, audio: AudioInput, config: SeparationConfig) -> list[AudioTrack]: ...


@runtime_checkable
class SpeakerAdapter(Protocol):
    """Diarization / embeddings — supporting info only, never a substitute
    for source separation (docs/architecture.md ADR-002)."""
    name: str
    license: str

    def is_available(self) -> bool: ...
    def health_check(self) -> dict: ...
    def load_model(self) -> None: ...
    def unload_model(self) -> None: ...
    def get_metadata(self) -> dict: ...

    def diarize(self, audio: AudioInput) -> list[dict]: ...
    def embed(self, audio: AudioInput, segments: list[dict]) -> list[list[float]]: ...
