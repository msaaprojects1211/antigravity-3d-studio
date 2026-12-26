from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import ALLOWED_MODEL_EXTENSIONS, ASSETS_DIR
from app.database import Asset, get_db
from app.schemas import AssetOut

router = APIRouter(prefix="/api/assets", tags=["assets"])


@router.get("", response_model=list[AssetOut])
def list_assets(db: Session = Depends(get_db)):
    return db.query(Asset).order_by(Asset.created_at.desc()).all()


@router.post("/upload", response_model=AssetOut)
async def upload_asset(
    name: str = Form(""),
    category: str = Form("architecture"),
    source_software: str = Form("blender"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_MODEL_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Preview library accepts {sorted(ALLOWED_MODEL_EXTENSIONS)}. For .blend/.skp/.max/.vrscene, upload as a Project Scene.",
        )
    asset_id = str(uuid.uuid4())
    safe_name = Path(file.filename or f"asset{ext}").name.replace(" ", "_")
    dest_dir = ASSETS_DIR / asset_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / safe_name

    content = await file.read()
    dest_path.write_bytes(content)

    asset = Asset(
        id=asset_id,
        name=name.strip() or Path(safe_name).stem.replace("_", " ").title(),
        category=category,
        source_software=source_software,
        filename=safe_name,
        file_path=str(dest_path),
        file_format=ext.lstrip("."),
        file_size_bytes=len(content),
        url=f"/storage/assets/{asset_id}/{safe_name}",
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return asset


@router.delete("/{asset_id}")
def delete_asset(asset_id: str, db: Session = Depends(get_db)):
    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    p = Path(asset.file_path)
    if p.exists():
        p.unlink(missing_ok=True)
    if p.parent.exists() and p.parent.parent == ASSETS_DIR:
        try:
            p.parent.rmdir()
        except OSError:
            pass
    db.delete(asset)
    db.commit()
    return {"deleted": True, "id": asset_id}
