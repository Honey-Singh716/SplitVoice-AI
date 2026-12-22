"""Track rename/delete and job export endpoint tests."""

from app.models.audio_asset import AudioAsset


def _complete_job(c, session, user_id="user-t1"):
    session.add(AudioAsset(
        id=f"asset-{user_id}", user_id=user_id, filename="m.wav",
        storage_path=f"{user_id}/assets/x/source.wav", file_size=100, kind="source",
    ))
    session.commit()
    job = c.post("/api/v1/jobs", json={"asset_id": f"asset-{user_id}"}).json()
    c.get("/api/v1/worker/jobs/next", params={"worker_id": "w"})
    res = c.post(f"/api/v1/worker/jobs/{job['id']}/complete",
                 params={"worker_id": "w"},
                 json={"tracks": [
                     {"index": 0, "speaker_label": "Speaker 1",
                      "asset_path": f"{user_id}/jobs/x/track_0.wav",
                      "duration": 10.0, "sample_rate": 44100, "channels": 1},
                     {"index": 1, "speaker_label": "Speaker 2",
                      "asset_path": f"{user_id}/jobs/x/track_1.wav",
                      "duration": 10.0, "sample_rate": 44100, "channels": 1},
                 ], "model_name": "m"})
    assert res.status_code == 200, res.text
    return c.get(f"/api/v1/jobs/{job['id']}").json()


def test_rename_track(auth_client_factory, db_session, mock_storage):
    c = auth_client_factory("user-t1")
    job = _complete_job(c, db_session, "user-t1")
    track = job["tracks"][0]

    res = c.patch(f"/api/v1/tracks/{track['id']}", json={"track_name": "Narrator"})
    assert res.status_code == 200, res.text
    assert res.json()["track_name"] == "Narrator"

    # reflected in job detail
    detail = c.get(f"/api/v1/jobs/{job['id']}").json()
    assert detail["tracks"][0]["track_name"] == "Narrator"


def test_rename_track_cross_user_denied(auth_client_factory, db_session, mock_storage):
    alice = auth_client_factory("user-alice-t")
    bob = auth_client_factory("user-bob-t")
    job = _complete_job(alice, db_session, "user-alice-t")
    track_id = job["tracks"][0]["id"]

    assert bob.patch(f"/api/v1/tracks/{track_id}", json={"track_name": "x"}).status_code == 404
    assert bob.delete(f"/api/v1/tracks/{track_id}").status_code == 404


def test_delete_track(auth_client_factory, db_session, mock_storage):
    c = auth_client_factory("user-t2")
    job = _complete_job(c, db_session, "user-t2")
    track_id = job["tracks"][0]["id"]

    res = c.delete(f"/api/v1/tracks/{track_id}")
    assert res.status_code == 204
    detail = c.get(f"/api/v1/jobs/{job['id']}").json()
    assert len(detail["tracks"]) == 1


def test_export_requires_completed(auth_client_factory, db_session, mock_storage):
    c = auth_client_factory("user-t3")
    db_session.add(AudioAsset(
        id="asset-user-t3", user_id="user-t3", filename="m.wav",
        storage_path="user-t3/assets/x/source.wav", file_size=1, kind="source",
    ))
    db_session.commit()
    job = c.post("/api/v1/jobs", json={"asset_id": "asset-user-t3"}).json()
    res = c.post(f"/api/v1/jobs/{job['id']}/export", json={"format": "wav"})
    assert res.status_code == 409


def test_export_no_ffmpeg_is_503(auth_client_factory, db_session, mock_storage, monkeypatch):
    c = auth_client_factory("user-t4")
    job = _complete_job(c, db_session, "user-t4")
    from app.services import export as export_service
    monkeypatch.setattr(export_service, "ffmpeg_available", lambda: False)
    res = c.post(f"/api/v1/jobs/{job['id']}/export", json={"format": "wav"})
    assert res.status_code == 503
