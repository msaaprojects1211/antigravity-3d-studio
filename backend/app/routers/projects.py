from __future__ import annotations

import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import ALLOWED_MODEL_EXTENSIONS, ALLOWED_SCENE_EXTENSIONS, PROJECTS_DIR
from app.database import Project, get_db
from app.schemas import ProjectCreate, ProjectOut

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db)):
    return db.query(Project).order_by(Project.updated_at.desc()).all()


@router.post("", response_model=ProjectOut)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)):
    project = Project(
        id=str(uuid.uuid4()),
        name=payload.name.strip(),
        description=payload.description.strip(),
        software=payload.software,
        tags=payload.tags.strip(),
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.post("/upload", response_model=ProjectOut)
async def upload_project_scene(
    name: str = Form(...),
    software: str = Form("blender"),
    description: str = Form(""),
    tags: str = Form("archviz,imported"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_SCENE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format '{ext}'. Allowed: {sorted(ALLOWED_SCENE_EXTENSIONS)}",
        )
    project_id = str(uuid.uuid4())
    dest_dir = PROJECTS_DIR / project_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    safe_name = Path(file.filename or f"scene{ext}").name.replace(" ", "_")
    dest_path = dest_dir / safe_name

    content = await file.read()
    dest_path.write_bytes(content)

    preview_url = f"/storage/projects/{project_id}/{safe_name}" if ext in ALLOWED_MODEL_EXTENSIONS else ""
    inferred_software = software
    if ext == ".skp":
        inferred_software = "sketchup"
    elif ext == ".max":
        inferred_software = "3dsmax"
    elif ext == ".vrscene":
        inferred_software = "vray"
    elif ext == ".blend":
        inferred_software = "blender"

    project = Project(
        id=project_id,
        name=name.strip() or Path(safe_name).stem,
        description=description.strip(),
        software=inferred_software,
        scene_filename=safe_name,
        scene_path=str(dest_path),
        preview_url=preview_url,
        file_format=ext.lstrip("."),
        file_size_bytes=len(content),
        tags=tags,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}")
def delete_project(project_id: str, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    folder = PROJECTS_DIR / project_id
    if folder.exists():
        shutil.rmtree(folder, ignore_errors=True)
    db.delete(project)
    db.commit()
    return {"deleted": True, "id": project_id}
