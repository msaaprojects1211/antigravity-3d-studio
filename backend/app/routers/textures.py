from __future__ import annotations

import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import ALLOWED_IMAGE_EXTENSIONS, TEXTURES_DIR
from app.database import TextureSet, get_db
from app.schemas import TextureSetOut
from app.services.pbr_generator import build_pbr_texture_set, generate_procedural_starter_albedo

router = APIRouter(prefix="/api/textures", tags=["textures"])


@router.get("", response_model=list[TextureSetOut])
def list_textures(db: Session = Depends(get_db)):
    return db.query(TextureSet).order_by(TextureSet.created_at.desc()).all()


@router.post("/generate", response_model=TextureSetOut)
async def generate_pbr_from_albedo(
    name: str = Form(...),
    category: str = Form("surface"),
    resolution: str = Form("2K"),
    seamless: bool = Form(True),
    normal_strength: float = Form(1.6),
    roughness_contrast: float = Form(1.15),
    invert_roughness: bool = Form(True),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image '{ext}'. Allowed: {sorted(ALLOWED_IMAGE_EXTENSIONS)}",
        )
    tex_id = str(uuid.uuid4())
    slug = "".join(ch if ch.isalnum() else "_" for ch in name.lower()).strip("_") or "material"
    out_dir = TEXTURES_DIR / tex_id
    out_dir.mkdir(parents=True, exist_ok=True)
    src_path = out_dir / f"source{ext}"
    src_path.write_bytes(await file.read())

    try:
        maps = build_pbr_texture_set(
            source_image_path=src_path,
            output_dir=out_dir,
            slug=slug,
            resolution=resolution,
            seamless=seamless,
            normal_strength=normal_strength,
            roughness_contrast=roughness_contrast,
            invert_roughness=invert_roughness,
        )
    except Exception as exc:
        shutil.rmtree(out_dir, ignore_errors=True)
        raise HTTPException(status_code=400, detail=f"PBR generation failed: {exc}") from exc

    tex = TextureSet(
        id=tex_id,
        name=name.strip(),
        category=category.strip(),
        resolution=resolution.upper(),
        seamless=seamless,
        albedo_url=f"/storage/textures/{tex_id}/{maps['albedo'].name}",
        normal_url=f"/storage/textures/{tex_id}/{maps['normal'].name}",
        roughness_url=f"/storage/textures/{tex_id}/{maps['roughness'].name}",
        height_url=f"/storage/textures/{tex_id}/{maps['height'].name}",
        ao_url=f"/storage/textures/{tex_id}/{maps['ao'].name}",
        pack_zip_url=f"/storage/textures/{tex_id}/{maps['zip'].name}",
        folder_path=str(out_dir),
        normal_strength=normal_strength,
        roughness_contrast=roughness_contrast,
    )
    db.add(tex)
    db.commit()
    db.refresh(tex)
    return tex


@router.post("/procedural", response_model=TextureSetOut)
def create_procedural_material(
    style: str = Form("concrete"),
    name: str = Form("Architectural Concrete"),
    resolution: str = Form("1K"),
    db: Session = Depends(get_db),
):
    tex_id = str(uuid.uuid4())
    slug = "".join(ch if ch.isalnum() else "_" for ch in style.lower()).strip("_") or "concrete"
    out_dir = TEXTURES_DIR / tex_id
    out_dir.mkdir(parents=True, exist_ok=True)
    src = generate_procedural_starter_albedo(slug, out_dir / "source.png", size=512)
    maps = build_pbr_texture_set(
        source_image_path=src,
        output_dir=out_dir,
        slug=slug,
        resolution=resolution,
        seamless=True,
        normal_strength=1.7,
        roughness_contrast=1.18,
    )
    tex = TextureSet(
        id=tex_id,
        name=name.strip(),
        category=slug,
        resolution=resolution.upper(),
        seamless=True,
        albedo_url=f"/storage/textures/{tex_id}/{maps['albedo'].name}",
        normal_url=f"/storage/textures/{tex_id}/{maps['normal'].name}",
        roughness_url=f"/storage/textures/{tex_id}/{maps['roughness'].name}",
        height_url=f"/storage/textures/{tex_id}/{maps['height'].name}",
        ao_url=f"/storage/textures/{tex_id}/{maps['ao'].name}",
        pack_zip_url=f"/storage/textures/{tex_id}/{maps['zip'].name}",
        folder_path=str(out_dir),
    )
    db.add(tex)
    db.commit()
    db.refresh(tex)
    return tex


@router.delete("/{tex_id}")
def delete_texture(tex_id: str, db: Session = Depends(get_db)):
    tex = db.query(TextureSet).filter(TextureSet.id == tex_id).first()
    if not tex:
        raise HTTPException(status_code=404, detail="Texture set not found")
    folder = Path(tex.folder_path)
    if folder.exists():
        shutil.rmtree(folder, ignore_errors=True)
    db.delete(tex)
    db.commit()
    return {"deleted": True, "id": tex_id}
