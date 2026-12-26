from __future__ import annotations

import asyncio
import shutil
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import RENDERS_DIR
from app.database import Project, RenderJob, get_db
from app.schemas import RenderJobCreate, RenderJobOut
from app.services.render_engine import cancel_render_job, dispatch_render_job

router = APIRouter(prefix="/api/renders", tags=["renders"])


@router.get("", response_model=list[RenderJobOut])
def list_render_jobs(db: Session = Depends(get_db)):
    return db.query(RenderJob).order_by(RenderJob.created_at.desc()).all()


@router.get("/{job_id}", response_model=RenderJobOut)
def get_render_job(job_id: str, db: Session = Depends(get_db)):
    job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Render job not found")
    return job


@router.post("", response_model=RenderJobOut)
async def create_render_job(payload: RenderJobCreate, db: Session = Depends(get_db)):
    scene_path = ""
    scene_filename = payload.scene_filename
    if payload.project_id:
        project = db.query(Project).filter(Project.id == payload.project_id).first()
        if project:
            scene_path = project.scene_path or ""
            scene_filename = scene_filename or project.scene_filename

    job_id = str(uuid.uuid4())
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    mode_label = "Google Colab T4 GPU" if payload.compute_mode == "colab" else "Local Workstation CLI"
    job = RenderJob(
        id=job_id,
        project_id=payload.project_id,
        job_name=payload.job_name.strip(),
        scene_filename=scene_filename or "scene.blend",
        source_software=payload.source_software,
        compute_mode=payload.compute_mode,
        engine=payload.engine,
        device=payload.device,
        denoiser=payload.denoiser,
        use_denoiser=payload.use_denoiser,
        width=payload.width,
        height=payload.height,
        samples=payload.samples,
        frame_start=payload.frame_start,
        frame_end=max(payload.frame_start, payload.frame_end),
        current_frame=payload.frame_start,
        output_format=payload.output_format,
        status="queued",
        progress=2.0,
        logs=f"[{ts}] Queued on {mode_label} ({payload.engine.upper()} | {payload.width}x{payload.height} | {payload.samples} spp)\n",
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    asyncio.create_task(dispatch_render_job(job.id, scene_file_path=scene_path))
    return job


@router.post("/{job_id}/cancel")
def cancel_job(job_id: str, db: Session = Depends(get_db)):
    job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Render job not found")
    cancel_render_job(job_id)
    if job.status in {"queued", "uploading", "rendering"}:
        job.status = "cancelled"
        db.commit()
    return {"cancelled": True, "id": job_id}


@router.delete("/{job_id}")
def delete_job(job_id: str, db: Session = Depends(get_db)):
    job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Render job not found")
    folder = RENDERS_DIR / job_id
    if folder.exists():
        shutil.rmtree(folder, ignore_errors=True)
    db.delete(job)
    db.commit()
    return {"deleted": True, "id": job_id}
