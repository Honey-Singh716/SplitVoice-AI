"""Usage counters, storage quota, and migration smoke tests."""
import os
import subprocess
import sys
from pathlib import Path

import pytest

from app.core.config import get_settings
from app.models.user import User
from app.models.user_usage import UserUsage
from app.services import usage


def test_usage_counters(db_session):
    user = User(id="user-usage", email="u@x")
    db_session.add(user)
    db_session.commit()

    usage.record_job_created(db_session, user)
    usage.record_job_created(db_session, user)
    usage.record_job_completed(db_session, user.id, 30.0)
    db_session.commit()

    u = db_session.query(UserUsage).filter_by(user_id="user-usage").one()
    assert u.total_jobs == 2
    assert u.processed_seconds == 30.0


def test_storage_quota(db_session, monkeypatch):
    from app.services import storage as _  # noqa: F401
    user = User(id="user-quota", email="q@x")
    db_session.add(user)
    db_session.commit()

    settings = get_settings()
    monkeypatch.setattr(settings, "storage_quota_bytes_per_user", 1000)

    usage.get_or_create_usage(db_session, user).current_storage_bytes = 900
    db_session.commit()

    with pytest.raises(usage.QuotaExceeded):
        usage.check_storage_quota(db_session, user, 200)
    # exactly at limit is fine
    usage.check_storage_quota(db_session, user, 100)


def test_migration_upgrade_downgrade(tmp_path):
    """Alembic initial migration applies and reverses on a scratch SQLite DB."""
    backend_dir = Path(__file__).resolve().parents[1]
    db_file = tmp_path / "mig.db"
    env = dict(os.environ, DATABASE_URL=f"sqlite:///{db_file.as_posix()}")
    alembic = backend_dir / ".venv" / "Scripts" / "alembic.exe"
    if not alembic.exists():
        alembic = Path(sys.executable).parent / "alembic.exe"
    if not alembic.exists():
        pytest.skip("alembic CLI not found")

    up = subprocess.run([str(alembic), "upgrade", "head"], cwd=backend_dir,
                        env=env, capture_output=True, text=True, timeout=120, check=False)
    assert up.returncode == 0, up.stderr[-2000:]

    down = subprocess.run([str(alembic), "downgrade", "base"], cwd=backend_dir,
                          env=env, capture_output=True, text=True, timeout=120, check=False)
    assert down.returncode == 0, down.stderr[-2000:]
