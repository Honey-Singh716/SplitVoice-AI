"""Speaker embedding adapter — SpeechBrain ECAPA-TDNN.

Model: speechbrain/spkrec-ecapa-voxceleb
  - License: code Apache-2.0; trained on VoxCeleb — VoxCeleb data terms are
    research-oriented; verify before commercial use.
  - Output: 192-dim speaker embedding per segment — for clustering,
    labeling, and (future) target-speaker selection. NOT separation.
"""
from __future__ import annotations

import gc
import logging
from pathlib import Path

import numpy as np

from ai_engine.types import AudioInput, ModelNotAvailableError

log = logging.getLogger(__name__)

MODEL_ID = "speechbrain/spkrec-ecapa-voxceleb"
WEIGHTS_DIR = Path(__file__).resolve().parents[2] / "models" / "ecapa-voxceleb"

_model = None


class ECAPAEmbeddingAdapter:
    name = "ecapa-voxceleb"
    license = "Apache-2.0 code / VoxCeleb-trained weights (verify data terms)"

    def is_available(self) -> bool:
        try:
            import speechbrain  # noqa: F401
        except ImportError:
            return False
        return (WEIGHTS_DIR / "hyperparams.yaml").exists()

    def health_check(self) -> dict:
        return {"name": self.name, "available": self.is_available(),
                "purpose": "speaker embeddings for clustering/labeling"}

    def load_model(self) -> None:
        global _model
        if _model is not None:
            return
        if not self.is_available():
            raise ModelNotAvailableError(
                f"'{self.name}' not provisioned. Install speechbrain and run "
                f"`python -m ai_engine.cli download ecapa-voxceleb`."
            )
        from speechbrain.inference.speaker import EncoderClassifier
        _model = EncoderClassifier.from_hparams(
            source=MODEL_ID, savedir=str(WEIGHTS_DIR), run_opts={"device": "cpu"}
        )

    def unload_model(self) -> None:
        global _model
        _model = None
        gc.collect()

    def get_metadata(self) -> dict:
        return {"model": MODEL_ID, "dim": 192, "license": self.license,
                "purpose": "embeddings only — not separation"}

    def embed(self, audio: AudioInput, segments: list[dict]) -> list[list[float]]:
        """Embed each {start_ms,end_ms} segment; returns one vector per segment."""
        self.load_model()
        import torch
        sr = audio.sample_rate
        wav_all = torch.from_numpy(audio.waveform.mean(axis=0)).float()
        embs = []
        for seg in segments:
            a = int(seg["start_ms"] * sr / 1000)
            b = int(seg["end_ms"] * sr / 1000)
            clip = wav_all[a:b]
            if clip.numel() < sr // 4:      # <250ms — too short to embed
                continue
            with torch.no_grad():
                e = _model.encode_batch(clip[None])
            embs.append(e.squeeze().cpu().numpy().tolist())
        return embs
