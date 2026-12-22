"""Global exception handling + sanitized error responses.

Contract: { "error": { "code": "...", "message": "...", "details": {} } }
Internal stack traces are NEVER exposed to clients; they are logged server-side.
"""
from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger(__name__)


def _error(code: str, message: str, status_code: int, details: dict | None = None) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message, "details": details or {}}},
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def http_exc_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        # Map common statuses to stable codes; keep FastAPI's detail message
        # (it is authored by us, not a stack trace).
        code = {
            400: "BAD_REQUEST", 401: "UNAUTHENTICATED", 403: "FORBIDDEN",
            404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED", 409: "CONFLICT",
            413: "PAYLOAD_TOO_LARGE", 422: "VALIDATION_ERROR", 429: "RATE_LIMITED",
        }.get(exc.status_code, "HTTP_ERROR")
        detail = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return _error(code, detail, exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_exc_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        # Return field-level errors but never echo raw internals.
        fields = [
            {"field": ".".join(str(p) for p in e.get("loc", [])), "msg": e.get("msg", "invalid")}
            for e in exc.errors()[:20]
        ]
        return _error("VALIDATION_ERROR", "Request validation failed.", 422, {"fields": fields})

    @app.exception_handler(Exception)
    async def unhandled_exc_handler(request: Request, exc: Exception) -> JSONResponse:
        log.exception("unhandled error on %s %s", request.method, request.url.path)
        return _error("INTERNAL_ERROR", "An unexpected error occurred.", 500)

    # Domain exceptions -> stable HTTP codes (imported lazily to avoid cycles).
    from app.services.usage import JobLimitExceeded, QuotaExceeded

    @app.exception_handler(QuotaExceeded)
    async def quota_exc_handler(request: Request, exc: QuotaExceeded) -> JSONResponse:
        return _error("QUOTA_EXCEEDED", str(exc), 413)

    @app.exception_handler(JobLimitExceeded)
    async def joblimit_exc_handler(request: Request, exc: JobLimitExceeded) -> JSONResponse:
        return _error("JOB_LIMIT_EXCEEDED", str(exc), 429)
