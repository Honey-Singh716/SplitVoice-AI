"""Separation quality metrics — SI-SDR, SDR, SI-SIR, SI-SAR.

Standard BSS_EVAL-style definitions on (samples,) or (channels, samples)
float waveforms. Used by benchmarks when reference sources exist; never
fabricated — computed only from real signals.
"""
from __future__ import annotations

import numpy as np


def _as_1d(x: np.ndarray) -> np.ndarray:
    x = np.asarray(x, dtype=np.float64)
    if x.ndim > 1:
        x = x.reshape(-1)
    return x


def _project(s: np.ndarray, ref: np.ndarray) -> np.ndarray:
    """Projection of s onto ref."""
    denom = float(np.dot(ref, ref))
    if denom < 1e-12:
        return np.zeros_like(s)
    return (np.dot(s, ref) / denom) * ref


def si_sdr(estimate: np.ndarray, reference: np.ndarray) -> float:
    """Scale-Invariant SDR in dB. Higher is better; inf if perfect."""
    s = _as_1d(estimate)
    r = _as_1d(reference)
    n = min(len(s), len(r))
    s, r = s[:n], r[:n]
    s_target = _project(s, r)
    e = s - s_target
    num = float(np.dot(s_target, s_target))
    den = float(np.dot(e, e))
    if den < 1e-12:
        return float("inf") if num > 1e-12 else 0.0
    if num < 1e-12:
        return float("-inf")   # silent reference: estimate explains nothing
    return 10.0 * np.log10(num / den)


def si_sir(estimate: np.ndarray, reference: np.ndarray,
           interference: np.ndarray) -> float:
    """SI-SIR: target vs interference ratio in dB."""
    s = _as_1d(estimate)
    r = _as_1d(reference)
    i = _as_1d(interference)
    n = min(len(s), len(r), len(i))
    s, r, i = s[:n], r[:n], i[:n]
    s_target = _project(s, r)
    s_interf = _project(s, i)
    e = s - s_target - s_interf
    num = float(np.dot(s_target, s_target))
    den = float(np.dot(s_interf, s_interf) + np.dot(e, e))
    if den < 1e-12:
        return float("inf") if num > 1e-12 else 0.0
    return 10.0 * np.log10(num / den)


def si_sar(estimate: np.ndarray, reference: np.ndarray) -> float:
    """SI-SAR: artifacts vs target+interference."""
    s = _as_1d(estimate)
    r = _as_1d(reference)
    n = min(len(s), len(r))
    s, r = s[:n], r[:n]
    s_target = _project(s, r)
    e = s - s_target
    num = float(np.dot(s_target, s_target) + np.dot(e, e))
    den = float(np.dot(s_target, s_target))
    if den < 1e-12:
        return 0.0
    return 10.0 * np.log10(num / den)


def sdr(estimate: np.ndarray, reference: np.ndarray) -> float:
    """Plain SDR (allows scale; use SI-SDR for scale-invariant)."""
    s = _as_1d(estimate)
    r = _as_1d(reference)
    n = min(len(s), len(r))
    s, r = s[:n], r[:n]
    s_target = _project(s, r)
    e = s - s_target
    num = float(np.dot(s_target, s_target))
    den = float(np.dot(e, e))
    if den < 1e-12:
        return float("inf") if num > 1e-12 else 0.0
    return 10.0 * np.log10(num / den)


def si_sdr_improvement(mixture: np.ndarray, est: np.ndarray,
                       ref: np.ndarray) -> float:
    """SI-SNRi-style improvement: SI-SDR(est,ref) - SI-SDR(mixture,ref)."""
    return si_sdr(est, ref) - si_sdr(mixture, ref)


def leakage_ratio(track_a: np.ndarray, track_b: np.ndarray,
                  ref_a: np.ndarray) -> float:
    """Fraction of track A's energy explained by speaker B's reference.
    Lower = less leakage. Uses projection coefficient magnitude."""
    a = _as_1d(track_a)
    b = _as_1d(ref_a)
    n = min(len(a), len(b))
    a, b = a[:n], b[:n]
    denom = float(np.dot(b, b))
    if denom < 1e-12:
        return 0.0
    proj = np.dot(a, b) / denom
    energy_in = float(np.dot(a, a))
    if energy_in < 1e-12:
        return 0.0
    return float(abs(proj) ** 2 * denom / energy_in)
