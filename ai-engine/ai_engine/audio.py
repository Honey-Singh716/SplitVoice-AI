"""Audio decode/encode/resample via ffmpeg + soundfile.

No torchaudio dependency: ffmpeg handles all codec/sample-rate conversion to a
canonical float32 WAV, soundfile reads/writes numpy arrays. Everything returns
(channel, samples) float32 in [-1, 1].
"""
from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import soundfile as sf

from ai_engine.types import AudioInput, AudioTrack, SeparationConfig

SUPPORTED_INPUT_EXTS = {".wav", ".mp3", ".flac", ".ogg", ".m4a", ".aac", ".opus", ".wma"}


class AudioError(RuntimeError):
    pass


def require_ffmpeg() -> str:
    exe = shutil.which("ffmpeg")
    if exe is None:
        raise AudioError("ffmpeg not found on PATH — install FFmpeg to process audio.")
    return exe


def probe(path: str | Path) -> dict:
    """ffprobe metadata: duration, sample_rate, channels, format."""
    ffprobe = shutil.which("ffprobe") or shutil.which("ffmpeg")
    if ffprobe is None:
        raise AudioError("ffprobe/ffmpeg not found on PATH.")
    out = subprocess.run(
        [ffprobe, "-v", "error", "-print_format", "json",
         "-show_format", "-show_streams", str(path)],
        capture_output=True, text=True, timeout=60, check=False,
    )
    if out.returncode != 0:
        raise AudioError(f"ffprobe failed: {out.stderr[:300]}")
    data = json.loads(out.stdout or "{}")
    info = {"duration": None, "sample_rate": None, "channels": None, "format": None}
    fmt = data.get("format") or {}
    try:
        info["duration"] = float(fmt.get("duration") or 0) or None
    except ValueError:
        pass
    info["format"] = fmt.get("format_name")
    for s in data.get("streams", []):
        if s.get("codec_type") == "audio":
            info["sample_rate"] = int(s.get("sample_rate") or 0) or None
            info["channels"] = int(s.get("channels") or 0) or None
            break
    return info


def decode(
    path: str | Path,
    target_sr: int = 16000,
    mono: bool = True,
) -> AudioInput:
    """Decode any ffmpeg-supported file to float32 numpy via a temp WAV.

    target_sr/mono describe the *working* format handed to models; models
    that need other rates resample internally or via resample().
    """
    path = Path(path)
    if not path.exists():
        raise AudioError(f"Input file not found: {path}")
    ffmpeg = require_ffmpeg()
    meta = probe(path)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_path = Path(tmp.name)
    try:
        cmd = [ffmpeg, "-y", "-v", "error", "-i", str(path)]
        if mono:
            cmd += ["-ac", "1"]
        cmd += ["-ar", str(target_sr), "-f", "wav", "-acodec", "pcm_f32le", str(tmp_path)]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=600, check=False)
        if res.returncode != 0:
            raise AudioError(f"ffmpeg decode failed: {res.stderr[:400]}")
        wav, sr = sf.read(tmp_path, dtype="float32", always_2d=True)
    finally:
        tmp_path.unlink(missing_ok=True)

    # soundfile gives (samples, channels); we use (channels, samples)
    waveform = wav.T.astype(np.float32)
    duration_ms = int((waveform.shape[1] / sr) * 1000) if sr else 0
    return AudioInput(
        waveform=waveform,
        sample_rate=sr,
        source_path=path,
        duration_ms=duration_ms,
    )


def encode_wav(path: str | Path, waveform: np.ndarray, sample_rate: int) -> Path:
    """Write (channels, samples) float32 to 16-bit PCM WAV."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = np.clip(waveform.T, -1.0, 1.0).astype(np.float32)
    sf.write(path, data, sample_rate, subtype="PCM_16")
    return path


def resample(waveform: np.ndarray, src_sr: int, dst_sr: int) -> np.ndarray:
    """Linear-resample each channel via scipy (good enough for model I/O)."""
    if src_sr == dst_sr:
        return waveform
    from scipy.signal import resample_poly
    from math import gcd

    g = gcd(src_sr, dst_sr)
    up, down = dst_sr // g, src_sr // g
    return np.stack(
        [resample_poly(ch, up, down).astype(np.float32) for ch in waveform]
    )


def to_model_tensor(waveform: np.ndarray, sample_rate: int,
                    model_sr: int) -> tuple[np.ndarray, int]:
    """Prepare model input: resample to model rate, return (1,1,samples)."""
    w = resample(waveform, sample_rate, model_sr) if sample_rate != model_sr else waveform
    mono = w.mean(axis=0, keepdims=True) if w.shape[0] > 1 else w[:1]
    return mono[None, :, :].astype(np.float32), model_sr


def normalize_loudness(waveform: np.ndarray, target_rms: float = 0.01) -> np.ndarray:
    """Peak-safe RMS normalization. Returns scaled copy; never clips."""
    rms = float(np.sqrt(np.mean(waveform ** 2)))
    if rms < 1e-8:
        return waveform
    gain = min(target_rms / rms, 10.0)  # cap +20dB boost
    out = waveform * gain
    peak = float(np.max(np.abs(out)))
    if peak > 0.99:
        out *= 0.99 / peak
    return out.astype(np.float32)


def chunk_signal(
    waveform: np.ndarray,
    chunk_samples: int,
    hop_samples: int,
) -> list[tuple[int, np.ndarray]]:
    """Yield (start_sample, chunk) with hop < chunk for overlap."""
    chunks = []
    n = waveform.shape[-1]
    for start in range(0, n, hop_samples):
        end = min(start + chunk_samples, n)
        chunks.append((start, waveform[..., start:end]))
        if end >= n:
            break
    return chunks


def overlap_add(chunks: list[tuple[int, np.ndarray]], total_samples: int,
                window: str = "hann") -> np.ndarray:
    """Reassemble overlapped chunks with a crossfade window."""
    if not chunks:
        return np.zeros((1, total_samples), dtype=np.float32)
    n_ch = chunks[0][1].shape[-2] if chunks[0][1].ndim >= 2 else 1
    out = np.zeros((n_ch, total_samples), dtype=np.float64)
    wsum = np.zeros(total_samples, dtype=np.float64)

    for start, ch in chunks:
        seg = ch[0] if ch.ndim == 3 else ch          # (channels, samples)
        L = seg.shape[-1]
        if window == "hann":
            w = np.hanning(L).astype(np.float64)
        else:
            w = np.ones(L, dtype=np.float64)
        # fade edges additionally for first/last chunk safety
        out[:, start:start + L] += seg.astype(np.float64) * w
        wsum[start:start + L] += w

    nz = wsum > 1e-8
    out[:, nz] /= wsum[nz]
    # regions never covered stay zero — correct for trailing silence
    return out.astype(np.float32)


def validate_waveform(waveform: np.ndarray, name: str = "audio") -> None:
    if waveform.size == 0:
        raise AudioError(f"{name}: empty waveform")
    if not np.isfinite(waveform).all():
        raise AudioError(f"{name}: non-finite samples (NaN/Inf)")
    if np.max(np.abs(waveform)) > 1.5:
        raise AudioError(f"{name}: amplitude out of expected range (>1.5)")


def track_stats(waveform: np.ndarray) -> tuple[float, float]:
    """Return (peak, rms) for an AudioTrack."""
    peak = float(np.max(np.abs(waveform))) if waveform.size else 0.0
    rms = float(np.sqrt(np.mean(waveform ** 2))) if waveform.size else 0.0
    return peak, rms
