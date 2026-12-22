"""Worker configuration from environment."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

_ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(_ENV_FILE)


@dataclass(frozen=True)
class WorkerConfig:
    backend_url: str
    worker_token: str
    worker_id: str
    poll_interval_seconds: float
    workspace_dir: Path
    log_level: str

    @classmethod
    def from_env(cls) -> "WorkerConfig":
        workspace = Path(os.environ.get("WORKSPACE_DIR", "./workspace")).resolve()
        workspace.mkdir(parents=True, exist_ok=True)
        id_file = Path(__file__).resolve().parents[1] / "worker_id.txt"
        worker_id = os.environ.get("WORKER_ID", "").strip()
        if not worker_id:
            if id_file.exists():
                worker_id = id_file.read_text().strip()
            else:
                import uuid
                worker_id = str(uuid.uuid4())
                id_file.write_text(worker_id)
        return cls(
            backend_url=os.environ.get("BACKEND_URL", "http://127.0.0.1:8000").rstrip("/"),
            worker_token=os.environ.get("WORKER_TOKEN", ""),
            worker_id=worker_id,
            poll_interval_seconds=float(os.environ.get("POLL_INTERVAL_SECONDS", "5")),
            workspace_dir=workspace,
            log_level=os.environ.get("LOG_LEVEL", "INFO"),
        )
