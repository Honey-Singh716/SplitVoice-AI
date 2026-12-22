"""Singing-voice separation — HONEST capability reporting.

Reality check (docs/model-research.md):
  - Demucs / BS-RoFormer / Mel-Band RoFormer separate VOCALS from
    INSTRUMENTS — they do NOT separate individual singers.
  - True multi-singer separation exists only as research models
    (MedleyVox iSRNet — NO official weights published; community retrained
    checkpoints float around MVSep with unclear licensing).
  - Therefore this adapter exposes exactly what is real:
      * StemSeparationAdapter — vocals/drums/bass/other stems (Demucs).
        Labeled accurately; a "vocals" stem may contain ALL singers mixed.
      * MultiSingerAdapter — reports unavailable until a properly licensed,
        verifiable checkpoint is provisioned. It will NOT fake tracks.
"""
from __future__ import annotations

import gc
import logging
from pathlib import Path

import numpy as np

from ai_engine import audio as audio_utils
from ai_engine.types import (
    AudioInput,
    AudioTrack,
    ModelNotAvailableError,
    SeparationConfig,
    SeparationMode,
)

log = logging.getLogger(__name__)

DEMUCS_MODELS_DIR = Path(__file__).resolve().parents[2] / "models" / "demucs"
MULTI_SINGER_DIR = Path(__file__).resolve().parents[2] / "models" / "multi-singer"

_model = None
_model_device = "cpu"


def _demucs_available() -> bool:
    try:
        import demucs  # noqa: F401
    except ImportError:
        return False
    return DEMUCS_MODELS_DIR.exists() and any(DEMUCS_MODELS_DIR.rglob("*.ckpt"))


class StemSeparationAdapter:
    """Demucs stem separation — vocals/instrumental/etc.

    IMPORTANT: output stems are NOT individual singers. The 'vocals' stem
    contains every singer summed together. This adapter exists so the product
    can offer real stem separation while being explicit that per-singer
    isolation is not claimed.
    """
    name = "demucs-stems"
    supported_modes = {SeparationMode.SINGING, SeparationMode.MUSIC}
    max_speakers = 1  # one combined vocal stem — honest capability
    license = "MIT (demucs code+weights)"
    weights_size_mb = 300
    sample_rate = 44100

    def is_available(self) -> bool:
        return _demucs_available()

    def health_check(self) -> dict:
        return {
            "name": self.name,
            "available": self.is_available(),
            "output": "stems: vocals, drums, bass, other — NOT per-singer",
        }

    def estimate_resources(self, audio: AudioInput) -> dict:
        seconds = audio.waveform.shape[-1] / max(audio.sample_rate, 1)
        ram_mb = 1500 + int(seconds * 30)   # demucs is heavy on CPU
        return {"ram_mb_estimate": ram_mb, "fits_in_8gb": ram_mb < 6500,
                "device": "cpu", "warning": "slow on CPU; expect minutes per minute of audio"}

    def get_metadata(self) -> dict:
        return {
            "model": "demucs (htdemucs)",
            "outputs": ["vocals", "drums", "bass", "other"],
            "per_singer": False,
            "license": self.license,
            "note": "vocals stem sums ALL singers — not individual separation",
        }

    def load_model(self) -> None:
        global _model, _model_device
        if _model is not None:
            return
        if not self.is_available():
            raise ModelNotAvailableError(
                "demucs not provisioned: `pip install demucs` and run "
                "`python -m ai_engine.cli download demucs-stems`."
            )
        import os
        import torch
        from demucs.pretrained import get_model

        _model = get_model("htdemucs")
        if torch.cuda.is_available():
            _model_device = "cuda"
            _model.to("cuda")
        else:
            _model_device = "cpu"
            _model.cpu()
            cpu_count = os.cpu_count() or 1
            if cpu_count > 1:
                torch.set_num_threads(cpu_count)
        _model.eval()

    def unload_model(self) -> None:
        global _model, _model_device
        _model = None
        _model_device = "cpu"
        gc.collect()

    def validate_input(self, audio: AudioInput, config: SeparationConfig) -> None:
        audio_utils.validate_waveform(audio.waveform, "mixture")

    def separate(self, audio: AudioInput, config: SeparationConfig) -> list[AudioTrack]:
        self.validate_input(audio, config)
        self.load_model()
        import torch

        # demucs expects (channels, samples) float tensor at 44.1kHz stereo
        wav = torch.from_numpy(audio.waveform.astype(np.float32))
        if audio.sample_rate != self.sample_rate:
            wav = audio_utils.resample(audio.waveform, audio.sample_rate, self.sample_rate)
            wav = torch.from_numpy(wav.astype(np.float32))
        if wav.shape[0] == 1:
            wav = wav.repeat(2, 1)
        elif wav.shape[0] > 2:
            wav = wav[:2]

        with torch.inference_mode():
            sources = _model.separate(wav[None].to(_model_device))  # (1, sources, channels, samples)
        sources = sources[0].cpu().numpy()       # (sources, channels, samples)
        names = _model.sources                   # ['drums','bass','other','vocals']

        tracks = []
        for i, name in enumerate(names):
            sig = sources[i].mean(axis=0)        # mono sum of stereo
            if audio.sample_rate != self.sample_rate:
                sig = audio_utils.resample(
                    sig[None, :].astype(np.float32), self.sample_rate, audio.sample_rate
                )[0]
            peak, rms = audio_utils.track_stats(sig)
            tracks.append(AudioTrack(
                index=i, waveform=sig[None, :], sample_rate=audio.sample_rate,
                label=name.capitalize(),
                duration_ms=audio.duration_ms, peak=peak, rms=rms,
                extra={"model": self.name, "stem": name, "per_singer": False},
            ))
        return tracks


class MultiSingerAdapter:
    """Placeholder for true per-singer separation.

    Currently NO freely-licensed, readily-available checkpoint exists that
    separates individual singers (see docs/model-research.md §5). This adapter
    reports unavailable and will activate only when a verified checkpoint is
    dropped into models/multi-singer/.
    """
    name = "multi-singer"
    supported_modes = {SeparationMode.SINGING}
    max_speakers = 2
    license = "unverified — see docs/model-research.md"
    weights_size_mb = 0
    sample_rate = 44100

    def is_available(self) -> bool:
        return (MULTI_SINGER_DIR / "model.pt").exists()

    def health_check(self) -> dict:
        return {"name": self.name, "available": False,
                "reason": "no verified multi-singer checkpoint provisioned"}

    def estimate_resources(self, audio: AudioInput) -> dict:
        return {"available": False}

    def get_metadata(self) -> dict:
        return {"status": "unavailable",
                "note": "True per-singer separation is research-grade; "
                        "community checkpoints have unclear licensing."}

    def load_model(self) -> None:
        raise ModelNotAvailableError(
            "No verified multi-singer separation checkpoint. See "
            "docs/model-research.md — do not use unlicensed MVSep mirrors."
        )

    def unload_model(self) -> None:
        pass

    def validate_input(self, audio: AudioInput, config: SeparationConfig) -> None:
        pass

    def separate(self, audio: AudioInput, config: SeparationConfig) -> list[AudioTrack]:
        raise ModelNotAvailableError(
            "Per-singer separation is not available with current models. "
            "The 'vocals' stem from demucs-stems contains all singers mixed."
        )


from ai_engine.registry import register  # noqa: E402

register(StemSeparationAdapter())
register(MultiSingerAdapter())
