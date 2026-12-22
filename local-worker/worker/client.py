"""Worker -> backend HTTP client implementing shared/worker-protocol.md."""
from __future__ import annotations

import logging
from typing import Any

import httpx

from worker.config import WorkerConfig

log = logging.getLogger(__name__)


class BackendClient:
    def __init__(self, cfg: WorkerConfig) -> None:
        self._cfg = cfg
        self._client = httpx.Client(
            base_url=cfg.backend_url,
            timeout=httpx.Timeout(30.0, read=120.0),
            headers={"X-Worker-Token": cfg.worker_token},
        )

    def hello(self, capabilities: dict[str, Any]) -> dict:
        return self._post("/api/v1/worker/hello", {
            "worker_id": self._cfg.worker_id,
            "version": "0.1.0",
            "platform": "windows",
            "capabilities": capabilities,
        })

    def poll_next_job(self) -> dict | None:
        res = self._client.get(
            "/api/v1/worker/jobs/next",
            params={"worker_id": self._cfg.worker_id},
        )
        res.raise_for_status()
        payload = res.json()
        return payload.get("job")

    def progress(self, job_id: str, stage: str, percent: float, message: str | None = None) -> None:
        # Pipeline callbacks report 0-100; backend schema expects 0..1.
        if percent > 1:
            percent = percent / 100
        self._post(f"/api/v1/worker/jobs/{job_id}/progress", {
            "stage": stage, "percent": percent, "message": message,
        }, params={"worker_id": self._cfg.worker_id})

    def complete(self, job_id: str, payload: dict) -> None:
        """payload matches backend WorkerResult schema:
        {tracks, model_name, model_version, device, processing_duration,
         metadata, warnings}."""
        self._post(f"/api/v1/worker/jobs/{job_id}/complete", payload,
                   params={"worker_id": self._cfg.worker_id})

    def fail(self, job_id: str, code: str, message: str, retryable: bool = False) -> None:
        self._post(f"/api/v1/worker/jobs/{job_id}/error", {
            "code": code, "message": message, "retryable": retryable,
        }, params={"worker_id": self._cfg.worker_id})

    def _post(self, path: str, json: dict, params: dict | None = None) -> dict:
        res = self._client.post(path, json=json, params=params)
        res.raise_for_status()
        return res.json()

    def close(self) -> None:
        self._client.close()
