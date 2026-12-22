"""Project CRUD — all queries scoped by the authenticated user_id.

Ownership is NEVER taken from request input; `user.id` comes from the
verified JWT via get_current_user.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.project import Project, ProjectStatus
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectOut, ProjectUpdate

router = APIRouter()


def _get_owned(db: Session, project_id: str, user: User) -> Project:
    project = db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user.id)
    )
    if project is None:
        # 404 (not 403) — do not leak existence of other users' projects.
        raise HTTPException(status_code=404, detail="Project not found.")
    return project


@router.post("/projects", response_model=ProjectOut, status_code=201)
def create_project(
    body: ProjectCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Project:
    project = Project(user_id=user.id, name=body.name.strip(), description=body.description)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Project]:
    stmt = (
        select(Project)
        .where(Project.user_id == user.id)
        .order_by(Project.updated_at.desc())
    )
    return list(db.scalars(stmt))


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Project:
    return _get_owned(db, project_id, user)


@router.patch("/projects/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: str,
    body: ProjectUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Project:
    project = _get_owned(db, project_id, user)
    data = body.model_dump(exclude_unset=True)
    if "name" in data and data["name"] is not None:
        project.name = data["name"].strip()
    if "description" in data:
        project.description = data["description"]
    if "status" in data and data["status"] is not None:
        project.status = ProjectStatus(data["status"])
    db.commit()
    db.refresh(project)
    return project


@router.delete("/projects/{project_id}", status_code=204)
def delete_project(
    project_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    project = _get_owned(db, project_id, user)
    # Cascade deletes assets/jobs/tracks rows. Storage objects are cleaned
    # best-effort below.
    from app.core.config import get_settings
    from app.services import storage

    settings = get_settings()
    for asset in project.assets:
        storage.delete_object(settings.storage_bucket_uploads, asset.storage_path)
    for job in project.jobs:
        for track in job.tracks:
            storage.delete_object(settings.storage_bucket_results, track.asset_path)
    db.delete(project)
    db.commit()
