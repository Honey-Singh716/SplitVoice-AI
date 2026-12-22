"""VoiceSplit AI backend entrypoint."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import get_settings
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging
from app.db.session import Base, engine
import app.models  # noqa: F401  # register all ORM tables

settings = get_settings()
configure_logging()

# Ensure tables exist in local dev (SQLite) without requiring manual migrations.
if not settings.is_production:
    Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="VoiceSplit AI API",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-Worker-Token"],
)

register_exception_handlers(app)
app.include_router(api_router)


@app.get("/health", include_in_schema=False)
def root_health() -> dict:
    return {"status": "ok"}
