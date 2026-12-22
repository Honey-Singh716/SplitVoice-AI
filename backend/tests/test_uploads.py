"""Upload init/complete validation + storage-mocked flow tests."""
import pytest  # noqa: F401  (fixtures come from conftest)


def _init(c, **over):
    body = {"filename": "mix.wav", "mime_type": "audio/wav", "file_size": 1024}
    body.update(over)
    return c.post("/api/v1/uploads/init", json=body)


def test_upload_init_success(auth_client_factory, mock_storage):
    c = auth_client_factory("user-up1")
    res = _init(c)
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["asset_id"]
    assert body["upload_url"].startswith("https://storage.test/")
    assert body["storage_path"].endswith("source.wav")


def test_upload_init_validation(auth_client_factory, mock_storage):
    c = auth_client_factory("user-up2")
    # bad extension
    assert _init(c, filename="evil.exe").status_code == 422
    # no extension
    assert _init(c, filename="noext").status_code == 422
    # bad mime
    assert _init(c, mime_type="text/html").status_code == 422
    # too big (default cap 500MB)
    assert _init(c, file_size=600 * 1024 * 1024).status_code == 413
    # path traversal attempt is sanitized into storage path
    res = _init(c, filename="../../etc/passwd.wav")
    assert res.status_code == 201
    assert ".." not in res.json()["storage_path"]


def test_upload_init_project_ownership(auth_client_factory, mock_storage, db_session):
    from app.models.project import Project

    alice = auth_client_factory("user-alice-up")
    bob = auth_client_factory("user-bob-up")
    p = Project(user_id="user-alice-up", name="P")
    db_session.add(p)
    db_session.commit()

    # Alice can attach to her project; Bob gets 404 (no existence leak).
    assert _init(alice, project_id=p.id).status_code == 201
    assert _init(bob, project_id=p.id).status_code == 404


def test_upload_complete_and_get(auth_client_factory, mock_storage, monkeypatch):
    import httpx

    c = auth_client_factory("user-up3")
    asset_id = _init(c).json()["asset_id"]

    # Fake the download + ffprobe: stream yields bytes, probe returns metadata.
    class FakeStream:
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def raise_for_status(self): pass
        def iter_bytes(self, n):
            yield b"RIFFfake"

    monkeypatch.setattr(httpx, "stream", lambda *a, **k: FakeStream())
    from app.api.v1 import uploads as uploads_mod
    monkeypatch.setattr(uploads_mod.audio_probe, "probe_file",
                        lambda p: uploads_mod.audio_probe.AudioProbe(
                            duration=12.5, sample_rate=44100, channels=2))

    res = c.post(f"/api/v1/uploads/{asset_id}/complete")
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["duration"] == 12.5
    assert body["sample_rate"] == 44100

    # GET returns a signed URL
    res = c.get(f"/api/v1/assets/{asset_id}")
    assert res.status_code == 200
    assert res.json()["download_url"].startswith("https://storage.test/")

    # Other user cannot see it
    bob = auth_client_factory("user-bob-up3")
    assert bob.get(f"/api/v1/assets/{asset_id}").status_code == 404


def test_upload_requires_auth(client):
    assert client.post("/api/v1/uploads/init", json={
        "filename": "a.wav", "file_size": 10}).status_code in (401, 403)
