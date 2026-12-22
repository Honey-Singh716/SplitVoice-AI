# ai-engine tests — adapter contracts only; no model weights required.
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from ai_engine.types import ModelNotAvailableError, SeparationConfig, SeparationMode  # noqa: E402
from ai_engine.registry import available_adapters, select  # noqa: E402


def test_no_fake_separation_when_unprovisioned():
    """On a machine without weights, select() must raise — never fabricate."""
    cfg = SeparationConfig(mode=SeparationMode.SPEECH, max_speakers=2)
    try:
        adapter = select(cfg)
    except ModelNotAvailableError:
        return  # correct behaviour on unprovisioned machine
    # If weights happen to be provisioned, the adapter must still be real:
    assert adapter.name
    assert callable(adapter.separate)


def test_registry_filters_by_mode():
    for a in available_adapters(SeparationMode.SPEECH):
        assert SeparationMode.SPEECH in a.supported_modes
