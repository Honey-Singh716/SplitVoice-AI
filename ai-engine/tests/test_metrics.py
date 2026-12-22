"""Metrics correctness on synthetic signals with known ground truth."""
import numpy as np
import pytest

from ai_engine import metrics

SR = 16000
T = np.arange(SR) / SR


def test_si_sdr_perfect_estimate():
    ref = np.sin(2 * np.pi * 220 * T).astype(np.float64)
    assert metrics.si_sdr(ref, ref) == float("inf")


def test_si_sdr_scaled_estimate_high():
    ref = np.sin(2 * np.pi * 220 * T)
    est = ref * 3.7 + 1e-6 * np.random.default_rng(0).standard_normal(len(ref))
    val = metrics.si_sdr(est, ref)
    assert val > 40  # scale-invariant: gain doesn't matter, tiny noise does


def test_si_sdr_noisy_estimate_lower():
    ref = np.sin(2 * np.pi * 220 * T)
    noise = np.random.default_rng(1).standard_normal(len(ref)) * 0.5
    clean_val = metrics.si_sdr(ref + 0.01 * noise, ref)
    noisy_val = metrics.si_sdr(ref + 0.5 * noise, ref)
    assert clean_val > noisy_val


def test_si_sdr_zero_reference():
    ref = np.zeros(SR)
    est = np.random.default_rng(0).standard_normal(SR)
    # silent reference -> estimate explains nothing -> -inf (documented edge)
    assert metrics.si_sdr(est, ref) == float("-inf")


def test_si_sir_and_sar_finite():
    ref = np.sin(2 * np.pi * 220 * T)
    interf = np.sin(2 * np.pi * 440 * T)
    est = ref + 0.3 * interf
    assert np.isfinite(metrics.si_sir(est, ref, interf))
    assert np.isfinite(metrics.si_sar(est, ref))


def test_si_sdr_improvement_positive_for_good_est():
    mix = np.sin(2 * np.pi * 220 * T) + np.sin(2 * np.pi * 330 * T)
    ref = np.sin(2 * np.pi * 220 * T)
    est = ref + 0.05 * np.random.default_rng(2).standard_normal(SR)
    imp = metrics.si_sdr_improvement(mix, est, ref)
    assert imp > 0


def test_leakage_ratio_bounds():
    ref_a = np.sin(2 * np.pi * 220 * T)
    ref_b = np.sin(2 * np.pi * 440 * T)
    clean = ref_a * 0.9
    leaky = ref_a * 0.5 + ref_b * 0.5
    assert metrics.leakage_ratio(clean, ref_a, ref_b) < metrics.leakage_ratio(leaky, ref_a, ref_b)
