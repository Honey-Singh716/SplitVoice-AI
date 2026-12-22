"""Test fixtures: isolated SQLite DB + header-based auth + mocked storage.

Auth model in tests: `get_current_user` is overridden by a dependency that
reads `X-Test-User` request header and resolves/creates that user row —
each TestClient instance is bound to one user via default headers, so
multi-user isolation tests behave like real separate sessions.
"""
from __future__ import annotations

import os
import sys
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi import Depends, HTTPException, Request
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("BACKEND_ENV", "test")

from app.core.security import get_current_user
from app.db.session import Base, get_db
from app.main import app
from app.models.user import User

TEST_HEADER = "X-Test-User"


@pytest.fixture()
def db_engine():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)


@pytest.fixture()
def db_session(db_engine) -> Generator[Session, None, None]:
    TestingSession = sessionmaker(bind=db_engine, autoflush=False, expire_on_commit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


def _override_get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    uid = request.headers.get(TEST_HEADER)
    if not uid:
        raise HTTPException(status_code=401, detail="Missing test auth header.")
    user = db.get(User, uid)
    if user is None:
        user = User(id=uid, email=f"{uid}@test.dev")
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


@pytest.fixture()
def client(db_engine) -> Generator[TestClient, None, None]:
    """Plain TestClient — no auth header => protected routes return 401."""
    TestingSession = sessionmaker(bind=db_engine, autoflush=False, expire_on_commit=False)

    def override_get_db():
        session = TestingSession()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = _override_get_current_user
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture()
def auth_client_factory(db_engine, client):
    """auth_client_factory(user_id) -> TestClient bound to that user."""
    TestingSession = sessionmaker(bind=db_engine, autoflush=False, expire_on_commit=False)

    def _factory(user_id: str = "user-1", email: str | None = None) -> TestClient:
        session = TestingSession()
        try:
            user = session.get(User, user_id)
            if user is None:
                user = User(id=user_id, email=email or f"{user_id}@test.dev")
                session.add(user)
                session.commit()
        finally:
            session.close()
        return TestClient(app, headers={TEST_HEADER: user_id})

    return _factory


@pytest.fixture()
def mock_storage(monkeypatch):
    """Fake Supabase storage — no network, deterministic URLs."""
    from app.services import storage

    monkeypatch.setattr(
        storage, "signed_upload_url",
        lambda bucket, path, expires_in=3600: f"https://storage.test/upload/{bucket}/{path}",
    )
    monkeypatch.setattr(
        storage, "signed_download_url",
        lambda bucket, path, expires_in=3600: f"https://storage.test/dl/{bucket}/{path}",
    )
    monkeypatch.setattr(storage, "object_exists", lambda bucket, prefix: True)
    monkeypatch.setattr(storage, "delete_object", lambda bucket, path: None)
    monkeypatch.setattr(storage, "delete_prefix", lambda bucket, prefix: None)
    return storage


@pytest.fixture(autouse=True)
def _reset_rate_limiter():
    from app.core.rate_limit import _limiter
    _limiter.reset()
    yield
    _limiter.reset()
