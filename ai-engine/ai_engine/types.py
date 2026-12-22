"""Core types shared by all adapters."""
from __future__ import annotations

import enum
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np


class SeparationMode(str, enum.Enum):
    SPEECH = "speech"
    SINGING = "singing"   # legacy mode name — per-singer aspiration
    MUSIC = "music"       # stem separation: vocals/drums/bass/other


class ModelNotAvailableError(RuntimeError):
    """Raised when an adapter's model weights/deps are not provisioned."""


@dataclass
class AudioInput:
    """A decoded mono/stereo mixture ready for separation."""
    waveform: np.ndarray          # shape (channels, samples), float32, [-1, 1]
    sample_rate: int
    source_path: Path | None
    duration_ms: int = 0


@dataclass
class AudioTrack:
    """One separated source signal."""
    index: int
    waveform: np.ndarray          # shape (channels, samples) float32
    sample_rate: int
    label: str = ""
    duration_ms: int = 0
    peak: float = 0.0
    rms: float = 0.0
    extra: dict = field(default_factory=dict)


@dataclass
class SeparationConfig:
    mode: SeparationMode = SeparationMode.SPEECH
    max_speakers: int = 2
    target_speaker: int | None = None     # isolate one; None = all
    remove_speakers: list[int] = field(default_factory=list)
    model: str = "auto"                   # adapter hint, "auto" = registry pick
    chunk_seconds: float = 30.0           # for memory-bounded CPU inference
    overlap_seconds: float = 1.0
