"use client";

import { useState } from "react";
import {
  Activity,
  Bot,
  Cloud,
  Copy,
  Cpu,
  Play,
  Sliders,
  Sparkles,
  Check,
  Wand2,
} from "lucide-react";
import {
  Badge,
  Button,
  Input,
  ProgressBar,
  Select,
  Sparkline,
  Switch,
} from "@/components/ui/primitives";
import type {
  AssistantResponse,
  ColabTelemetry,
  ComputeMode,
  LocalHardwareSnapshot,
  RenderEngine,
  RenderSettingsState,
  SoftwareType,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type RightTab = "render" | "hardware" | "ai";

interface RightPanelProps {
  computeMode: ComputeMode;
  settings: RenderSettingsState;
  onChangeSettings: (next: RenderSettingsState) => void;
  onStartRender: (jobName: string) => void;
  localHardware: LocalHardwareSnapshot | null;
  colabTelemetry: ColabTelemetry;
  cpuHistory: number[];
  ramHistory: number[];
  onRunAssistant: (prompt: string) => Promise<AssistantResponse | null>;
  onApplyAssistantSettings: (res: AssistantResponse) => void;
}

const RES_PRESETS = [
  { label: "720p Draft", w: 1280, h: 720 },
  { label: "1080p FHD", w: 1920, h: 1080 },
  { label: "1440p QHD", w: 2560, h: 1440 },
  { label: "4K UHD", w: 3840, h: 2160 },
  { label: "9:16 Reel", w: 1080, h: 1920 },
];

export function RightPanel({
  computeMode,
  settings,
  onChangeSettings,
  onStartRender,
  localHardware,
  colabTelemetry,
  cpuHistory,
  ramHistory,
  onRunAssistant,
  onApplyAssistantSettings,
}: RightPanelProps) {
  const [tab, setTab] = useState<RightTab>("render");
  const [jobName, setJobName] = useState("Hero Shot Pass");
  const [prompt, setPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AssistantResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const localGpu = localHardware?.gpus?.[0];
  const colabVramPct =
    colabTelemetry.vram_total_mb > 0
      ? (colabTelemetry.vram_used_mb / colabTelemetry.vram_total_mb) * 100
      : 0;

  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setAiLoading(true);
    try {
      const res = await onRunAssistant(prompt.trim());
      if (res) setAiResult(res);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <aside className="w-[270px] xl:w-[320px] shrink-0 glass-panel border-l flex flex-col h-full min-h-0">
      {/* Segmented Header */}
      <div className="p-2.5 border-b border-white/[0.07]">
        <div className="grid grid-cols-3 p-0.5 rounded-lg bg-black/40 border border-white/[0.07]">
          {[
            { id: "render" as const, label: "Render", icon: Sliders },
            { id: "hardware" as const, label: "Monitor", icon: Activity },
            { id: "ai" as const, label: "AI Bar", icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex items-center justify-center gap-1 py-1.5 rounded-md text-[11px] font-medium transition-all cursor-pointer",
                  active ? "bg-white/[0.11] text-white" : "text-slate-400 hover:text-slate-200"
                )}
              >
                <Icon className="w-3 h-3" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {tab === "render" && (
          <>
            {/* Active Target Banner */}
            <div
              className={cn(
                "p-2.5 rounded-xl border flex items-center justify-between",
                computeMode === "colab"
                  ? "bg-[#2DD4BF]/[0.07] border-[#2DD4BF]/30"
                  : "bg-[#4DA3FF]/[0.07] border-[#4DA3FF]/30"
              )}
            >
              <div className="flex items-center gap-2">
                {computeMode === "colab" ? (
                  <Cloud className="w-4 h-4 text-[#5EEAD4]" />
                ) : (
                  <Cpu className="w-4 h-4 text-[#7CC0FF]" />
                )}
                <div>
                  <div className="text-[11px] font-semibold text-white">
                    {computeMode === "colab" ? "Google Colab T4 GPU" : "Local Workstation"}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {computeMode === "colab" ? "15 GB VRAM • Free Offload" : "Runs local headless CLI"}
                  </div>
                </div>
              </div>
              <Badge variant={computeMode === "colab" ? "cyan" : "blue"}>
                {computeMode === "colab" ? "Recommended" : "Local"}
              </Badge>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="text-[10.5px] text-slate-400 block mb-1">Job Label</label>
                <Input value={jobName} onChange={(e) => setJobName(e.target.value)} placeholder="Final Interior Shot" />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10.5px] text-slate-400 block mb-1">Software Pipeline</label>
                  <Select
                    value={settings.source_software}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        source_software: e.target.value as SoftwareType,
                        engine: e.target.value === "vray" ? "vray" : settings.engine,
                      })
                    }
                  >
                    <option value="blender">Blender (.blend)</option>
                    <option value="sketchup">SketchUp (.skp)</option>
                    <option value="3dsmax">3ds Max (.max)</option>
                    <option value="vray">V-Ray (.vrscene)</option>
                  </Select>
                </div>

                <div>
                  <label className="text-[10.5px] text-slate-400 block mb-1">Render Engine</label>
                  <Select
                    value={settings.engine}
                    onChange={(e) => onChangeSettings({ ...settings, engine: e.target.value as RenderEngine })}
                  >
                    <option value="cycles">Cycles Path Trace</option>
                    <option value="eevee">Eevee Next</option>
                    <option value="vray">V-Ray Standalone</option>
                  </Select>
                </div>
              </div>

              {/* Resolution Presets */}
              <div>
                <label className="text-[10.5px] text-slate-400 block mb-1.5">Resolution</label>
                <div className="flex flex-wrap gap-1 mb-2">
                  {RES_PRESETS.map((p) => {
                    const active = settings.width === p.w && settings.height === p.h;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => onChangeSettings({ ...settings, width: p.w, height: p.h })}
                        className={cn(
                          "px-2 py-1 rounded-md text-[10px] font-mono border transition-colors cursor-pointer",
                          active
                            ? "bg-[#4DA3FF]/20 text-[#7CC0FF] border-[#4DA3FF]/40"
                            : "bg-white/[0.03] text-slate-400 border-white/[0.07] hover:text-white"
                        )}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    min={256}
                    max={7680}
                    value={settings.width}
                    onChange={(e) => onChangeSettings({ ...settings, width: Number(e.target.value) || 1920 })}
                  />
                  <Input
                    type="number"
                    min={256}
                    max={4320}
                    value={settings.height}
                    onChange={(e) => onChangeSettings({ ...settings, height: Number(e.target.value) || 1080 })}
                  />
                </div>
              </div>

              {/* Samples Slider */}
              <div>
                <div className="flex items-center justify-between text-[10.5px] mb-1">
                  <span className="text-slate-400">Path Trace Samples</span>
                  <span className="font-mono text-[#7CC0FF]">{settings.samples} SPP</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={1024}
                  step={16}
                  value={settings.samples}
                  onChange={(e) => onChangeSettings({ ...settings, samples: Number(e.target.value) })}
                  className="w-full h-1.5 cursor-pointer"
                />
              </div>

              {/* Compute Device + Output Format */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10.5px] text-slate-400 block mb-1">Device Backend</label>
                  <Select
                    value={settings.device}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        device: e.target.value as RenderSettingsState["device"],
                      })
                    }
                  >
                    <option value="OPTIX">NVIDIA OptiX</option>
                    <option value="CUDA">NVIDIA CUDA</option>
                    <option value="CPU">CPU Fallback</option>
                  </Select>
                </div>

                <div>
                  <label className="text-[10.5px] text-slate-400 block mb-1">Output Format</label>
                  <Select
                    value={settings.output_format}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        output_format: e.target.value as RenderSettingsState["output_format"],
                      })
                    }
                  >
                    <option value="PNG">PNG (16-bit)</option>
                    <option value="OPEN_EXR">OpenEXR (HDR)</option>
                    <option value="TIFF">TIFF</option>
                    <option value="JPEG">JPEG</option>
                  </Select>
                </div>
              </div>

              {/* Denoiser Controls */}
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-200">AI Denoiser</span>
                  <Switch
                    checked={settings.use_denoiser}
                    onCheckedChange={(v) => onChangeSettings({ ...settings, use_denoiser: v })}
                  />
                </div>
                {settings.use_denoiser && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["OPTIX", "OIDN"] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onChangeSettings({ ...settings, denoiser: d })}
                        className={cn(
                          "py-1 rounded-md text-[10.5px] font-mono border transition-colors cursor-pointer",
                          settings.denoiser === d
                            ? "bg-[#2DD4BF]/15 text-[#5EEAD4] border-[#2DD4BF]/40"
                            : "bg-white/[0.03] text-slate-400 border-white/[0.07]"
                        )}
                      >
                        {d === "OPTIX" ? "NVIDIA OptiX" : "OpenImageDenoise"}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Frame Range */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10.5px] text-slate-400 block mb-1">Frame Start</label>
                  <Input
                    type="number"
                    min={1}
                    value={settings.frame_start}
                    onChange={(e) => onChangeSettings({ ...settings, frame_start: Number(e.target.value) || 1 })}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] text-slate-400 block mb-1">Frame End</label>
                  <Input
                    type="number"
                    min={settings.frame_start}
                    value={settings.frame_end}
                    onChange={(e) => onChangeSettings({ ...settings, frame_end: Number(e.target.value) || 1 })}
                  />
                </div>
              </div>
            </div>

            <Button
              variant={computeMode === "colab" ? "cyan" : "primary"}
              size="md"
              className="w-full"
              onClick={() => onStartRender(jobName || "Studio Render")}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {computeMode === "colab" ? "Send to Colab T4 GPU" : "Start Local Render"}
            </Button>
          </>
        )}

        {tab === "hardware" && (
          <div className="space-y-3">
            {/* Local System Card */}
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#7CC0FF]" />
                  <span className="text-xs font-semibold text-white">Local Workstation</span>
                </div>
                <Badge variant={localHardware ? "green" : "amber"}>
                  {localHardware ? "Live" : "Offline"}
                </Badge>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-400">CPU Load</span>
                  <span className="text-slate-100">{localHardware ? `${localHardware.cpu.usage_pct}%` : "—"}</span>
                </div>
                <Sparkline data={cpuHistory} stroke="#4DA3FF" />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-400">System RAM</span>
                  <span className="text-slate-100">
                    {localHardware
                      ? `${localHardware.ram.used_gb} / ${localHardware.ram.total_gb} GB`
                      : "—"}
                  </span>
                </div>
                <ProgressBar value={localHardware?.ram.usage_pct || 0} color="blue" />
                <Sparkline data={ramHistory} stroke="#7CC0FF" />
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-400">Local GPU</span>
                  <span className="text-slate-200 truncate max-w-[165px]">
                    {localGpu ? localGpu.name : "No NVIDIA GPU detected"}
                  </span>
                </div>
                {localGpu && (
                  <>
                    <ProgressBar value={localGpu.memory_util_pct} color="amber" />
                    <div className="flex justify-between text-[10px] font-mono text-slate-500">
                      <span>VRAM {Math.round(localGpu.memory_used_mb)} / {Math.round(localGpu.memory_total_mb)} MB</span>
                      <span>{localGpu.temperature_c ?? "—"}°C</span>
                    </div>
                  </>
                )}
              </div>

              {localHardware && (
                <div className="pt-2 border-t border-white/[0.06] grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                  <div className="p-1.5 rounded bg-black/30">
                    <div className="text-slate-500">Blender CLI</div>
                    <div className={localHardware.tools.blender_path ? "text-emerald-400" : "text-slate-400"}>
                      {localHardware.tools.blender_path ? "Installed" : "Not found"}
                    </div>
                  </div>
                  <div className="p-1.5 rounded bg-black/30">
                    <div className="text-slate-500">Colab CLI</div>
                    <div className={localHardware.tools.colab_cli ? "text-emerald-400" : "text-slate-400"}>
                      {localHardware.tools.colab_cli ? "Installed" : "Optional"}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Colab T4 Cloud GPU Card */}
            <div className="p-3 rounded-xl bg-[#2DD4BF]/[0.05] border border-[#2DD4BF]/25 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-[#5EEAD4]" />
                  <span className="text-xs font-semibold text-white">Google Colab GPU</span>
                </div>
                <Badge variant={colabTelemetry.connected ? "cyan" : "neutral"}>
                  {colabTelemetry.connected ? colabTelemetry.status : "Standby"}
                </Badge>
              </div>

              <div className="text-[11px] font-mono text-[#5EEAD4]">{colabTelemetry.gpu_name}</div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-400">T4 VRAM</span>
                  <span className="text-white">
                    {colabTelemetry.vram_used_mb} / {colabTelemetry.vram_total_mb} MB
                  </span>
                </div>
                <ProgressBar value={colabVramPct} color="cyan" />
              </div>

              <div className="grid grid-cols-2 gap-2 text-[10.5px] font-mono">
                <div className="p-2 rounded-lg bg-black/35 border border-white/[0.06]">
                  <div className="text-slate-500">GPU Util</div>
                  <div className="text-white mt-0.5">{colabTelemetry.gpu_util_pct.toFixed(0)}%</div>
                </div>
                <div className="p-2 rounded-lg bg-black/35 border border-white/[0.06]">
                  <div className="text-slate-500">Blender</div>
                  <div className="text-white mt-0.5">{colabTelemetry.blender_version}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "ai" && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-gradient-to-br from-[#4DA3FF]/[0.1] to-[#2DD4BF]/[0.06] border border-white/[0.09]">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Bot className="w-4 h-4 text-[#7CC0FF]" />
                Antigravity Command Bar
              </div>
              <p className="text-[10.5px] text-slate-400 mt-1 leading-relaxed">
                Describe your shot in plain language to auto-configure resolution, samples, denoiser, and generate ready-to-run Blender Python (`bpy`).
              </p>
            </div>

            <form onSubmit={handleAiSubmit} className="space-y-2">
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g., Render 4K golden hour interior on Colab T4 with OptiX denoiser"
                className="w-full p-2.5 text-xs rounded-xl bg-white/[0.04] border border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#4DA3FF]/60 resize-none"
              />
              <Button type="submit" variant="primary" size="sm" className="w-full" disabled={aiLoading}>
                <Wand2 className="w-3.5 h-3.5" />
                {aiLoading ? "Generating..." : "Configure & Generate bpy"}
              </Button>
            </form>

            {/* Quick Prompt Chips */}
            <div className="flex flex-wrap gap-1">
              {[
                "4K golden hour exterior on Colab T4",
                "Fast clay render preview with OIDN",
                "Vertical 9:16 moody night reel",
              ].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPrompt(s)}
                  className="text-[10px] px-2 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-slate-400 hover:text-white cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>

            {aiResult && (
              <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                <div className="text-[11px] text-slate-200 leading-relaxed">{aiResult.summary}</div>
                <Button
                  variant="cyan"
                  size="xs"
                  className="w-full"
                  onClick={() => onApplyAssistantSettings(aiResult)}
                >
                  Apply Recommended Settings
                </Button>
                <div className="relative rounded-xl bg-[#06070A] border border-white/[0.08] overflow-hidden">
                  <div className="px-2.5 py-1.5 border-b border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>generated_setup.py</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(aiResult.script);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="p-2.5 text-[10px] font-mono text-slate-300 max-h-[200px] overflow-auto leading-relaxed">
                    {aiResult.script}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
