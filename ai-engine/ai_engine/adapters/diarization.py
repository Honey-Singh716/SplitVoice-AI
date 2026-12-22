"""Speaker diarization adapter — pyannote.audio.

PURPOSE: labeling/segmentation support ONLY. Diarization answers "who spoke
when" — it produces NO audio. It may label or select tracks produced by a
SeparationAdapter; it can never substitute for separation.

Model: pyannote/speaker-diarization-3.1 (or community-1)
  - License: MIT (model weights); BUT weights are GATED on Hugging Face —
    user must accept conditions and provide HF_TOKEN.
  - Size: ~50-100 MB (segmentation + embedding models).
  - CPU: feasible for short clips; full pipeline is slow on CPU.
"""
from __future__ import annotations

import gc
import logging
import os
from pathlib import Path

import numpy as np

from ai_engine.types import AudioInput, ModelNotAvailableError

log = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).resolve().parents[2] / "models" / "diarization"


class PyannoteDiarizationAdapter:
    name = "pyannote-diarization"
    license = "MIT (weights gated on HF — token + accepted conditions required)"

    def __init__(self) -> None:
        self._pipeline = None

    # ---------- lifecycle ----------

    def is_available(self) -> bool:
        try:
            import pyannote.audio  # noqa: F401
        except ImportError:
            return False
        return bool(os.environ.get("HF_TOKEN")) and (
            MODELS_DIR.exists() and any(MODELS_DIR.rglob("*.ckpt"))
            or os.environ.get("PYANNOTE_CACHE")
        )

    def health_check(self) -> dict:
        return {
            "name": self.name,
            "available": self.is_available(),
            "hf_token_set": bool(os.environ.get("HF_TOKEN")),
            "note": "Diarization only — labels speakers, does not separate audio.",
        }

    def load_model(self) -> None:
        if self._pipeline is not None:
            return
        if not is_available_safe(self):
            raise ModelNotAvailableError(
                "pyannote not provisioned: needs `pip install pyannote.audio`, "
                "HF_TOKEN env var, and accepted model conditions on Hugging Face."
            )
        from pyannote.audio import Pipeline
        self._pipeline = Pipeline.from_pretrained(
            "pyannote/speaker-diarization-3.1",
            use_auth_token=os.environ["HF_TOKEN"],
        )
        self._pipeline.to("cpu")

    def unload_model(self) -> None:
        self._pipeline = None
        gc.collect()

    def get_metadata(self) -> dict:
        return {
            "model": "pyannote/speaker-diarization-3.1",
            "output": "speaker segments [(start,end,speaker)] — NO audio",
            "license": self.license,
            "purpose": "track labeling / speaker counting support only",
        }

    # ---------- inference ----------

    def diarize(self, audio: AudioInput) -> list[dict]:
        """Return [{speaker, start_ms, end_ms}, ...]."""
        self.load_model()
        # pyannote wants (samples,) float waveform at 16 kHz
        import torch
        import torchaudio  # optional dep of pyannote anyway
        wav = torch.from_numpy(audio.waveform.mean(axis=0)).float()
        if audio.sample_rate != 16000:
            wav = torchaudio.functional.resample(wav, audio.sample_rate, 16000)
        annotation = self._pipeline({"waveform": wav[None], "sample_rate": 16000})
        segs = []
        for turn, _, speaker in annotation.itertracks(yield_label=True):
            segs.append({
                "speaker": speaker,
                "start_ms": int(turn.start * 1000),
                "end_ms": int(turn.end * 1000),
            })
        return segs

    def embed(self, audio: AudioInput, segments: list[dict]) -> list[list[float]]:
        """Speaker embeddings per segment — uses pyannote embedding model."""
        raise ModelNotAvailableError(
            "Speaker embedding extraction lands with the embeddings adapter "
            "(SpeechBrain ECAPA) — not yet wired into this class."
        )


def is_available_safe(adapter: PyannoteDiarizationAdapter) -> bool:
    return adapter.is_available()
