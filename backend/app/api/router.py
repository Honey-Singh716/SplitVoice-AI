from fastapi import APIRouter

from app.api.v1 import auth, billing, health, jobs, projects, tracks, uploads, usage, worker

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, tags=["auth"])
api_router.include_router(usage.router, tags=["usage"])
api_router.include_router(projects.router, tags=["projects"])
api_router.include_router(uploads.router, tags=["uploads"])
api_router.include_router(jobs.router, tags=["jobs"])
api_router.include_router(tracks.router, tags=["tracks"])
api_router.include_router(worker.router, tags=["worker"])
api_router.include_router(billing.router)
