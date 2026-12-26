from __future__ import annotations

import asyncio
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import CORS_ORIGINS, STORAGE_DIR, TEXTURES_DIR, ensure_storage_dirs
from app.database import Project, RenderJob, SessionLocal, TextureSet, init_db
from app.routers import assistant, assets, colab, hardware, projects, renders, textures
from app.services.hardware_monitor import get_local_hardware_snapshot
from app.services.pbr_generator import build_pbr_texture_set, generate_procedural_starter_albedo


def _seed_starter_workspace() -> None:
    """Seed lightweight sample projects and real procedural PBR textures on first launch."""
    db = SessionLocal()
    try:
        if db.query(Project).count() == 0:
            starters = [
                Project(
                    id=str(uuid.uuid4()),
                    name="Brutalist Courtyard Villa",
                    description="Hero dusk exterior archviz with board-formed concrete and glass pavilion.",
                    software="blender",
                    scene_filename="courtyard_villa_v4.blend",
                    file_format="blend",
                    file_size_bytes=48_200_000,
                    poly_count=1_280_000,
                    tags="archviz,exterior,cycles,t4",
                ),
                Project(
                    id=str(uuid.uuid4()),
                    name="Minimalist Penthouse Living",
                    description="SketchUp schematic exported to .obj for Colab T4 Cycles path tracing.",
                    software="sketchup",
                    scene_filename="penthouse_interior.skp",
                    file_format="skp",
                    file_size_bytes=22_400_000,
                    poly_count=640_000,
                    tags="interior,sketchup,obj-bridge",
                ),
                Project(
                    id=str(uuid.uuid4()),
                    name="Sculpted Atrium Lobby",
                    description="3ds Max + V-Ray .vrscene commercial lighting pass with OptiX denoiser.",
                    software="vray",
                    scene_filename="atrium_lobby.vrscene",
                    file_format="vrscene",
                    file_size_bytes=91_600_000,
                    poly_count=2_940_000,
                    tags="vray,3dsmax,commercial",
                ),
            ]
            db.add_all(starters)
            db.commit()

        if db.query(TextureSet).count() == 0:
            starter_mats = [
                ("concrete", "Board-Formed Concrete", "concrete"),
                ("oak", "Warm Architectural Oak", "wood"),
                ("travertine", "Honed Roman Travertine", "stone"),
                ("brushed_metal", "Anodized Dark Aluminum", "metal"),
            ]
            for style, title, cat in starter_mats:
                tex_id = str(uuid.uuid4())
                out_dir = TEXTURES_DIR / tex_id
                src = generate_procedural_starter_albedo(style, out_dir / "source.png", size=512)
                maps = build_pbr_texture_set(
                    source_image_path=src,
                    output_dir=out_dir,
                    slug=style,
                    resolution="1K",
                    seamless=True,
                    normal_strength=1.6,
                    roughness_contrast=1.18,
                )
                db.add(
                    TextureSet(
                        id=tex_id,
                        name=title,
                        category=cat,
                        resolution="1K",
                        seamless=True,
                        albedo_url=f"/storage/textures/{tex_id}/{maps['albedo'].name}",
                        normal_url=f"/storage/textures/{tex_id}/{maps['normal'].name}",
                        roughness_url=f"/storage/textures/{tex_id}/{maps['roughness'].name}",
                        height_url=f"/storage/textures/{tex_id}/{maps['height'].name}",
                        ao_url=f"/storage/textures/{tex_id}/{maps['ao'].name}",
                        pack_zip_url=f"/storage/textures/{tex_id}/{maps['zip'].name}",
                        folder_path=str(out_dir),
                    )
                )
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_storage_dirs()
    init_db()
    _seed_starter_workspace()
    yield


app = FastAPI(
    title="Antigravity 3D Studio API",
    version="1.0.0",
    description="Zero-cost local backend & Google Colab T4 hybrid render orchestrator.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ensure_storage_dirs()
app.mount("/storage", StaticFiles(directory=str(STORAGE_DIR)), name="storage")

app.include_router(hardware.router)
app.include_router(projects.router)
app.include_router(assets.router)
app.include_router(textures.router)
app.include_router(renders.router)
app.include_router(colab.router)
app.include_router(assistant.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "antigravity-3d-studio", "default_compute": "colab"}


@app.websocket("/ws/studio")
async def studio_websocket(websocket: WebSocket):
    """Push real-time local hardware metrics + active render queue progress every 1.5s."""
    await websocket.accept()
    try:
        while True:
            local = get_local_hardware_snapshot()
            db = SessionLocal()
            try:
                jobs = db.query(RenderJob).order_by(RenderJob.created_at.desc()).limit(25).all()
                job_payload = [
                    {
                        "id": j.id,
                        "job_name": j.job_name,
                        "status": j.status,
                        "progress": j.progress,
                        "eta_seconds": j.eta_seconds,
                        "compute_mode": j.compute_mode,
                        "output_url": j.output_url,
                        "current_frame": j.current_frame,
                        "frame_end": j.frame_end,
                    }
                    for j in jobs
                ]
            finally:
                db.close()

            await websocket.send_json({"type": "tick", "hardware": local, "jobs": job_payload})
            await asyncio.sleep(1.5)
    except WebSocketDisconnect:
        return
    except Exception:
        return
