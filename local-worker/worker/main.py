"""VoiceSplit AI local worker entrypoint.

Polls the backend for jobs, executes them via ai-engine, reports progress.
Run:  python -m worker.main   (from local-worker/ with venv active)
"""
from __future__ import annotations

import logging
import time

import httpx

from worker.capabilities import probe_capabilities
from worker.client import BackendClient
from worker.config import WorkerConfig
from worker.runner import JobRunner

log = logging.getLogger("voicesplit.worker")


def main() -> None:
    cfg = WorkerConfig.from_env()
    logging.basicConfig(level=getattr(logging, cfg.log_level.upper(), logging.INFO),
                        format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    client = BackendClient(cfg)
    runner = JobRunner(cfg, client)

    caps = probe_capabilities()
    log.info("worker_id=%s backend=%s caps=%s", cfg.worker_id, cfg.backend_url, caps)

    try:
        client.hello(caps)
    except httpx.HTTPError as exc:
        log.error("cannot reach backend at %s: %s", cfg.backend_url, exc)
        raise SystemExit(2)

    log.info("polling for jobs every %.1fs (Ctrl+C to stop)", cfg.poll_interval_seconds)
    while True:
        try:
            offer = client.poll_next_job()
        except httpx.HTTPError as exc:
            log.warning("poll failed: %s — retrying in %.0fs", exc, cfg.poll_interval_seconds * 2)
            time.sleep(cfg.poll_interval_seconds * 2)
            continue
        if offer is None:
            time.sleep(cfg.poll_interval_seconds)
            continue
        log.info("claimed job %s (mode=%s)", offer["job_id"], offer.get("mode"))
        runner.run(offer)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
