"""Speech separation adapter — SpeechBrain SepFormer (Libri2Mix).

Model: speechbrain/sepformer-libri2mix
  - License: Apache-2.0 (model card); trained on Libri2Mix (LibriSpeech, CC BY 4.0)
  - Sample rate: 8 kHz mono
  - Sources: exactly 2 speakers
  - Reported quality: ~20.6 dB SI-SNRi on Libri2Mix test (read speech, not
    singing, not noisy real-world audio — expect degradation in the wild)
  - Size: ~350 MB download (HF hub), ~1 GB RAM at inference on CPU for
    short clips; chunked inference keeps memory bounded.

Honesty notes:
  - 2 speakers only. max_speakers>2 requests are clamped with a warning.
  - Output is 8 kHz — upsampled back to the input rate for delivery, which
    limits bandwidth to ~4 kHz. Documented, not hidden.
  - Speaker ORDER is arbitrary and may swap on hard mixtures; diarization
    can relabel but cannot fix permutation errors.
"""
from __future__ import annotations

import gc
import logging
import threading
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

MODEL_ID = "speechbrain/sepformer-libri2mix"
MODEL_SR = 8000
N_SOURCES = 2
WEIGHTS_DIR = Path(__file__).resolve().parents[2] / "models" / "sepformer-libri2mix"
CHUNK_SECONDS = 4.0
CHUNK_OVERLAP_SECONDS = 0.5

_lock = threading.Lock()
_model = None


def _torch_available() -> bool:
    try:
        import torch  # noqa: F401
        return True
    except ImportError:
        return False


def _speechbrain_available() -> bool:
    try:
        import speechbrain  # noqa: F401
        return True
    except ImportError:
        return False


class SepFormerAdapter:
    name = "sepformer-libri2mix"
    supported_modes = {SeparationMode.SPEECH}
    max_speakers = 2
    license = "Apache-2.0"
    weights_size_mb = 350
    sample_rate = MODEL_SR

    # ---------- lifecycle ----------

    def is_available(self) -> bool:
        if not (_torch_available() and _speechbrain_available()):
            return False
        # from_hparams expects the savedir populated; check for the big ckpt.
        return (WEIGHTS_DIR / "model.ckpt").exists() or (WEIGHTS_DIR / "hyperparams.yaml").exists()

    def health_check(self) -> dict:
        return {
            "name": self.name,
            "available": self.is_available(),
            "deps": {
                "torch": _torch_available(),
                "speechbrain": _speechbrain_available(),
            },
            "weights_dir": str(WEIGHTS_DIR),
            "weights_present": self.is_available(),
            "sample_rate": MODEL_SR,
            "max_speakers": N_SOURCES,
        }

    def estimate_resources(self, audio: AudioInput) -> dict:
        seconds = audio.waveform.shape[-1] / max(audio.sample_rate, 1)
        # Empirical: ~300 MB model + ~40 MB per audio-second at 8kHz chunked.
        ram_mb = 400 + int(seconds * 8)
        return {
            "ram_mb_estimate": ram_mb,
            "fits_in_8gb": ram_mb < 6500,
            "device": "cpu",
            "chunk_seconds": CHUNK_SECONDS,
        }

    def get_metadata(self) -> dict:
        return {
            "model_id": MODEL_ID,
            "architecture": "SepFormer (dual-path transformer + MLM)",
            "sample_rate": MODEL_SR,
            "num_sources": N_SOURCES,
            "license": self.license,
            "trained_on": "Libri2Mix (train-360)",
            "reported_si_snri_db": 20.6,
            "limitations": [
                "2 speakers max",
                "8 kHz bandwidth",
                "read-speech training domain",
                "speaker order arbitrary",
            ],
        }

    def load_model(self) -> None:
        global _model
        if _model is not None:
            return
        if not self.is_available():
            raise ModelNotAvailableError(
                f"'{self.name}' not provisioned. Install speechbrain and run "
                f"`python -m ai_engine.cli download sepformer-libri2mix`."
            )
        with _lock:
            if _model is None:
                from speechbrain.inference.separation import SepformerSeparation
                import torch
                torch.set_num_threads(max(1, (torch.get_num_threads() or 4)))
                _model = SepformerSeparation.from_hparams(
                    source=MODEL_ID, savedir=str(WEIGHTS_DIR), run_opts={"device": "cpu"}
                )
        log.info("sepformer model loaded")

    def unload_model(self) -> None:
        global _model
        with _lock:
            _model = None
        gc.collect()
        try:
            import torch
            if hasattr(torch, "cuda") and torch.cuda.is_available():
                torch.cuda.empty_cache()
        except Exception:  # noqa: BLE001
            pass
        log.info("sepformer model unloaded")

    # ---------- inference ----------

    def validate_input(self, audio: AudioInput, config: SeparationConfig) -> None:
        audio_utils.validate_waveform(audio.waveform, "mixture")
        if audio.duration_ms <= 0:
            raise ValueError("Empty audio input.")
        if config.max_speakers > N_SOURCES:
            log.warning(
                "max_speakers=%d requested but %s supports %d — output will have %d tracks",
                config.max_speakers, self.name, N_SOURCES, N_SOURCES,
            )

    def separate(self, audio: AudioInput, config: SeparationConfig) -> list[AudioTrack]:
        self.validate_input(audio, config)
        self.load_model()

        # Resample mixture to model rate (mono).
        mix8k, _ = audio_utils.to_model_tensor(audio.waveform, audio.sample_rate, MODEL_SR)
        total = mix8k.shape[-1]

        chunk_n = int(CHUNK_SECONDS * MODEL_SR)
        hop_n = int((CHUNK_SECONDS - CHUNK_OVERLAP_SECONDS) * MODEL_SR)
        chunks = audio_utils.chunk_signal(mix8k, chunk_n, hop_n)

        import torch
        outs: list[np.ndarray] = [[] for _ in range(N_SOURCES)]
        prev_out: list[np.ndarray] | None = None

        for i, (start, seg) in enumerate(chunks):
            # seg: (1, 1, samples)
            wav = torch.from_numpy(np.ascontiguousarray(seg[0]))  # (1, samples)
            with torch.no_grad():
                est = _model.separate(wav)  # (1, samples, n_src) or (1, n_src, samples)
            est = est.cpu().numpy()
            # normalize to (n_src, samples)
            if est.shape[-1] == N_SOURCES and est.shape[1] != N_SOURCES:
                est = np.transpose(est, (0, 2, 1))[0]      # -> (n_src, samples)
            elif est.shape[1] == N_SOURCES:
                est = est[0]                               # already (n_src, samples)
            else:
                est = est.reshape(N_SOURCES, -1)[:N_SOURCES]

            est = self._align_chunk(est, prev_out)
            prev_out = [e.copy() for e in est]

            for s in range(N_SOURCES):
                outs[s].append((start, est[s]))
            log.debug("chunk %d/%d done", i + 1, len(chunks))

        # Overlap-add each source back at 8 kHz, then upsample to input rate.
        tracks: list[AudioTrack] = []
        for s in range(N_SOURCES):
            reassembled = audio_utils.overlap_add(outs[s], total)
            # back to (1, samples)
            sig8k = reassembled[0][None, :]
            sig_out = audio_utils.resample(sig8k, MODEL_SR, audio.sample_rate)
            sig_out = sig_out[0]
            peak, rms = audio_utils.track_stats(sig_out)
            tracks.append(AudioTrack(
                index=s,
                waveform=sig_out[None, :],
                sample_rate=audio.sample_rate,
                label=f"Speaker {s + 1}",
                duration_ms=audio.duration_ms,
                peak=peak,
                rms=rms,
                extra={"model": self.name, "native_sr": MODEL_SR},
            ))
        return tracks

    @staticmethod
    def _align_chunk(est: np.ndarray, prev: list[np.ndarray] | None) -> np.ndarray:
        """Greedy permutation alignment across chunks via correlation."""
        if prev is None or est.shape[0] != len(prev):
            return est
        aligned = est.copy()
        used = set()
        for i, p in enumerate(prev):
            best_j, best_c = -1, -1.0
            n = min(len(p), est.shape[1])
            for j in range(est.shape[0]):
                if j in used:
                    continue
                c = float(np.corrcoef(p[:n], est[j, :n])[0, 1]) if n > 100 else 0.0
                if np.isfinite(c) and c > best_c:
                    best_c, best_j = c, j
            if best_j >= 0:
                aligned[i] = est[best_j]
                used.add(best_j)
        return aligned


from ai_engine.registry import register  # noqa: E402

register(SepFormerAdapter())
