"""Create test mixtures from individual source recordings.

Usage:
  python scripts/make_mixture.py -o mix.wav --gain 1.0 src1.wav src2.wav [src3.wav ...]

Sums inputs (optionally with gains/noise) into one mixture WAV — for
benchmarking separation against known references. Use legally-usable audio
only: e.g. files you recorded, or datasets with permissive licenses
(LibriSpeech CC BY 4.0, MUSDB18-HQ for music research).
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from ai_engine import audio  # noqa: E402


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("inputs", nargs="+")
    p.add_argument("-o", "--output", required=True)
    p.add_argument("--gain", type=float, default=1.0, help="uniform gain")
    p.add_argument("--noise", type=float, default=0.0, help="add white noise RMS")
    args = p.parse_args()

    decoded = [audio.decode(f, target_sr=44100, mono=True) for f in args.inputs]
    sr = decoded[0].sample_rate
    n = max(d.waveform.shape[-1] for d in decoded)

    mix = np.zeros((1, n), dtype=np.float64)
    for d in decoded:
        w = d.waveform.astype(np.float64)
        if w.shape[-1] < n:
            w = np.pad(w, ((0, 0), (0, n - w.shape[-1])))
        else:
            w = w[:, :n]
        mix += w * args.gain

    if args.noise > 0:
        rng = np.random.default_rng(42)
        mix += rng.standard_normal(mix.shape) * args.noise

    mix = np.clip(mix, -1.0, 1.0).astype(np.float32)
    audio.encode_wav(args.output, mix, sr)
    print(f"wrote {args.output} ({n/sr:.1f}s @ {sr}Hz) from {len(decoded)} sources")
    return 0


if __name__ == "__main__":
    sys.exit(main())
