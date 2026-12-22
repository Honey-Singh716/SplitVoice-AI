"""Project CRUD + cross-user isolation tests."""


def _create(c, name="Mix"):
    return c.post("/api/v1/projects", json={"name": name, "description": "d"})


def test_project_crud(auth_client_factory):
    c = auth_client_factory("user-p1")
    res = _create(c)
    assert res.status_code == 201, res.text
    pid = res.json()["id"]

    res = c.get(f"/api/v1/projects/{pid}")
    assert res.status_code == 200
    assert res.json()["name"] == "Mix"

    res = c.patch(f"/api/v1/projects/{pid}", json={"name": "Renamed", "status": "archived"})
    assert res.status_code == 200
    assert res.json()["name"] == "Renamed"
    assert res.json()["status"] == "archived"

    res = c.get("/api/v1/projects")
    assert len(res.json()) == 1

    res = c.delete(f"/api/v1/projects/{pid}")
    assert res.status_code == 204
    assert c.get(f"/api/v1/projects/{pid}").status_code == 404


def test_project_validation(auth_client_factory):
    c = auth_client_factory("user-p2")
    assert c.post("/api/v1/projects", json={"name": ""}).status_code == 422
    assert c.post("/api/v1/projects", json={}).status_code == 422


def test_cross_user_isolation(auth_client_factory):
    alice = auth_client_factory("user-alice")
    bob = auth_client_factory("user-bob")

    pid = _create(alice, "Alice private").json()["id"]

    # Bob cannot see, read, update, or delete Alice's project.
    assert bob.get(f"/api/v1/projects/{pid}").status_code == 404
    assert bob.patch(f"/api/v1/projects/{pid}", json={"name": "hijack"}).status_code == 404
    assert bob.delete(f"/api/v1/projects/{pid}").status_code == 404

    # Bob's list contains only his own.
    _create(bob, "Bob project")
    names = [p["name"] for p in bob.get("/api/v1/projects").json()]
    assert names == ["Bob project"]
    assert alice.get(f"/api/v1/projects/{pid}").json()["name"] == "Alice private"


def test_projects_require_auth(client):
    assert client.get("/api/v1/projects").status_code in (401, 403)
    assert client.post("/api/v1/projects", json={"name": "x"}).status_code in (401, 403)
