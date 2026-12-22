"""Job execution pipeline — Phase 1 stub.

Downloads source via signed URL, decodes with ffmpeg, runs the selected
ai-engine adapter, encodes tracks, uploads via signed PUT URLs, reports
completion. The orchestration is real; the model inference itself raises
ModelNotAvailableError until weights are provisioned — by design.
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

from worker.client import BackendClient
from worker.config import WorkerConfig

log = logging.getLogger(__name__)


class JobRunner:
    def __init__(self, cfg: WorkerConfig, client: BackendClient) -> None:
        self._cfg = cfg
        self._client = client

    def run(self, offer: dict[str, Any]) -> None:
        job_id = offer["job_id"]
        workdir = self._cfg.workspace_dir / job_id
        workdir.mkdir(parents=True, exist_ok=True)
        try:
            self._client.progress(job_id, "downloading", 5)
            source = self._download_source(offer, workdir)

            self._client.progress(job_id, "probing", 15)
            audio = self._decode(source)  # Phase 1: ffmpeg -> AudioInput

            self._client.progress(job_id, "separating", 25)
            tracks = self._separate(audio, offer)  # raises ModelNotAvailableError today

            self._client.progress(job_id, "uploading", 85)
            results = self._upload_tracks(job_id, tracks, offer, workdir)

            self._client.complete(job_id, results)
            log.info("job %s complete: %d tracks", job_id, len(results))
        except Exception as exc:
            retryable = _is_retryable(exc)
            log.exception("job %s failed", job_id)
            try:
                self._client.fail(job_id, type(exc).__name__, str(exc), retryable=retryable)
            except Exception:
                log.exception("failed to report job error to backend")
        finally:
            # TODO: cleanup workdir policy (keep for debugging vs delete)
            pass

    # --- pipeline stages (implemented for real in Phase 1) ---

    def _download_source(self, offer: dict, workdir: Path) -> Path:
        import httpx
        url = offer["source"]["download_url"]
        dest = workdir / offer["source"].get("filename", "source.bin")
        with httpx.stream("GET", url, timeout=300) as r, open(dest, "wb") as f:
            r.raise_for_status()
            for chunk in r.iter_bytes(1 << 20):
                f.write(chunk)
        return dest

    def _decode(self, source: Path):
        raise NotImplementedError("ffmpeg decode lands in Phase 1 (ai_engine.audio).")

    def _separate(self, audio, offer: dict):
        from ai_engine.registry import select
        from ai_engine.types import SeparationConfig, SeparationMode
        mode = SeparationMode(offer.get("mode", "speech"))
        cfg = offer.get("config", {})
        config = SeparationConfig(
            mode=mode,
            max_speakers=int(cfg.get("max_speakers", 2)),
            model=cfg.get("model", "auto"),
        )
        adapter = select(config)  # raises ModelNotAvailableError if unprovisioned
        return adapter.separate(audio, config)

    def _upload_tracks(self, job_id: str, tracks, offer: dict, workdir: Path) -> list[dict]:
        raise NotImplementedError("encode + signed PUT upload lands in Phase 1.")


def _is_retryable(exc: Exception) -> bool:
    from ai_engine.types import ModelNotAvailableError
    # Missing model weights are NOT retryable — requeueing won't help.
    return not isinstance(exc, (ModelNotAvailableError, NotImplementedError))
