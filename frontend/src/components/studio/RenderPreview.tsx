"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Cloud,
  Cpu,
  Download,
  Image as ImageIcon,
  Loader2,
  StopCircle,
  Terminal,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge, Button, ProgressBar } from "@/components/ui/primitives";
import type { RenderJobItem } from "@/lib/types";
import { cn, formatETA, resolveBackendUrl } from "@/lib/utils";

interface RenderPreviewProps {
  job: RenderJobItem | null;
  onCancelJob: (id: string) => void;
}

export function RenderPreview({ job, onCancelJob }: RenderPreviewProps) {
  const [showLogs, setShowLogs] = useState(true);

  if (!job) {
    return (
      <div className="w-full h-full flex items-center justify-center viewport-grid-bg p-6">
        <div className="max-w-md text-center p-8 rounded-2xl glass-panel border">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#4DA3FF]/10 border border-[#4DA3FF]/25 flex items-center justify-center mb-3">
            <ImageIcon className="w-6 h-6 text-[#7CC0FF]" />
          </div>
          <h3 className="text-sm font-semibold text-white">No Render Selected</h3>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            Queue a render on your local workstation or offload it to a free <strong className="text-[#5EEAD4]">Google Colab T4 GPU</strong>. Completed frames, denoiser metadata, and CLI logs appear here automatically.
          </p>
        </div>
      </div>
    );
  }

  const isActive = ["queued", "uploading", "rendering", "downloading"].includes(job.status);

  return (
    <div className="w-full h-full flex flex-col bg-[#080A0F] overflow-hidden">
      {/* Preview Toolbar */}
      <div className="h-10 shrink-0 px-3 border-b border-white/[0.07] flex items-center justify-between gap-2 bg-black/25">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-white truncate">{job.job_name}</span>
          <Badge variant={job.compute_mode === "colab" ? "cyan" : "blue"}>
            {job.compute_mode === "colab" ? <Cloud className="w-2.5 h-2.5" /> : <Cpu className="w-2.5 h-2.5" />}
            {job.compute_mode === "colab" ? "Colab T4" : "Local"}
          </Badge>
          <span className="text-[10.5px] font-mono text-slate-400 hidden sm:inline">
            {job.width}×{job.height} • {job.samples} spp • {job.use_denoiser ? job.denoiser : "No Denoise"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button variant="ghost" size="xs" onClick={() => setShowLogs((v) => !v)}>
            <Terminal className="w-3 h-3" /> Logs
          </Button>
          {isActive && (
            <Button variant="danger" size="xs" onClick={() => onCancelJob(job.id)}>
              <StopCircle className="w-3 h-3" /> Cancel
            </Button>
          )}
          {job.output_url && (
            <a
              href={resolveBackendUrl(job.output_url)}
              download
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.1] text-[11px] text-white"
            >
              <Download className="w-3 h-3" /> Download
            </a>
          )}
        </div>
      </div>

      {/* Main Preview Image */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-hidden relative">
        {job.output_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolveBackendUrl(job.output_url)}
            alt={job.job_name}
            className="max-w-full max-h-full rounded-xl border border-white/[0.1] shadow-2xl object-contain"
          />
        ) : (
          <div className="w-full max-w-lg p-6 rounded-2xl glass-panel border space-y-3 text-center">
            <Loader2 className="w-7 h-7 mx-auto text-[#4DA3FF] animate-spin" />
            <div className="text-sm font-medium text-white capitalize">{job.status}...</div>
            <ProgressBar value={job.progress} color={job.compute_mode === "colab" ? "cyan" : "blue"} />
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>{job.progress.toFixed(1)}%</span>
              <span>Frame {job.current_frame}/{job.frame_end}</span>
              <span>ETA {formatETA(job.eta_seconds)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible CLI + Logs Panel */}
      {showLogs && (
        <div className="h-[150px] shrink-0 border-t border-white/[0.08] bg-[#06070A] flex flex-col">
          {job.command_preview && (
            <div className="px-3 py-1.5 border-b border-white/[0.06] text-[10.5px] font-mono text-[#7CC0FF] truncate bg-white/[0.02]">
              $ {job.command_preview.split("\n").filter((l) => !l.startsWith("#")).join("  &&  ")}
            </div>
          )}
          <pre className="flex-1 overflow-y-auto p-3 text-[11px] font-mono text-slate-300 whitespace-pre-wrap leading-relaxed">
            {job.logs || "Waiting for worker output..."}
          </pre>
        </div>
      )}
    </div>
  );
}

interface RenderQueueDrawerProps {
  jobs: RenderJobItem[];
  selectedJobId: string | null;
  onSelectJob: (j: RenderJobItem) => void;
  onCancelJob: (id: string) => void;
  onDeleteJob: (id: string) => void;
}

export function RenderQueueDrawer({
  jobs,
  selectedJobId,
  onSelectJob,
  onCancelJob,
  onDeleteJob,
}: RenderQueueDrawerProps) {
  return (
    <div className="h-[138px] shrink-0 border-t border-white/[0.08] glass-panel flex flex-col">
      <div className="h-7 px-3 border-b border-white/[0.06] flex items-center justify-between gap-2 text-[10.5px] whitespace-nowrap overflow-hidden">
        <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-slate-400 shrink-0">
          <span>Render Queue</span>
          <span className="font-mono text-slate-500">({jobs.length})</span>
        </div>
        <span className="text-slate-500 font-mono truncate hidden sm:inline">Auto-download enabled</span>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-hidden p-2 flex items-center gap-2">
        {jobs.length === 0 ? (
          <div className="text-xs text-slate-500 px-3">Queue is empty. Configure render settings on the right and click Render.</div>
        ) : (
          jobs.map((job) => {
            const active = ["queued", "uploading", "rendering", "downloading"].includes(job.status);
            const selected = job.id === selectedJobId;
            return (
              <div
                key={job.id}
                onClick={() => onSelectJob(job)}
                className={cn(
                  "group w-[240px] h-full shrink-0 p-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-between",
                  selected
                    ? "bg-[#4DA3FF]/[0.1] border-[#4DA3FF]/40"
                    : "bg-white/[0.025] border-white/[0.07] hover:bg-white/[0.055]"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-medium text-slate-100 truncate">{job.job_name}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      {job.compute_mode === "colab" ? "Colab T4" : "Local"} • {job.width}×{job.height} • {job.samples}spp
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {job.status === "completed" && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    {active && <Loader2 className="w-3.5 h-3.5 text-[#4DA3FF] animate-spin" />}
                    {(job.status === "failed" || job.status === "cancelled") && (
                      <XCircle className="w-3.5 h-3.5 text-red-400" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        active ? onCancelJob(job.id) : onDeleteJob(job.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 p-0.5"
                      title={active ? "Cancel job" : "Delete job"}
                    >
                      {active ? <StopCircle className="w-3 h-3" /> : <Trash2 className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <ProgressBar
                    value={job.progress}
                    color={
                      job.status === "failed"
                        ? "red"
                        : job.status === "completed"
                        ? "green"
                        : job.compute_mode === "colab"
                        ? "cyan"
                        : "blue"
                    }
                  />
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span className="capitalize">{job.status}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      {job.status === "completed" ? "Done" : `${job.progress.toFixed(0)}% • ${formatETA(job.eta_seconds)}`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
