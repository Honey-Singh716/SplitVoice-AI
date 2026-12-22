"""Job execution pipeline — real, end-to-end.

download (signed URL) -> ai_engine.pipeline.run_separation -> upload each
track WAV via its signed PUT URL -> report completion with real metadata.

The worker never sees user credentials — only short-lived signed URLs.
Model weights must be provisioned beforehand (`ai_engine.cli download`);
missing weights -> ModelNotAvailableError -> non-retryable job failure.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
import logging
import shutil
from pathlib import Path
from typing import Any

import httpx

from worker.client import BackendClient
from worker.config import WorkerConfig

log = logging.getLogger(__name__)


class JobRunner:
    def __init__(self, cfg: WorkerConfig, client: BackendClient) -> None:
        self._cfg = cfg
        self._client = client
        self._http = httpx.Client(
            timeout=600,
            follow_redirects=True,
            limits=httpx.Limits(max_connections=16, max_keepalive_connections=8),
        )

    def run(self, offer: dict[str, Any]) -> None:
        job_id = offer["job_id"]
        workdir = self._cfg.workspace_dir / job_id
        workdir.mkdir(parents=True, exist_ok=True)
        try:
            self._client.progress(job_id, "downloading", 0.02)
            source = self._download_source(offer, workdir)

            self._client.progress(job_id, "separating", 0.10)
            tracks, files, model_name, elapsed = self._separate(offer, source, workdir)

            self._client.progress(job_id, "uploading", 0.85)
            results = self._upload_tracks(job_id, tracks, offer, files)

            self._client.complete(job_id, {
                "tracks": results,
                "model_name": model_name,
                "model_version": None,
                "device": "cpu",
                "processing_duration": elapsed,
                "metadata": {},
                "warnings": [],
            })
            log.info("job %s complete: %d tracks", job_id, len(results))
        except Exception as exc:
            retryable = _is_retryable(exc)
            log.exception("job %s failed", job_id)
            try:
                self._client.fail(job_id, type(exc).__name__, str(exc), retryable=retryable)
            except Exception:
                log.exception("failed to report job error to backend")
        finally:
            shutil.rmtree(workdir, ignore_errors=True)

    # --- pipeline stages ---

    def _download_source(self, offer: dict, workdir: Path) -> Path:
        url = offer["source"]["download_url"]
        filename = offer["source"].get("filename") or "source.bin"
        dest = workdir / Path(filename).name
        with self._http.stream("GET", url) as r, open(dest, "wb") as f:
            r.raise_for_status()
            for chunk in r.iter_bytes(1 << 20):
                f.write(chunk)
        return dest

    def _separate(self, offer: dict, source: Path, workdir: Path):
        from ai_engine.pipeline import run_separation
        from ai_engine.types import SeparationConfig, SeparationMode

        mode = SeparationMode(offer.get("mode", "speech"))
        cfg = offer.get("config", {}) or {}
        config = SeparationConfig(
            mode=mode,
            max_speakers=int(cfg.get("max_speakers", 2)),
            model=cfg.get("model", "auto"),
            target_speaker=cfg.get("target_speaker"),
            remove_speakers=list(cfg.get("remove_speakers", [])),
        )

        last_stage = ["starting"]

        def cb(pct: float, stage: str):
            last_stage[0] = stage
            # map 0..1 pipeline progress into 0.10..0.85 band
            self._client.progress(offer["job_id"], stage, 0.10 + pct * 0.75)

        outdir = workdir / "out"
        result = run_separation(source, outdir, config, progress_cb=cb)
        return result.tracks, result.files, result.model_name, result.elapsed_seconds

    def _upload_tracks(self, job_id: str, tracks, offer: dict, files: list[Path]) -> list[dict]:
        """PUT all produced WAVs in parallel to their pre-signed URLs."""
        uploads = {u["track_index"]: u for u in offer.get("result_uploads", [])}

        def _upload_one(i: int, track, fpath: Path) -> dict:
            up = uploads.get(i) or uploads.get(track.index)
            if up is None:
                raise RuntimeError(f"no signed upload URL for track {i}")
            with open(fpath, "rb") as fh:
                res = self._http.put(
                    up["upload_url"],
                    content=fh,
                    headers={"Content-Type": "audio/wav"},
                )
            res.raise_for_status()
            return {
                "index": i,
                "speaker_label": track.label,
                "track_name": track.label,
                "asset_path": up["storage_path"],
                "duration": round(track.duration_ms / 1000.0, 3) if track.duration_ms else None,
                "sample_rate": track.sample_rate,
                "channels": int(track.waveform.shape[0]) if track.waveform.ndim > 1 else 1,
            }

        items = list(enumerate(zip(tracks, files)))
        if not items:
            return []
        max_workers = min(4, len(items))
        results: list[dict | None] = [None] * len(items)
        with ThreadPoolExecutor(max_workers=max_workers) as pool:
            futs = {
                pool.submit(_upload_one, i, track, fpath): i
                for i, (track, fpath) in items
            }
            for fut in as_completed(futs):
                idx = futs[fut]
                results[idx] = fut.result()
        return [r for r in results if r is not None]


def _is_retryable(exc: Exception) -> bool:
    from ai_engine.types import ModelNotAvailableError
    # Missing weights / unimplemented adapters are permanent, not transient.
    return not isinstance(exc, (ModelNotAvailableError, NotImplementedError))
