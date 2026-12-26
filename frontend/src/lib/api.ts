import type {
  AssetItem,
  AssistantResponse,
  ColabNodeItem,
  ColabTelemetry,
  ComputeMode,
  LocalHardwareSnapshot,
  ProjectItem,
  RenderJobItem,
  RenderSettingsState,
  SoftwareType,
  TextureSetItem,
} from "./types";

import { getApiBase } from "./utils";

export const getWsBase = () => getApiBase().replace(/^http/, "ws");

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const studioApi = {
  health: () => apiFetch<{ status: string }>("/api/health"),

  hardwareOverview: () =>
    apiFetch<{ local: LocalHardwareSnapshot; colab: ColabTelemetry }>("/api/hardware/overview"),

  listProjects: () => apiFetch<ProjectItem[]>("/api/projects"),
  createProject: (payload: { name: string; description?: string; software: SoftwareType; tags?: string }) =>
    apiFetch<ProjectItem>("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  uploadProjectScene: (form: FormData) =>
    apiFetch<ProjectItem>("/api/projects/upload", { method: "POST", body: form }),
  deleteProject: (id: string) => apiFetch<{ deleted: boolean }>(`/api/projects/${id}`, { method: "DELETE" }),

  listAssets: () => apiFetch<AssetItem[]>("/api/assets"),
  uploadAsset: (form: FormData) => apiFetch<AssetItem>("/api/assets/upload", { method: "POST", body: form }),
  deleteAsset: (id: string) => apiFetch<{ deleted: boolean }>(`/api/assets/${id}`, { method: "DELETE" }),

  listTextures: () => apiFetch<TextureSetItem[]>("/api/textures"),
  generatePbrTexture: (form: FormData) =>
    apiFetch<TextureSetItem>("/api/textures/generate", { method: "POST", body: form }),
  createProceduralTexture: (form: FormData) =>
    apiFetch<TextureSetItem>("/api/textures/procedural", { method: "POST", body: form }),
  deleteTexture: (id: string) => apiFetch<{ deleted: boolean }>(`/api/textures/${id}`, { method: "DELETE" }),

  listRenders: () => apiFetch<RenderJobItem[]>("/api/renders"),
  getRender: (id: string) => apiFetch<RenderJobItem>(`/api/renders/${id}`),
  createRender: (
    payload: RenderSettingsState & {
      project_id: string | null;
      job_name: string;
      scene_filename: string;
      compute_mode: ComputeMode;
    }
  ) =>
    apiFetch<RenderJobItem>("/api/renders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  cancelRender: (id: string) => apiFetch<{ cancelled: boolean }>(`/api/renders/${id}/cancel`, { method: "POST" }),
  deleteRender: (id: string) => apiFetch<{ deleted: boolean }>(`/api/renders/${id}`, { method: "DELETE" }),

  listColabNodes: () => apiFetch<ColabNodeItem[]>("/api/colab/nodes"),
  registerColabNode: (payload: { name: string; tunnel_url: string; auth_token: string }) =>
    apiFetch<ColabNodeItem>("/api/colab/nodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  pingColabNode: (id: string) => apiFetch<ColabNodeItem>(`/api/colab/nodes/${id}/ping`, { method: "POST" }),
  deleteColabNode: (id: string) => apiFetch<{ deleted: boolean }>(`/api/colab/nodes/${id}`, { method: "DELETE" }),
  colabCliCommands: () => apiFetch<Record<string, string>>("/api/colab/cli-commands"),
  // Static-hosted copy works even when local PC backend is offline
  notebookDownloadUrl: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/Colab_Render_Node.ipynb`,

  assistantCommand: (payload: {
    prompt: string;
    software: SoftwareType;
    compute_mode: ComputeMode;
    scene_filename: string;
  }) =>
    apiFetch<AssistantResponse>("/api/assistant/command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};
