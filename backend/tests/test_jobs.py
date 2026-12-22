"""Job creation, listing, cancellation, idempotency, limits, isolation."""

from app.models.audio_asset import AudioAsset


def _make_asset(session, user_id="user-j1", project_id=None) -> AudioAsset:
    a = AudioAsset(
        id=f"asset-{user_id}", user_id=user_id, project_id=project_id,
        filename="mix.wav", storage_path=f"{user_id}/assets/x/source.wav",
        file_size=1000, duration=60.0, kind="source",
    )
    session.add(a)
    session.commit()
    return a


def test_create_and_get_job(auth_client_factory, db_session):
    c = auth_client_factory("user-j1")
    _make_asset(db_session, "user-j1")

    res = c.post("/api/v1/jobs", json={
        "asset_id": "asset-user-j1",
        "processing_type": "speech_separation",
        "config": {"max_speakers": 3},
    })
    assert res.status_code == 201, res.text
    job = res.json()
    assert job["status"] == "pending"
    assert job["progress"] == 0.0
    assert job["config" if "config" in job else "processing_type"] == "speech_separation"

    res = c.get(f"/api/v1/jobs/{job['id']}")
    assert res.status_code == 200
    assert res.json()["status"] == "pending"


def test_job_asset_ownership(auth_client_factory, db_session):
    alice = auth_client_factory("user-alice-j")
    bob = auth_client_factory("user-bob-j")
    _make_asset(db_session, "user-alice-j")

    # Bob cannot create a job on Alice's asset.
    res = bob.post("/api/v1/jobs", json={"asset_id": "asset-user-alice-j"})
    assert res.status_code == 404

    res = alice.post("/api/v1/jobs", json={"asset_id": "asset-user-alice-j"})
    assert res.status_code == 201
    job_id = res.json()["id"]
    assert bob.get(f"/api/v1/jobs/{job_id}").status_code == 404
    assert bob.post(f"/api/v1/jobs/{job_id}/cancel").status_code == 404


def test_idempotency_key(auth_client_factory, db_session):
    c = auth_client_factory("user-idem")
    _make_asset(db_session, "user-idem")
    payload = {"asset_id": "asset-user-idem", "idempotency_key": "abc-123"}

    r1 = c.post("/api/v1/jobs", json=payload)
    r2 = c.post("/api/v1/jobs", json=payload)
    assert r1.status_code == 201 and r2.status_code == 201
    assert r1.json()["id"] == r2.json()["id"]

    # Header-based idempotency too
    r3 = c.post("/api/v1/jobs", json={"asset_id": "asset-user-idem"},
                headers={"Idempotency-Key": "hdr-1"})
    r4 = c.post("/api/v1/jobs", json={"asset_id": "asset-user-idem"},
                headers={"Idempotency-Key": "hdr-1"})
    assert r3.json()["id"] == r4.json()["id"]


def test_cancel_job(auth_client_factory, db_session):
    c = auth_client_factory("user-cancel")
    _make_asset(db_session, "user-cancel")
    job_id = c.post("/api/v1/jobs", json={"asset_id": "asset-user-cancel"}).json()["id"]

    res = c.post(f"/api/v1/jobs/{job_id}/cancel")
    assert res.status_code == 200
    assert res.json()["status"] == "cancelled"
    # second cancel -> 409
    assert c.post(f"/api/v1/jobs/{job_id}/cancel").status_code == 409


def test_active_job_limit(auth_client_factory, db_session):
    from app.core.config import get_settings
    c = auth_client_factory("user-limit")
    _make_asset(db_session, "user-limit")

    settings = get_settings()
    max_active = settings.max_active_jobs_per_user
    for _ in range(max_active):
        res = c.post("/api/v1/jobs", json={"asset_id": "asset-user-limit"})
        assert res.status_code == 201, res.text

    # One more -> 429 JOB_LIMIT_EXCEEDED
    res = c.post("/api/v1/jobs", json={"asset_id": "asset-user-limit"})
    assert res.status_code == 429
    assert res.json()["error"]["code"] == "JOB_LIMIT_EXCEEDED"


def test_list_jobs_scoped(auth_client_factory, db_session):
    alice = auth_client_factory("user-la")
    bob = auth_client_factory("user-lb")
    _make_asset(db_session, "user-la")
    _make_asset(db_session, "user-lb")
    alice.post("/api/v1/jobs", json={"asset_id": "asset-user-la"})
    bob.post("/api/v1/jobs", json={"asset_id": "asset-user-lb"})

    assert len(alice.get("/api/v1/jobs").json()) == 1
    assert len(bob.get("/api/v1/jobs").json()) == 1
    # status filter
    assert len(alice.get("/api/v1/jobs?status=pending").json()) == 1
    assert len(alice.get("/api/v1/jobs?status=completed").json()) == 0
