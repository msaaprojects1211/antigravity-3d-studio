export type SoftwareType = "blender" | "sketchup" | "3dsmax" | "vray";
export type ComputeMode = "colab" | "local";
export type RenderEngine = "cycles" | "eevee" | "vray";
export type ViewportShading = "pbr" | "solid" | "clay" | "wireframe";
export type LightingPreset = "studio" | "golden" | "overcast" | "night";

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  software: SoftwareType | string;
  scene_filename: string;
  preview_url: string;
  file_format: string;
  file_size_bytes: number;
  poly_count: number;
  tags: string;
  created_at: string;
  updated_at: string;
}

export interface AssetItem {
  id: string;
  name: string;
  category: string;
  source_software: string;
  filename: string;
  file_format: string;
  file_size_bytes: number;
  url: string;
  poly_count: number;
  created_at: string;
}

export interface TextureSetItem {
  id: string;
  name: string;
  category: string;
  resolution: string;
  seamless: boolean;
  albedo_url: string;
  normal_url: string;
  roughness_url: string;
  height_url: string;
  ao_url: string;
  pack_zip_url: string;
  tiling_x: number;
  tiling_y: number;
  normal_strength: number;
  roughness_contrast: number;
  created_at: string;
}

export interface RenderJobItem {
  id: string;
  project_id: string | null;
  job_name: string;
  scene_filename: string;
  source_software: string;
  compute_mode: ComputeMode;
  engine: RenderEngine;
  device: string;
  denoiser: string;
  use_denoiser: boolean;
  width: number;
  height: number;
  samples: number;
  frame_start: number;
  frame_end: number;
  current_frame: number;
  output_format: string;
  status: string;
  progress: number;
  eta_seconds: number;
  output_url: string;
  preview_url: string;
  remote_job_id: string;
  command_preview: string;
  logs: string;
  error_message: string;
  created_at: string;
  updated_at: string;
}

export interface LocalGpuMetric {
  id: number;
  name: string;
  load_pct: number;
  memory_used_mb: number;
  memory_total_mb: number;
  memory_util_pct: number;
  temperature_c: number | null;
  source: string;
}

export interface LocalHardwareSnapshot {
  timestamp: string;
  platform: string;
  hostname: string;
  cpu: {
    usage_pct: number;
    cores_physical: number;
    cores_logical: number;
    frequency_mhz: number | null;
  };
  ram: {
    used_gb: number;
    total_gb: number;
    available_gb: number;
    usage_pct: number;
  };
  disk: {
    used_gb: number;
    total_gb: number;
    usage_pct: number;
  };
  gpus: LocalGpuMetric[];
  tools: {
    blender_path: string | null;
    vray_path: string | null;
    colab_cli: string | null;
    cloudflared: string | null;
  };
}

export interface ColabTelemetry {
  connected: boolean;
  id: string | null;
  name: string;
  tunnel_url: string;
  gpu_name: string;
  vram_total_mb: number;
  vram_used_mb: number;
  gpu_util_pct: number;
  ram_total_gb: number;
  ram_used_gb: number;
  blender_version: string;
  status: string;
  last_heartbeat: string | null;
}

export interface ColabNodeItem {
  id: string;
  name: string;
  tunnel_url: string;
  gpu_name: string;
  vram_total_mb: number;
  vram_used_mb: number;
  gpu_util_pct: number;
  ram_total_gb: number;
  ram_used_gb: number;
  blender_version: string;
  status: string;
  last_heartbeat: string | null;
  created_at: string;
}

export interface RenderSettingsState {
  engine: RenderEngine;
  device: "OPTIX" | "CUDA" | "CPU" | "METAL";
  denoiser: "OPTIX" | "OIDN" | "NONE";
  use_denoiser: boolean;
  width: number;
  height: number;
  samples: number;
  frame_start: number;
  frame_end: number;
  output_format: "PNG" | "OPEN_EXR" | "JPEG" | "TIFF";
  source_software: SoftwareType;
}

export interface AssistantResponse {
  summary: string;
  recommended_settings: {
    width: number;
    height: number;
    samples: number;
    denoiser: "OPTIX" | "OIDN" | "NONE";
    compute_mode: ComputeMode;
    device: "OPTIX" | "CUDA" | "CPU" | "METAL";
  };
  script: string;
  cli_command: string;
}
