from __future__ import annotations

import uuid
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.config import COLAB_NOTEBOOK_PATH
from app.database import ColabNode, get_db
from app.schemas import ColabNodeOut, ColabNodeRegister

router = APIRouter(prefix="/api/colab", tags=["colab"])


@router.get("/nodes", response_model=list[ColabNodeOut])
def list_colab_nodes(db: Session = Depends(get_db)):
    return db.query(ColabNode).order_by(ColabNode.created_at.desc()).all()


@router.post("/nodes", response_model=ColabNodeOut)
async def register_colab_node(payload: ColabNodeRegister, db: Session = Depends(get_db)):
    clean_url = payload.tunnel_url.strip().rstrip("/")
    node = db.query(ColabNode).filter(ColabNode.tunnel_url == clean_url).first()
    if not node:
        node = ColabNode(
            id=str(uuid.uuid4()),
            name=payload.name.strip() or "Colab T4 Worker #1",
            tunnel_url=clean_url,
            auth_token=payload.auth_token.strip(),
        )
        db.add(node)
    else:
        node.name = payload.name.strip() or node.name
        node.auth_token = payload.auth_token.strip()

    # Probe remote node telemetry safely
    try:
        headers = {"Authorization": f"Bearer {node.auth_token}"} if node.auth_token else {}
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(f"{clean_url}/telemetry", headers=headers)
            if resp.status_code == 200:
                info = resp.json()
                node.gpu_name = info.get("gpu_name", node.gpu_name)
                node.vram_total_mb = int(info.get("vram_total_mb", 15360))
                node.vram_used_mb = int(info.get("vram_used_mb", 0))
                node.gpu_util_pct = float(info.get("gpu_util_pct", 0.0))
                node.ram_total_gb = float(info.get("ram_total_gb", 12.7))
                node.ram_used_gb = float(info.get("ram_used_gb", 1.2))
                node.blender_version = info.get("blender_version", "4.2.3 LTS")
                node.status = info.get("status", "online")
                node.last_heartbeat = datetime.now(timezone.utc)
            else:
                node.status = "offline"
    except Exception:
        node.status = "offline"

    db.commit()
    db.refresh(node)
    return node


@router.post("/nodes/{node_id}/ping", response_model=ColabNodeOut)
async def ping_colab_node(node_id: str, db: Session = Depends(get_db)):
    node = db.query(ColabNode).filter(ColabNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Colab node not found")
    try:
        headers = {"Authorization": f"Bearer {node.auth_token}"} if node.auth_token else {}
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(f"{node.tunnel_url.rstrip('/')}/telemetry", headers=headers)
            if resp.status_code == 200:
                info = resp.json()
                node.gpu_name = info.get("gpu_name", node.gpu_name)
                node.vram_total_mb = int(info.get("vram_total_mb", 15360))
                node.vram_used_mb = int(info.get("vram_used_mb", 0))
                node.gpu_util_pct = float(info.get("gpu_util_pct", 0.0))
                node.ram_total_gb = float(info.get("ram_total_gb", 12.7))
                node.ram_used_gb = float(info.get("ram_used_gb", 0.0))
                node.blender_version = info.get("blender_version", node.blender_version)
                node.status = info.get("status", "online")
                node.last_heartbeat = datetime.now(timezone.utc)
            else:
                node.status = "offline"
    except Exception:
        node.status = "offline"
    db.commit()
    db.refresh(node)
    return node


@router.delete("/nodes/{node_id}")
def delete_colab_node(node_id: str, db: Session = Depends(get_db)):
    node = db.query(ColabNode).filter(ColabNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Colab node not found")
    db.delete(node)
    db.commit()
    return {"deleted": True, "id": node_id}


@router.get("/notebook/download")
def download_colab_notebook():
    if not COLAB_NOTEBOOK_PATH.exists():
        raise HTTPException(status_code=404, detail="Colab_Render_Node.ipynb not found")
    return FileResponse(
        path=str(COLAB_NOTEBOOK_PATH),
        filename="Colab_Render_Node.ipynb",
        media_type="application/x-ipynb+json",
    )


@router.get("/cli-commands")
def get_colab_cli_commands():
    return {
        "provision": "colab new --gpu T4",
        "upload_blend": "colab upload scene.blend /content/studio/scene.blend",
        "render_headless": "colab run \"blender --background /content/studio/scene.blend --render-output /content/out/frame_ --cycles-device OPTIX -f 1\"",
        "download_output": "colab download /content/out/frame_0001.png ./renders/frame_0001.png",
        "stop_runtime": "colab stop",
        "sketchup_note": "SketchUp (.skp) does not run natively on Linux/Colab. Export to .obj or .fbx first, then render via headless Blender on the Colab T4 GPU.",
        "vray_note": "For .vrscene files, mount V-Ray Standalone Linux inside Colab or convert materials to Principled BSDF for Cycles GPU rendering.",
    }
