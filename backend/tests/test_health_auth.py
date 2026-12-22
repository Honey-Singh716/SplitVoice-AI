"""Health, config, and auth endpoint tests."""


def test_health_root(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_health_v1(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_config_public(client):
    res = client.get("/api/v1/config")
    assert res.status_code == 200
    body = res.json()
    assert "features" in body and "limits" in body
    # Must not leak secrets.
    assert "service_role" not in res.text.lower()
    assert "jwt_secret" not in res.text.lower()


def test_me_requires_auth(client):
    res = client.get("/api/v1/me")
    assert res.status_code in (401, 403)


def test_me_returns_user(auth_client_factory):
    c = auth_client_factory("user-auth-1", email="a@b.c")
    res = c.get("/api/v1/me")
    assert res.status_code == 200
    body = res.json()
    assert body["id"] == "user-auth-1"
    assert body["email"] == "a@b.c"
