from __future__ import annotations

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    description: str = ""
    software: Literal["blender", "sketchup", "3dsmax", "vray"] = "blender"
    tags: str = "archviz,studio"


class ProjectOut(BaseModel):
    id: str
    name: str
    description: str
    software: str
    scene_filename: str
    preview_url: str
    file_format: str
    file_size_bytes: int
    poly_count: int
    tags: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class AssetOut(BaseModel):
    id: str
    name: str
    category: str
    source_software: str
    filename: str
    file_format: str
    file_size_bytes: int
    url: str
    poly_count: int
    created_at: datetime

    class Config:
        from_attributes = True


class TextureSetOut(BaseModel):
    id: str
    name: str
    category: str
    resolution: str
    seamless: bool
    albedo_url: str
    normal_url: str
    roughness_url: str
    height_url: str
    ao_url: str
    pack_zip_url: str
    tiling_x: float
    tiling_y: float
    normal_strength: float
    roughness_contrast: float
    created_at: datetime

    class Config:
        from_attributes = True


class RenderJobCreate(BaseModel):
    project_id: str | None = None
    job_name: str = Field(..., min_length=1, max_length=180)
    scene_filename: str = ""
    source_software: Literal["blender", "sketchup", "3dsmax", "vray"] = "blender"
    compute_mode: Literal["colab", "local"] = "colab"
    engine: Literal["cycles", "eevee", "vray"] = "cycles"
    device: Literal["OPTIX", "CUDA", "CPU", "METAL"] = "OPTIX"
    denoiser: Literal["OPTIX", "OIDN", "NONE"] = "OPTIX"
    use_denoiser: bool = True
    width: int = Field(default=1920, ge=256, le=7680)
    height: int = Field(default=1080, ge=256, le=4320)
    samples: int = Field(default=256, ge=8, le=8192)
    frame_start: int = Field(default=1, ge=1)
    frame_end: int = Field(default=1, ge=1)
    output_format: Literal["PNG", "OPEN_EXR", "JPEG", "TIFF"] = "PNG"


class RenderJobOut(BaseModel):
    id: str
    project_id: str | None
    job_name: str
    scene_filename: str
    source_software: str
    compute_mode: str
    engine: str
    device: str
    denoiser: str
    use_denoiser: bool
    width: int
    height: int
    samples: int
    frame_start: int
    frame_end: int
    current_frame: int
    output_format: str
    status: str
    progress: float
    eta_seconds: int
    output_url: str
    preview_url: str
    remote_job_id: str
    command_preview: str
    logs: str
    error_message: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ColabNodeRegister(BaseModel):
    name: str = "Colab T4 Worker #1"
    tunnel_url: str = Field(..., min_length=8)
    auth_token: str = ""


class ColabNodeOut(BaseModel):
    id: str
    name: str
    tunnel_url: str
    gpu_name: str
    vram_total_mb: int
    vram_used_mb: int
    gpu_util_pct: float
    ram_total_gb: float
    ram_used_gb: float
    blender_version: str
    status: str
    last_heartbeat: datetime | None
    created_at: datetime

    class Config:
        from_attributes = True


class AssistantPromptRequest(BaseModel):
    prompt: str = Field(..., min_length=2, max_length=2000)
    software: Literal["blender", "sketchup", "3dsmax", "vray"] = "blender"
    compute_mode: Literal["colab", "local"] = "colab"
    scene_filename: str = "scene.blend"
