from fastapi import APIRouter

from app.api.v1 import health, jobs, uploads, worker

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router, tags=["health"])
api_router.include_router(jobs.router, tags=["jobs"])
api_router.include_router(uploads.router, tags=["uploads"])
api_router.include_router(worker.router, tags=["worker"])
