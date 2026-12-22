"""VoiceSplit AI engine CLI.

  python -m ai_engine.cli doctor                     # environment report
  python -m ai_engine.cli models                     # adapter status table
  python -m ai_engine.cli download <model>           # provision weights (explicit)
  python -m ai_engine.cli separate <in> -o <dir>     # run real pipeline
  python -m ai_engine.cli benchmark <mix> <refs...>  # SI-SDR metrics vs references

Nothing downloads or runs heavy inference unless explicitly invoked.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

MODELS_ROOT = Path(__file__).resolve().parents[1] / "models"

# model key -> (hf repo id or None, target dir, approx MB, notes)
CATALOG = {
    "sepformer-libri2mix": (
        "speechbrain/sepformer-libri2mix", "sepformer-libri2mix", 350,
        "2-speaker speech separation, 8kHz, Apache-2.0"),
    "ecapa-voxceleb": (
        "speechbrain/spkrec-ecapa-voxceleb", "ecapa-voxceleb", 80,
        "speaker embeddings (labeling support only)"),
    "demucs-stems": (
        None, "demucs", 300,
        "htdemucs stems — vocals contains ALL singers (not per-singer)"),
    "multi-singer": (
        None, "multi-singer", 0,
        "UNAVAILABLE — no verified freely-licensed checkpoint (see model-research.md)"),
}


def _doctor() -> int:
    import shutil
    print("== VoiceSplit AI engine doctor ==")
    print(f"python: {sys.version.split()[0]}")
    for tool in ("ffmpeg", "ffprobe"):
        print(f"{tool}: {'OK ' + shutil.which(tool) if shutil.which(tool) else 'MISSING'}")
    try:
        import torch
        print(f"torch: {torch.__version__} (cuda={torch.cuda.is_available()})")
    except ImportError:
        print("torch: MISSING (pip install torch)")
    for mod in ("soundfile", "scipy", "numpy", "speechbrain", "demucs", "pyannote.audio"):
        try:
            m = __import__(mod)
            print(f"{mod}: {getattr(m, '__version__', 'ok')}")
        except ImportError:
            print(f"{mod}: not installed")
    print(f"models dir: {MODELS_ROOT}")
    return 0


def _models() -> int:
    import ai_engine.registry as registry
    from ai_engine.types import SeparationMode
    print(f"{'adapter':<22} {'mode':<8} {'avail':<6} {'RAM est':<8} license")
    seen = set()
    for mode in SeparationMode:
        for a in registry.available_adapters(mode) or []:
            seen.add(a.name)
    # report all registered adapters incl. unavailable
    for a in registry._registry:
        avail = a.is_available()
        est = a.estimate_resources(_dummy_audio()) if hasattr(a, "estimate_resources") else {}
        print(f"{a.name:<22} {','.join(m.value for m in a.supported_modes):<8} "
              f"{'yes' if avail else 'no':<6} "
              f"{est.get('ram_mb_estimate', '?')!s:<8} {getattr(a, 'license', '')}")
    return 0


def _dummy_audio():
    from ai_engine.types import AudioInput
    import numpy as np
    return AudioInput(waveform=np.zeros((1, 16000), dtype=np.float32),
                      sample_rate=16000, source_path=Path("dummy"), duration_ms=1000)


def _download(name: str) -> int:
    if name not in CATALOG:
        print(f"unknown model '{name}'. choices: {', '.join(CATALOG)}")
        return 2
    repo, target, mb, note = CATALOG[name]
    dest = MODELS_ROOT / target
    dest.mkdir(parents=True, exist_ok=True)
    print(f"{name}: {note}")
    print(f"target: {dest} (~{mb} MB)")

    if repo:  # huggingface hub snapshot
        try:
            from huggingface_hub import snapshot_download
        except ImportError:
            print("huggingface_hub not installed: pip install huggingface_hub")
            return 2
        print(f"downloading {repo} -> {dest} ...")
        snapshot_download(repo_id=repo, local_dir=str(dest))
        print("done.")
        return 0

    if name == "demucs-stems":
        try:
            import demucs  # noqa: F401
            from demucs.pretrained import get_model
        except ImportError:
            print("demucs not installed: pip install demucs")
            return 2
        print("loading htdemucs (downloads ~300MB weights on first use) ...")
        get_model("htdemucs")   # caches into DEMUCS_MODELS_DIR? default ~/.cache — copy note
        print("done. NOTE: demucs caches weights under its own dir; "
              "set DEMUCS_CACHE or copy into models/demucs if needed.")
        return 0

    print("No automatic download available for this model — see docs/model-research.md.")
    return 1


def _separate(args) -> int:
    from ai_engine.pipeline import run_separation
    from ai_engine.types import SeparationConfig, SeparationMode

    mode = SeparationMode(args.mode)
    config = SeparationConfig(mode=mode, max_speakers=args.max_speakers,
                              model=args.model or "auto")

    def cb(pct, stage):
        print(f"[{pct*100:5.1f}%] {stage}", flush=True)

    try:
        result = run_separation(args.input, args.output, config, progress_cb=cb)
    except ModelNotAvailableError as exc:
        print(f"MODEL UNAVAILABLE: {exc}")
        return 3
    except Exception as exc:
        print(f"FAILED: {type(exc).__name__}: {exc}")
        return 1

    print(f"\nmodel={result.model_name} sr={result.sample_rate} "
          f"duration={result.duration_ms}ms elapsed={result.elapsed_seconds:.1f}s")
    for f in result.files:
        print(f"  -> {f}")
    for w in result.warnings:
        print(f"  warning: {w}")
    return 0


def _benchmark(args) -> int:
    """Compute SI-SDR etc. between separated outputs and reference sources."""
    import numpy as np
    from ai_engine import audio as au
    from ai_engine import metrics

    mixture = au.decode(args.mixture)
    refs = [au.decode(r) for r in args.references]
    ests = [au.decode(e) for e in args.estimates]
    if len(refs) != len(ests):
        print("need equal numbers of references and estimates")
        return 2

    print(f"{'pair':<6} {'SI-SDR':>8} {'SI-SIR':>8} {'SI-SAR':>8} {'SDR':>8} {'leak':>8}")
    for i, (est, ref) in enumerate(zip(ests, refs)):
        n = min(est.waveform.shape[-1], ref.waveform.shape[-1],
                mixture.waveform.shape[-1])
        e = est.waveform[0, :n] if est.waveform.ndim > 1 else est.waveform[:n]
        r = ref.waveform[0, :n] if ref.waveform.ndim > 1 else ref.waveform[:n]
        m = mixture.waveform[0, :n] if mixture.waveform.ndim > 1 else mixture.waveform[:n]
        # interference = mixture - reference (approx residual)
        interf = m - r
        other = refs[1 - i] if len(refs) == 2 else refs[0]
        o = other.waveform[0, :n] if other.waveform.ndim > 1 else other.waveform[:n]
        print(f"{i:<6} {metrics.si_sdr(e, r):8.2f} {metrics.si_sir(e, r, o):8.2f} "
              f"{metrics.si_sar(e, r):8.2f} {metrics.sdr(e, r):8.2f} "
              f"{metrics.leakage_ratio(e, r, o):8.4f}")
    return 0


def main() -> int:
    p = argparse.ArgumentParser(prog="ai_engine")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("doctor")
    sub.add_parser("models")

    dl = sub.add_parser("download")
    dl.add_argument("model", choices=list(CATALOG))

    sp = sub.add_parser("separate")
    sp.add_argument("input")
    sp.add_argument("-o", "--output", required=True)
    sp.add_argument("--mode", choices=["speech", "singing"], default="speech")
    sp.add_argument("--max-speakers", type=int, default=2)
    sp.add_argument("--model", default=None)

    bm = sub.add_parser("benchmark")
    bm.add_argument("mixture")
    bm.add_argument("references", nargs="+")
    bm.add_argument("--estimates", nargs="+", required=True)

    args = p.parse_args()
    if args.cmd == "doctor":
        return _doctor()
    if args.cmd == "models":
        return _models()
    if args.cmd == "download":
        return _download(args.model)
    if args.cmd == "separate":
        return _separate(args)
    if args.cmd == "benchmark":
        return _benchmark(args)
    return 1


if __name__ == "__main__":
    sys.exit(main())
