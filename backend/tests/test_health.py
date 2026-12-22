"""Smoke tests that don't need Supabase or a live DB."""
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"


def test_jobs_requires_auth():
    res = client.get("/api/v1/jobs")
    assert res.status_code in (401, 403)
