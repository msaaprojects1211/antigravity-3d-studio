from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

from app.config import DB_PATH, ensure_storage_dirs

ensure_storage_dirs()

DATABASE_URL = f"sqlite:///{DB_PATH.as_posix()}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    future=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    software = Column(String(40), default="blender")  # blender | sketchup | 3dsmax | vray
    scene_filename = Column(String(255), default="")
    scene_path = Column(Text, default="")
    preview_url = Column(Text, default="")
    file_format = Column(String(20), default="glb")
    file_size_bytes = Column(Integer, default=0)
    poly_count = Column(Integer, default=0)
    tags = Column(String(255), default="archviz,studio")
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    render_jobs = relationship("RenderJob", back_populates="project", cascade="all, delete-orphan")


class Asset(Base):
    __tablename__ = "assets"

    id = Column(String(36), primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    category = Column(String(60), default="architecture")  # architecture | furniture | lighting | props | vegetation
    source_software = Column(String(40), default="blender")
    filename = Column(String(255), nullable=False)
    file_path = Column(Text, nullable=False)
    file_format = Column(String(20), nullable=False)
    file_size_bytes = Column(Integer, default=0)
    url = Column(Text, nullable=False)
    poly_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=utcnow)


class TextureSet(Base):
    __tablename__ = "texture_sets"

    id = Column(String(36), primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    category = Column(String(60), default="concrete")
    resolution = Column(String(20), default="2K")
    seamless = Column(Boolean, default=True)
    albedo_url = Column(Text, default="")
    normal_url = Column(Text, default="")
    roughness_url = Column(Text, default="")
    height_url = Column(Text, default="")
    ao_url = Column(Text, default="")
    pack_zip_url = Column(Text, default="")
    folder_path = Column(Text, nullable=False)
    tiling_x = Column(Float, default=1.0)
    tiling_y = Column(Float, default=1.0)
    normal_strength = Column(Float, default=1.5)
    roughness_contrast = Column(Float, default=1.15)
    created_at = Column(DateTime, default=utcnow)


class RenderJob(Base):
    __tablename__ = "render_jobs"

    id = Column(String(36), primary_key=True, index=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=True)
    job_name = Column(String(180), nullable=False)
    scene_filename = Column(String(255), default="")
    source_software = Column(String(40), default="blender")
    compute_mode = Column(String(20), default="colab")  # colab | local
    engine = Column(String(40), default="cycles")  # cycles | eevee | vray
    device = Column(String(40), default="OPTIX")  # OPTIX | CUDA | CPU | METAL
    denoiser = Column(String(40), default="OPTIX")  # OPTIX | OIDN | NONE
    use_denoiser = Column(Boolean, default=True)
    width = Column(Integer, default=1920)
    height = Column(Integer, default=1080)
    samples = Column(Integer, default=256)
    frame_start = Column(Integer, default=1)
    frame_end = Column(Integer, default=1)
    current_frame = Column(Integer, default=1)
    output_format = Column(String(16), default="PNG")
    status = Column(String(30), default="queued")  # queued | uploading | rendering | downloading | completed | failed | cancelled
    progress = Column(Float, default=0.0)
    eta_seconds = Column(Integer, default=0)
    output_url = Column(Text, default="")
    output_path = Column(Text, default="")
    preview_url = Column(Text, default="")
    remote_job_id = Column(String(80), default="")
    command_preview = Column(Text, default="")
    logs = Column(Text, default="")
    error_message = Column(Text, default="")
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    project = relationship("Project", back_populates="render_jobs")


class ColabNode(Base):
    __tablename__ = "colab_nodes"

    id = Column(String(36), primary_key=True, index=True)
    name = Column(String(120), default="Colab T4 Worker #1")
    tunnel_url = Column(Text, nullable=False)
    gpu_name = Column(String(120), default="NVIDIA Tesla T4")
    vram_total_mb = Column(Integer, default=15360)
    vram_used_mb = Column(Integer, default=0)
    gpu_util_pct = Column(Float, default=0.0)
    ram_total_gb = Column(Float, default=12.7)
    ram_used_gb = Column(Float, default=1.4)
    blender_version = Column(String(40), default="4.2.3 LTS")
    status = Column(String(30), default="offline")  # online | busy | offline
    auth_token = Column(String(128), default="")
    last_heartbeat = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
