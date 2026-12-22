"""Weight provisioning CLI — downloads model weights on demand.

Phase 1 will implement the actual downloads. For now it prints what WOULD be
downloaded and where, so nothing heavy happens implicitly.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

MODELS_ROOT = Path(__file__).resolve().parents[1] / "models"

# name -> (target dir, approximate size, source note)
CATALOG = {
    "speech-tasnet": ("speech-tasnet", "~200 MB", "Conv-TasNet/SepFormer speech checkpoint"),
    "demucs-singing": ("demucs", "~1-2 GB", "Demucs htdemucs vocals model (experimental)"),
    "diarization": ("diarization", "~100 MB", "Speaker segmentation/embedding weights"),
}


def main() -> int:
    parser = argparse.ArgumentParser(prog="ai_engine.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    dl = sub.add_parser("download", help="Provision model weights (Phase 1)")
    dl.add_argument("model", choices=list(CATALOG))
    args = parser.parse_args()

    if args.command == "download":
        target, size, note = CATALOG[args.model]
        dest = MODELS_ROOT / target
        print(f"Model '{args.model}' -> {dest} ({size}, {note})")
        print("Auto-download is not yet implemented (Phase 1). "
              "This command will fetch+verify weights when ready.")
        print("No weights were downloaded and nothing was installed.")
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
