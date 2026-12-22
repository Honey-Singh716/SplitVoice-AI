"""Adapter honesty tests — unprovisioned adapters must fail loudly, never fake."""
import numpy as np
import pytest

from ai_engine.types import (
    AudioInput,
    ModelNotAvailableError,
    SeparationConfig,
    SeparationMode,
)


def _audio():
    return AudioInput(
        waveform=np.random.default_rng(0).standard_normal((1, 16000)).astype(np.float32) * 0.05,
        sample_rate=16000, source_path=None, duration_ms=1000,
    )


def test_speech_adapter_unavailable_without_weights():
    from ai_engine.adapters.speech_separator import SepFormerAdapter
    a = SepFormerAdapter()
    if a.is_available():
        pytest.skip("weights provisioned on this machine")
    with pytest.raises(ModelNotAvailableError):
        a.separate(_audio(), SeparationConfig(mode=SeparationMode.SPEECH))


def test_multi_singer_always_unavailable_now():
    from ai_engine.adapters.singer_separator import MultiSingerAdapter
    a = MultiSingerAdapter()
    assert not a.is_available()
    with pytest.raises(ModelNotAvailableError):
        a.separate(_audio(), SeparationConfig(mode=SeparationMode.SINGING))


def test_registry_select_raises_when_nothing_available():
    from ai_engine.registry import available_adapters, select
    # If the machine HAS weights this returns an adapter — also valid.
    cfg = SeparationConfig(mode=SeparationMode.SINGING, max_speakers=2)
    cands = available_adapters(SeparationMode.SINGING)
    if not cands:
        with pytest.raises(ModelNotAvailableError):
            select(cfg)
    else:
        assert cands[0].name


def test_health_check_shape():
    from ai_engine.adapters.speech_separator import SepFormerAdapter
    hc = SepFormerAdapter().health_check()
    assert "available" in hc and "deps" in hc
