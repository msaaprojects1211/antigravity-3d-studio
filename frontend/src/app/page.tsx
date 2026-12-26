"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Box, Image as ImageIcon } from "lucide-react";
import { TopBar } from "@/components/studio/TopBar";
import { LeftSidebar } from "@/components/studio/LeftSidebar";
import { RightPanel } from "@/components/studio/RightPanel";
import { RenderPreview, RenderQueueDrawer } from "@/components/studio/RenderPreview";
import { PBRStudioModal } from "@/components/studio/PBRStudioModal";
import { ColabBridgeModal } from "@/components/studio/ColabBridgeModal";
import { useStudioSocket } from "@/hooks/useStudioSocket";
import { studioApi } from "@/lib/api";
import {
  generateBrowserPbrFromForm,
  generateBrowserProceduralTexture,
  getStandaloneStarterProjects,
  runBrowserAssistant,
} from "@/lib/standalone";
import type {
  AssetItem,
  AssistantResponse,
  ColabNodeItem,
  ColabTelemetry,
  ComputeMode,
  LightingPreset,
  ProjectItem,
  RenderJobItem,
  RenderSettingsState,
  SoftwareType,
  TextureSetItem,
  ViewportShading,
} from "@/lib/types";
import { cn, resolveBackendUrl } from "@/lib/utils";

const Viewport3D = dynamic(
  () => import("@/components/studio/Viewport3D").then((m) => m.Viewport3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center viewport-grid-bg text-xs text-slate-400 font-mono">
        Initializing WebGL 3D Viewport...
      </div>
    ),
  }
);

const DEFAULT_SETTINGS: RenderSettingsState = {
  engine: "cycles",
  device: "OPTIX",
  denoiser: "OPTIX",
  use_denoiser: true,
  width: 1920,
  height: 1080,
  samples: 256,
  frame_start: 1,
  frame_end: 1,
  output_format: "PNG",
  source_software: "blender",
};

const DEFAULT_COLAB: ColabTelemetry = {
  connected: false,
  id: null,
  name: "Colab T4 Worker (Standby)",
  tunnel_url: "",
  gpu_name: "NVIDIA Tesla T4 (15 GB)",
  vram_total_mb: 15360,
  vram_used_mb: 0,
  gpu_util_pct: 0,
  ram_total_gb: 12.7,
  ram_used_gb: 0,
  blender_version: "4.2.3 LTS",
  status: "offline",
  last_heartbeat: null,
};

export default function StudioWorkspacePage() {
  const [backendOnline, setBackendOnline] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [centerMode, setCenterMode] = useState<"viewport" | "render">("viewport");
  const [computeMode, setComputeMode] = useState<ComputeMode>("colab");

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [textures, setTextures] = useState<TextureSetItem[]>([]);
  const [renderJobs, setRenderJobs] = useState<RenderJobItem[]>([]);
  const [colabNodes, setColabNodes] = useState<ColabNodeItem[]>([]);
  const [colabTelemetry, setColabTelemetry] = useState<ColabTelemetry>(DEFAULT_COLAB);

  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [activeModelUrl, setActiveModelUrl] = useState<string | null>(null);
  const [activeModelName, setActiveModelName] = useState<string>("Pavilion Showcase");
  const [activeModelFormat, setActiveModelFormat] = useState<string>("glb");

  const [activeTexture, setActiveTexture] = useState<TextureSetItem | null>(null);
  const [tilingRepeat, setTilingRepeat] = useState<number>(2);
  const [shading, setShading] = useState<ViewportShading>("pbr");
  const [lighting, setLighting] = useState<LightingPreset>("studio");

  const [settings, setSettings] = useState<RenderSettingsState>(DEFAULT_SETTINGS);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  const [pbrOpen, setPbrOpen] = useState(false);
  const [colabOpen, setColabOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const loadStandaloneDefaults = useCallback(() => {
    setProjects((prev) => {
      if (prev.length > 0) return prev;
      const starters = getStandaloneStarterProjects();
      setActiveProject((cur) => cur || starters[0]);
      return starters;
    });
    setTextures((prev) => {
      if (prev.length > 0 || typeof document === "undefined") return prev;
      return [
        generateBrowserProceduralTexture("concrete", "Board-Formed Concrete"),
        generateBrowserProceduralTexture("oak", "Warm Architectural Oak"),
        generateBrowserProceduralTexture("travertine", "Honed Roman Travertine"),
        generateBrowserProceduralTexture("brushed_metal", "Anodized Dark Aluminum"),
      ];
    });
  }, []);

  const shouldTryBackend = () => {
    if (typeof window === "undefined") return false;
    const isHttpsPage = window.location.protocol === "https:";
    const target = (window.localStorage.getItem("antigravity_3d_api_base") || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").trim();
    // Avoid mixed-content errors when hosted on HTTPS GitHub Pages without an HTTPS tunnel set
    if (isHttpsPage && target.startsWith("http://")) {
      return false;
    }
    return true;
  };

  const refreshAll = useCallback(async () => {
    if (!shouldTryBackend()) {
      setBackendOnline(false);
      loadStandaloneDefaults();
      return;
    }
    try {
      await studioApi.health();
      setBackendOnline(true);
      const [p, a, t, r, n, hw] = await Promise.all([
        studioApi.listProjects(),
        studioApi.listAssets(),
        studioApi.listTextures(),
        studioApi.listRenders(),
        studioApi.listColabNodes(),
        studioApi.hardwareOverview(),
      ]);
      setProjects(p);
      setAssets(a);
      setTextures(t);
      setRenderJobs(r);
      setColabNodes(n);
      setColabTelemetry(hw.colab);
      if (p.length > 0 && !activeProject) {
        setActiveProject(p[0]);
      }
    } catch {
      setBackendOnline(false);
      loadStandaloneDefaults();
    }
  }, [activeProject, loadStandaloneDefaults]);

  useEffect(() => {
    loadStandaloneDefaults();
    refreshAll();
    const interval = setInterval(async () => {
      if (!shouldTryBackend()) return;
      try {
        const hw = await studioApi.hardwareOverview();
        setColabTelemetry(hw.colab);
        setBackendOnline(true);
      } catch {
        setBackendOnline(false);
      }
    }, 10000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { hardware, jobTicks, cpuHistory, ramHistory } = useStudioSocket(backendOnline);

  // Merge live WebSocket render job progress ticks
  useEffect(() => {
    if (!jobTicks.length) return;
    setRenderJobs((prev) => {
      const map = new Map(prev.map((j) => [j.id, j]));
      let needsFullRefresh = false;
      for (const tick of jobTicks) {
        const existing = map.get(tick.id);
        if (!existing) {
          needsFullRefresh = true;
          continue;
        }
        if (existing.status !== tick.status && (tick.status === "completed" || tick.status === "failed")) {
          needsFullRefresh = true;
        }
        map.set(tick.id, {
          ...existing,
          status: tick.status,
          progress: tick.progress,
          eta_seconds: tick.eta_seconds,
          output_url: tick.output_url || existing.output_url,
          current_frame: tick.current_frame,
        });
      }
      if (needsFullRefresh) {
        studioApi.listRenders().then(setRenderJobs).catch(() => {});
      }
      return Array.from(map.values()).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [jobTicks]);

  const handleSelectProject = (p: ProjectItem) => {
    setActiveProject(p);
    setSettings((s) => ({
      ...s,
      source_software: (["blender", "sketchup", "3dsmax", "vray"].includes(p.software)
        ? p.software
        : "blender") as SoftwareType,
    }));
    if (p.preview_url && ["glb", "gltf", "obj", "fbx"].includes(p.file_format.toLowerCase())) {
      setActiveModelUrl(resolveBackendUrl(p.preview_url));
      setActiveModelName(p.scene_filename || p.name);
      setActiveModelFormat(p.file_format);
      setCenterMode("viewport");
    } else {
      setActiveModelUrl(null);
      setActiveModelName(p.scene_filename || p.name);
      setActiveModelFormat(p.file_format);
    }
    showToast(`Active project: ${p.name}`);
  };

  const handleUploadProjectFile = async (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const inferredSoftware: SoftwareType =
      ext === "skp"
        ? "sketchup"
        : ext === "max"
        ? "3dsmax"
        : ext === "vrscene"
        ? "vray"
        : "blender";
    const isWebMesh = ["glb", "gltf", "obj", "fbx"].includes(ext);

    if (!backendOnline) {
      const now = new Date().toISOString();
      const localUrl = isWebMesh ? URL.createObjectURL(file) : "";
      const projectItem: ProjectItem = {
        id: `local-proj-${Date.now()}`,
        name: file.name.replace(/\.[^.]+$/, ""),
        description: isWebMesh
          ? `Imported locally in browser (.${ext.toUpperCase()})`
          : `Source project selected (.${ext.toUpperCase()}). Export .glb/.obj for 3D browser preview or offload to Colab T4.`,
        software: inferredSoftware,
        scene_filename: file.name,
        preview_url: localUrl,
        file_format: ext || "glb",
        file_size_bytes: file.size,
        poly_count: 0,
        tags: isWebMesh ? "imported,local" : `imported,${inferredSoftware}`,
        created_at: now,
        updated_at: now,
      };
      setProjects((prev) => [projectItem, ...prev]);
      setActiveProject(projectItem);
      setSettings((s) => ({ ...s, source_software: inferredSoftware }));
      if (isWebMesh && localUrl) {
        setActiveModelUrl(localUrl);
        setActiveModelName(file.name);
        setActiveModelFormat(ext);
        setCenterMode("viewport");
        showToast(`Imported & loaded ${file.name} in 3D Viewport`);
      } else {
        setActiveModelUrl(null);
        setActiveModelName(file.name);
        setActiveModelFormat(ext);
        setCenterMode("viewport");
        showToast(`Added ${file.name}. Export .glb/.obj for browser 3D preview.`);
      }
      return;
    }
    const form = new FormData();
    form.append("file", file);
    form.append("name", file.name.replace(/\.[^.]+$/, ""));
    try {
      const created = await studioApi.uploadProjectScene(form);
      setProjects((prev) => [created, ...prev]);
      handleSelectProject(created);
      showToast(`Imported ${created.scene_filename}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const handleUploadAssetFile = async (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase() || "glb";
    if (!["glb", "gltf", "obj", "fbx"].includes(ext)) {
      return handleUploadProjectFile(file);
    }
    if (!backendOnline) {
      const blobUrl = URL.createObjectURL(file);
      const assetItem: AssetItem = {
        id: `local-asset-${Date.now()}`,
        name: file.name.replace(/\.[^.]+$/, ""),
        category: "imported",
        source_software: "blender",
        filename: file.name,
        file_format: ext,
        file_size_bytes: file.size,
        url: blobUrl,
        poly_count: 0,
        created_at: new Date().toISOString(),
      };
      setAssets((prev) => [assetItem, ...prev]);
      setActiveModelUrl(blobUrl);
      setActiveModelName(file.name);
      setActiveModelFormat(ext);
      setCenterMode("viewport");
      showToast(`Loaded ${file.name} directly in 3D Viewport`);
      return;
    }
    const form = new FormData();
    form.append("file", file);
    form.append("name", file.name.replace(/\.[^.]+$/, ""));
    try {
      const created = await studioApi.uploadAsset(form);
      setAssets((prev) => [created, ...prev]);
      setActiveModelUrl(resolveBackendUrl(created.url));
      setActiveModelName(created.name);
      setActiveModelFormat(created.file_format);
      setCenterMode("viewport");
      showToast(`Added asset: ${created.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Asset upload failed");
    }
  };

  const handleStartRender = async (jobName: string) => {
    if (!backendOnline) {
      const now = new Date().toISOString();
      const jobId = `staged-${Date.now()}`;
      const sceneName = activeProject?.scene_filename || activeModelName || "scene.blend";
      const isColab = computeMode === "colab";
      const cli = isColab
        ? `colab new --gpu T4\nblender --background ${sceneName} --cycles-device ${settings.device} --render-output ./renders/${jobName.replace(/\s+/g, "_")}.png`
        : `blender --background ${sceneName} --render-output ./renders/${jobName.replace(/\s+/g, "_")}.png`;
      const stagedJob: RenderJobItem = {
        id: jobId,
        project_id: activeProject?.id || null,
        job_name: jobName,
        scene_filename: sceneName,
        source_software: settings.source_software,
        compute_mode: computeMode,
        engine: settings.engine,
        device: settings.device,
        denoiser: settings.denoiser,
        use_denoiser: settings.use_denoiser,
        width: settings.width,
        height: settings.height,
        samples: settings.samples,
        frame_start: settings.frame_start,
        frame_end: settings.frame_end,
        current_frame: settings.frame_start,
        output_format: settings.output_format,
        status: "completed",
        progress: 100,
        eta_seconds: 0,
        output_url: "",
        preview_url: "",
        remote_job_id: "",
        command_preview: cli,
        logs: `[Standalone Web Mode] Staged job '${jobName}' (${settings.width}x${settings.height}, ${settings.samples} spp, ${settings.use_denoiser ? settings.denoiser : "No Denoise"}).\nConnect Colab_Render_Node.ipynb or your local FastAPI tunnel in 'Colab Bridge' to execute real GPU path tracing.\n\nReady CLI Command:\n${cli}\n`,
        error_message: "",
        created_at: now,
        updated_at: now,
      };
      setRenderJobs((prev) => [stagedJob, ...prev]);
      setSelectedJobId(jobId);
      setCenterMode("render");
      showToast("Job staged! Open Colab Bridge to run on T4 GPU.");
      return;
    }
    try {
      const job = await studioApi.createRender({
        ...settings,
        project_id: activeProject?.id || null,
        job_name: jobName,
        scene_filename: activeProject?.scene_filename || activeModelName || "scene.blend",
        compute_mode: computeMode,
      });
      setRenderJobs((prev) => [job, ...prev]);
      setSelectedJobId(job.id);
      setCenterMode("render");
      showToast(`Queued on ${computeMode === "colab" ? "Colab T4 GPU" : "Local CLI"}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to queue render");
    }
  };

  const handleGeneratePbr = async (form: FormData) => {
    if (!backendOnline) {
      const created = await generateBrowserPbrFromForm(form);
      setTextures((prev) => [created, ...prev]);
      showToast(`Generated browser PBR maps for ${created.name}`);
      return created;
    }
    const created = await studioApi.generatePbrTexture(form);
    setTextures((prev) => [created, ...prev]);
    showToast(`Generated PBR maps for ${created.name}`);
    return created;
  };

  const handleCreateProcedural = async (style: string, name: string) => {
    if (!backendOnline) {
      const created = generateBrowserProceduralTexture(style, name);
      setTextures((prev) => [created, ...prev]);
      setActiveTexture(created);
      setShading("pbr");
      setCenterMode("viewport");
      showToast(`Applied ${created.name} in viewport`);
      return;
    }
    const form = new FormData();
    form.append("style", style);
    form.append("name", name);
    form.append("resolution", "1K");
    try {
      const created = await studioApi.createProceduralTexture(form);
      setTextures((prev) => [created, ...prev]);
      setActiveTexture(created);
      setShading("pbr");
      showToast(`Applied ${created.name} to viewport`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create texture");
    }
  };

  const handleRunAssistant = async (prompt: string) => {
    if (!backendOnline) {
      return runBrowserAssistant(
        prompt,
        settings.source_software,
        computeMode,
        activeProject?.scene_filename || "scene.blend"
      );
    }
    return studioApi.assistantCommand({
      prompt,
      software: settings.source_software,
      compute_mode: computeMode,
      scene_filename: activeProject?.scene_filename || "scene.blend",
    });
  };

  const handleApplyAssistantSettings = (res: AssistantResponse) => {
    setComputeMode(res.recommended_settings.compute_mode);
    setSettings((s) => ({
      ...s,
      width: res.recommended_settings.width,
      height: res.recommended_settings.height,
      samples: res.recommended_settings.samples,
      denoiser: res.recommended_settings.denoiser,
      device: res.recommended_settings.device,
      use_denoiser: res.recommended_settings.denoiser !== "NONE",
    }));
    showToast("Applied AI recommended render settings");
  };

  const selectedJob = renderJobs.find((j) => j.id === selectedJobId) || renderJobs[0] || null;
  const renderingCount = renderJobs.filter((j) =>
    ["queued", "uploading", "rendering", "downloading"].includes(j.status)
  ).length;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#07080B]">
      <TopBar
        activeProject={activeProject}
        computeMode={computeMode}
        onChangeComputeMode={setComputeMode}
        backendOnline={backendOnline}
        colabConnected={colabTelemetry.connected}
        onOpenColabBridge={() => setColabOpen(true)}
        onOpenPbrStudio={() => setPbrOpen(true)}
        onDownloadNotebook={() => {
          window.open(studioApi.notebookDownloadUrl, "_blank");
        }}
        onQuickRender={() => handleStartRender(activeProject ? `${activeProject.name} — Pass` : "Quick Render")}
        renderingCount={renderingCount}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
      />

      {/* Main Three-Column Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {leftOpen && (
          <LeftSidebar
            projects={projects}
            assets={assets}
            textures={textures}
            activeProjectId={activeProject?.id || null}
            activeTextureId={activeTexture?.id || null}
            onSelectProject={handleSelectProject}
            onUploadProjectFile={handleUploadProjectFile}
            onDeleteProject={async (id) => {
              if (backendOnline && !id.startsWith("local-") && !id.startsWith("demo-")) {
                await studioApi.deleteProject(id);
              }
              setProjects((prev) => prev.filter((p) => p.id !== id));
              if (activeProject?.id === id) setActiveProject(null);
            }}
            onSelectAsset={(a) => {
              setActiveModelUrl(resolveBackendUrl(a.url));
              setActiveModelName(a.name);
              setActiveModelFormat(a.file_format);
              setCenterMode("viewport");
              showToast(`Loaded asset: ${a.name}`);
            }}
            onUploadAssetFile={handleUploadAssetFile}
            onDeleteAsset={async (id) => {
              if (backendOnline && !id.startsWith("local-")) {
                await studioApi.deleteAsset(id);
              }
              setAssets((prev) => prev.filter((a) => a.id !== id));
            }}
            onApplyTexture={(t) => {
              setActiveTexture(t);
              if (t) {
                setShading("pbr");
                setCenterMode("viewport");
                showToast(`Applied PBR material: ${t.name}`);
              }
            }}
            onDeleteTexture={async (id) => {
              if (backendOnline && !id.startsWith("local-") && !id.startsWith("browser-")) {
                await studioApi.deleteTexture(id);
              }
              setTextures((prev) => prev.filter((t) => t.id !== id));
              if (activeTexture?.id === id) setActiveTexture(null);
            }}
            onOpenPbrStudio={() => setPbrOpen(true)}
            onCreateProceduralTexture={handleCreateProcedural}
          />
        )}

        {/* Center Canvas + Render Queue */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Center Mode Switch Strip */}
          <div className="h-9 shrink-0 px-2.5 border-b border-white/[0.07] bg-black/30 flex items-center justify-between gap-2 whitespace-nowrap overflow-hidden">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => setCenterMode("viewport")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer shrink-0",
                  centerMode === "viewport"
                    ? "bg-white/[0.1] text-white"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <Box className="w-3.5 h-3.5 text-[#4DA3FF]" />
                3D Viewport
              </button>
              <button
                type="button"
                onClick={() => setCenterMode("render")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer shrink-0",
                  centerMode === "render"
                    ? "bg-white/[0.1] text-white"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#2DD4BF]" />
                Render Preview
                {renderingCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full bg-[#2DD4BF]/20 text-[#5EEAD4] font-mono text-[9.5px]">
                    {renderingCount}
                  </span>
                )}
              </button>
            </div>
            <div className="text-[10px] font-mono text-slate-500 hidden xl:block shrink-0">
              {settings.width}×{settings.height} • {settings.engine.toUpperCase()} • {settings.samples} SPP
            </div>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden">
            {centerMode === "viewport" ? (
              <Viewport3D
                modelUrl={activeModelUrl}
                modelName={activeModelName}
                modelFormat={activeModelFormat}
                activeProjectName={activeProject?.name}
                activeProjectFormat={activeProject?.file_format}
                activeTexture={activeTexture}
                tilingRepeat={tilingRepeat}
                onChangeTilingRepeat={setTilingRepeat}
                shading={shading}
                onChangeShading={setShading}
                lighting={lighting}
                onChangeLighting={setLighting}
                onDropModelFile={handleUploadAssetFile}
              />
            ) : (
              <RenderPreview
                job={selectedJob}
                onCancelJob={async (id) => {
                  await studioApi.cancelRender(id);
                  refreshAll();
                }}
              />
            )}
          </div>

          <RenderQueueDrawer
            jobs={renderJobs}
            selectedJobId={selectedJob?.id || null}
            onSelectJob={(j) => {
              setSelectedJobId(j.id);
              setCenterMode("render");
            }}
            onCancelJob={async (id) => {
              await studioApi.cancelRender(id);
              refreshAll();
            }}
            onDeleteJob={async (id) => {
              await studioApi.deleteRender(id);
              setRenderJobs((prev) => prev.filter((j) => j.id !== id));
              if (selectedJobId === id) setSelectedJobId(null);
            }}
          />
        </main>

        {rightOpen && (
          <RightPanel
            computeMode={computeMode}
            settings={settings}
            onChangeSettings={setSettings}
            onStartRender={handleStartRender}
            localHardware={hardware}
            colabTelemetry={colabTelemetry}
            cpuHistory={cpuHistory}
            ramHistory={ramHistory}
            onRunAssistant={handleRunAssistant}
            onApplyAssistantSettings={handleApplyAssistantSettings}
          />
        )}
      </div>

      {/* Modals */}
      <PBRStudioModal
        open={pbrOpen}
        onClose={() => setPbrOpen(false)}
        onGenerate={handleGeneratePbr}
        onApplyToViewport={(tex) => {
          setActiveTexture(tex);
          setShading("pbr");
          setCenterMode("viewport");
        }}
      />

      <ColabBridgeModal
        open={colabOpen}
        onClose={() => setColabOpen(false)}
        nodes={colabNodes}
        notebookDownloadUrl={studioApi.notebookDownloadUrl}
        onRegisterNode={async (payload) => {
          const node = await studioApi.registerColabNode(payload);
          setColabNodes((prev) => [node, ...prev.filter((n) => n.id !== node.id)]);
          const hw = await studioApi.hardwareOverview();
          setColabTelemetry(hw.colab);
          showToast(node.status === "online" ? `Connected to ${node.gpu_name}` : "Saved node (currently unreachable)");
        }}
        onPingNode={async (id) => {
          const node = await studioApi.pingColabNode(id);
          setColabNodes((prev) => prev.map((n) => (n.id === id ? node : n)));
          const hw = await studioApi.hardwareOverview();
          setColabTelemetry(hw.colab);
        }}
        onDeleteNode={async (id) => {
          await studioApi.deleteColabNode(id);
          setColabNodes((prev) => prev.filter((n) => n.id !== id));
          const hw = await studioApi.hardwareOverview();
          setColabTelemetry(hw.colab);
        }}
      />

      {/* Minimal Floating Toast */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full glass-panel border border-white/[0.15] text-xs text-white shadow-2xl pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}
