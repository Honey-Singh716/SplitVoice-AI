"""Worker protocol tests: claim -> progress -> complete/error lifecycle."""

from app.models.audio_asset import AudioAsset


def _setup_job(session, user_id="user-w1"):
    session.add(AudioAsset(
        id=f"asset-{user_id}", user_id=user_id, filename="m.wav",
        storage_path=f"{user_id}/assets/x/source.wav", file_size=100, kind="source",
    ))
    session.commit()
    return session


def _create_job(c, asset_id):
    return c.post("/api/v1/jobs", json={"asset_id": asset_id}).json()


def test_worker_full_flow(auth_client_factory, db_session, mock_storage):
    c = auth_client_factory("user-w1")
    _setup_job(db_session, "user-w1")
    job = _create_job(c, "asset-user-w1")

    # Worker claims next job (no token configured in tests = dev mode).
    res = c.get("/api/v1/worker/jobs/next", params={"worker_id": "w-test"})
    # NOTE: worker endpoints use require_worker, not user auth — but TestClient
    # dependency_overrides for get_current_user don't affect them. However the
    # request still goes through with no Bearer token, which is fine: worker
    # endpoints don't require user JWT.
    assert res.status_code == 200, res.text
    offer = res.json()["job"]
    assert offer["job_id"] == job["id"]
    assert offer["source"]["download_url"].startswith("https://storage.test/")
    assert len(offer["result_uploads"]) == 2  # default max_speakers=2

    # Second poll -> nothing pending
    assert c.get("/api/v1/worker/jobs/next", params={"worker_id": "w-test"}).json()["job"] is None

    # Progress
    res = c.post(f"/api/v1/worker/jobs/{job['id']}/progress",
                 params={"worker_id": "w-test"},
                 json={"stage": "separating", "percent": 0.5})
    assert res.status_code == 200
    assert c.get(f"/api/v1/jobs/{job['id']}").json()["progress"] == 0.5

    # Complete with real-looking track payloads
    res = c.post(f"/api/v1/worker/jobs/{job['id']}/complete",
                 params={"worker_id": "w-test"},
                 json={
                     "tracks": [
                         {"index": 0, "speaker_label": "Speaker 1",
                          "asset_path": "user-w1/jobs/x/track_0.wav",
                          "duration": 60.0, "sample_rate": 44100, "channels": 1},
                         {"index": 1, "speaker_label": "Speaker 2",
                          "asset_path": "user-w1/jobs/x/track_1.wav",
                          "duration": 60.0, "sample_rate": 44100, "channels": 1},
                     ],
                     "model_name": "test-model", "model_version": "0.0",
                     "device": "cpu", "processing_duration": 12.3,
                 })
    assert res.status_code == 200, res.text

    detail = c.get(f"/api/v1/jobs/{job['id']}").json()
    assert detail["status"] == "completed"
    assert detail["progress"] == 1.0
    assert len(detail["tracks"]) == 2
    assert detail["tracks"][0]["speaker_label"] == "Speaker 1"
    assert detail["model_runs"][0]["model_name"] == "test-model"

    # Idempotent re-complete
    res = c.post(f"/api/v1/worker/jobs/{job['id']}/complete",
                 params={"worker_id": "w-test"},
                 json={"tracks": [{"index": 0, "asset_path": "x"}]})
    # job is COMPLETED -> _claimed_job rejects with 409 (acceptable: no dupes)
    assert res.status_code in (200, 409)


def test_worker_error_retryable(auth_client_factory, db_session, mock_storage):
    c = auth_client_factory("user-w2")
    _setup_job(db_session, "user-w2")
    job = _create_job(c, "asset-user-w2")

    c.get("/api/v1/worker/jobs/next", params={"worker_id": "w"})
    res = c.post(f"/api/v1/worker/jobs/{job['id']}/error",
                 params={"worker_id": "w"},
                 json={"code": "OOM", "message": "out of memory", "retryable": True})
    assert res.status_code == 200
    # retryable -> back to pending, can be reclaimed
    assert c.get(f"/api/v1/jobs/{job['id']}").json()["status"] == "pending"

    c.get("/api/v1/worker/jobs/next", params={"worker_id": "w"})
    res = c.post(f"/api/v1/worker/jobs/{job['id']}/error",
                 params={"worker_id": "w"},
                 json={"code": "BAD", "message": "fatal", "retryable": False})
    assert res.status_code == 200
    detail = c.get(f"/api/v1/jobs/{job['id']}").json()
    assert detail["status"] == "failed"
    assert detail["error_code"] == "BAD"


def test_worker_cannot_touch_other_jobs(auth_client_factory, db_session, mock_storage):
    c = auth_client_factory("user-w3")
    _setup_job(db_session, "user-w3")
    job = _create_job(c, "asset-user-w3")

    c.get("/api/v1/worker/jobs/next", params={"worker_id": "worker-A"})
    # Different worker id cannot report on it
    res = c.post(f"/api/v1/worker/jobs/{job['id']}/progress",
                 params={"worker_id": "worker-B"},
                 json={"stage": "x", "percent": 0.1})
    assert res.status_code == 409


def test_worker_requires_token_when_configured(client, db_session, monkeypatch):
    """When WORKER_TOKEN is set, missing/wrong token -> 401."""
    from app.core.config import get_settings
    settings = get_settings()
    monkeypatch.setattr(settings, "worker_token", "secret-tok")
    # worker endpoints don't need user auth; no token -> 401
    res = client.get("/api/v1/worker/jobs/next", params={"worker_id": "w"})
    assert res.status_code == 401
    res = client.get("/api/v1/worker/jobs/next",
                     params={"worker_id": "w"},
                     headers={"X-Worker-Token": "wrong"})
    assert res.status_code == 401
    res = client.get("/api/v1/worker/jobs/next",
                     params={"worker_id": "w"},
                     headers={"X-Worker-Token": "secret-tok"})
    assert res.status_code == 200
