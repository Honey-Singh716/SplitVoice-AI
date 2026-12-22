"""Supabase JWT verification + current-user resolution.

Identity model: Supabase Auth issues the JWT; `sub` is the authoritative user
id. We mirror it into a local `users` row on first sight so FKs work. A
user-supplied id in a request body/query is NEVER trusted for ownership —
ownership always comes from the verified token claims.
"""
from __future__ import annotations

import logging

import httpx
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.models.user import User

log = logging.getLogger(__name__)

_bearer = HTTPBearer(auto_error=True)
_jwks_client: PyJWKClient | None = None


def _get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        settings = get_settings()
        _jwks_client = PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json")
    return _jwks_client


def verify_supabase_jwt(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
) -> dict:
    """Return decoded JWT claims or raise 401."""
    settings = get_settings()
    token = credentials.credentials
    try:
        if settings.supabase_url:
            signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=["ES256", "RS256", "EdDSA", "HS256"],
                audience="authenticated",
            )
        elif settings.supabase_jwt_secret:
            claims = jwt.decode(
                token, settings.supabase_jwt_secret, algorithms=["HS256"],
                audience="authenticated",
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Auth is not configured on this backend.",
            )
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired token.") from exc
    except httpx.HTTPError as exc:
        log.error("auth provider unreachable: %s", exc)
        raise HTTPException(status_code=503, detail="Auth provider unavailable.") from exc
    return claims


def get_current_user(
    claims: dict = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the verified JWT subject to a local users row (upsert)."""
    sub = claims.get("sub")
    if not sub:
        raise HTTPException(status_code=401, detail="Token missing subject.")
    user = db.scalar(select(User).where(User.id == sub))
    if user is None:
        user = User(id=sub, email=claims.get("email"))
        db.add(user)
        db.commit()
        db.refresh(user)
    elif claims.get("email") and user.email != claims["email"]:
        user.email = claims["email"]
        db.commit()
    return user


def get_current_user_id(user: User = Depends(get_current_user)) -> str:
    return user.id
