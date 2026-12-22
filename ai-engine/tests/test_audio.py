"""Audio pipeline utilities: decode/encode/resample/overlap-add."""
import numpy as np
import pytest
import soundfile as sf

from ai_engine import audio

SR = 16000


def _sine(freq=440.0, sr=SR, seconds=0.5):
    t = np.arange(int(sr * seconds)) / sr
    return np.sin(2 * np.pi * freq * t).astype(np.float32)


def test_decode_encode_roundtrip(tmp_path):
    src = tmp_path / "tone.wav"
    sig = _sine()
    sf.write(src, sig, SR)

    ai = audio.decode(src, target_sr=SR, mono=True)
    assert ai.sample_rate == SR
    assert ai.waveform.shape[0] == 1
    assert abs(ai.waveform.shape[1] - len(sig)) < SR * 0.05  # resampler padding tolerance

    out = tmp_path / "out.wav"
    audio.encode_wav(out, ai.waveform, SR)
    back, sr2 = sf.read(out, dtype="float32")
    assert sr2 == SR
    assert len(back) > 0


def test_decode_rejects_missing_file(tmp_path):
    with pytest.raises(audio.AudioError):
        audio.decode(tmp_path / "nope.wav")


def test_validate_waveform_rejects_nan():
    bad = np.array([[np.nan] * 100], dtype=np.float32)
    with pytest.raises(audio.AudioError):
        audio.validate_waveform(bad)


def test_overlap_add_preserves_signal():
    rng = np.random.default_rng(0)
    sig = rng.standard_normal(SR).astype(np.float32)[None, :]
    chunk = SR // 4
    hop = chunk // 2
    chunks = audio.chunk_signal(sig, chunk, hop)
    rebuilt = audio.overlap_add(chunks, sig.shape[-1])
    # interior should reconstruct closely (edges have window taper)
    interior = slice(chunk, -chunk)
    corr = np.corrcoef(sig[0, interior], rebuilt[0, interior])[0, 1]
    assert corr > 0.95


def test_resample_changes_length():
    sig = np.random.default_rng(0).standard_normal((1, SR)).astype(np.float32)
    out = audio.resample(sig, SR, 8000)
    assert out.shape[1] == pytest.approx(SR * 8000 / SR, rel=0.01)


def test_normalize_loudness_no_clip():
    sig = (np.random.default_rng(0).standard_normal((1, SR)) * 0.001).astype(np.float32)
    out = audio.normalize_loudness(sig)
    assert np.max(np.abs(out)) <= 0.99
