"use client";

import { motion } from "framer-motion";
import {
  Cloud,
  Cpu,
  Download,
  Layers,
  PanelLeft,
  PanelRight,
  Play,
  Radio,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/primitives";
import type { ComputeMode, ProjectItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TopBarProps {
  activeProject: ProjectItem | null;
  computeMode: ComputeMode;
  onChangeComputeMode: (mode: ComputeMode) => void;
  backendOnline: boolean;
  colabConnected: boolean;
  onOpenColabBridge: () => void;
  onOpenPbrStudio: () => void;
  onDownloadNotebook: () => void;
  onQuickRender: () => void;
  renderingCount: number;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}

export function TopBar({
  activeProject,
  computeMode,
  onChangeComputeMode,
  backendOnline,
  colabConnected,
  onOpenColabBridge,
  onOpenPbrStudio,
  onDownloadNotebook,
  onQuickRender,
  renderingCount,
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
}: TopBarProps) {
  return (
    <header className="h-[54px] shrink-0 glass-panel border-b flex items-center justify-between px-3 gap-3 z-30">
      {/* Left: Brand & sidebar toggle */}
      <div className="flex items-center gap-2.5 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleLeft}
          title={leftOpen ? "Hide Explorer" : "Show Explorer"}
          className={cn(leftOpen && "text-[#7CC0FF] bg-white/[0.06]")}
        >
          <PanelLeft className="w-4 h-4" />
        </Button>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4DA3FF] via-[#2DD4BF] to-[#1D4ED8] p-[1px] shadow-glow">
            <div className="w-full h-full rounded-[7px] bg-[#090B10] flex items-center justify-center">
              <Layers className="w-3.5 h-3.5 text-[#7CC0FF]" />
            </div>
          </div>
          <div className="leading-none hidden sm:block">
            <div className="text-[12.5px] font-semibold tracking-tight text-white">
              Antigravity <span className="text-[#4DA3FF]">3D Studio</span>
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5 flex items-center gap-1.5">
              <span
                className={cn(
                  "inline-block w-1.5 h-1.5 rounded-full",
                  backendOnline ? "bg-emerald-400" : "bg-amber-400"
                )}
              />
              {backendOnline ? "Local API Connected" : "Preview Mode (Start FastAPI)"}
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-white/[0.08] mx-1 hidden md:block" />

        {activeProject && (
          <div className="hidden lg:flex items-center gap-1.5 min-w-0 text-xs text-slate-400">
            <span className="text-slate-500">/</span>
            <span className="text-slate-100 font-medium truncate max-w-[180px]">{activeProject.name}</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400 uppercase">
              .{activeProject.file_format || activeProject.software}
            </span>
          </div>
        )}
      </div>

      {/* Center: Hybrid Compute Switch */}
      <div className="flex items-center p-0.5 rounded-xl bg-black/50 border border-white/[0.09] shrink-0">
        <button
          type="button"
          onClick={() => onChangeComputeMode("local")}
          className={cn(
            "relative flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-[11px] font-medium transition-colors cursor-pointer",
            computeMode === "local" ? "text-white" : "text-slate-400 hover:text-slate-200"
          )}
        >
          {computeMode === "local" && (
            <motion.span
              layoutId="compute-pill"
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-[10px] bg-white/[0.11] border border-white/[0.16]"
            />
          )}
          <Cpu className="w-3.5 h-3.5 relative z-10" />
          <span className="relative z-10">Local Hardware</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeComputeMode("colab")}
          className={cn(
            "relative flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-[11px] font-medium transition-colors cursor-pointer",
            computeMode === "colab" ? "text-[#5EEAD4]" : "text-slate-400 hover:text-slate-200"
          )}
        >
          {computeMode === "colab" && (
            <motion.span
              layoutId="compute-pill"
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-[10px] bg-[#2DD4BF]/15 border border-[#2DD4BF]/40 shadow-glow-cyan"
            />
          )}
          <Cloud className="w-3.5 h-3.5 relative z-10" />
          <span className="relative z-10">Colab T4 GPU</span>
          <span
            className={cn(
              "relative z-10 w-1.5 h-1.5 rounded-full ml-0.5",
              colabConnected ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
            )}
          />
        </button>
      </div>

      {/* Right: Studio Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Button variant="ghost" size="xs" onClick={onOpenPbrStudio} className="hidden xl:inline-flex">
          <Sparkles className="w-3.5 h-3.5 text-violet-300" />
          PBR Lab
        </Button>

        <Button
          variant={colabConnected ? "cyan" : "default"}
          size="xs"
          onClick={onOpenColabBridge}
          title="Connect Google Colab GPU via Cloudflare Tunnel"
        >
          <Radio className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{colabConnected ? "T4 Online" : "Colab Bridge"}</span>
        </Button>

        <Button
          variant="outline"
          size="xs"
          onClick={onDownloadNotebook}
          title="Download Colab_Render_Node.ipynb"
          className="hidden sm:inline-flex"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">.ipynb</span>
        </Button>

        <Button variant="primary" size="xs" onClick={onQuickRender}>
          <Play className="w-3 h-3 fill-current" />
          <span>Render{renderingCount > 0 ? ` (${renderingCount})` : ""}</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleRight}
          title={rightOpen ? "Hide Inspector" : "Show Inspector"}
          className={cn(rightOpen && "text-[#7CC0FF] bg-white/[0.06]")}
        >
          <PanelRight className="w-4 h-4" />
        </Button>
      </div>
    </header>
  );
}
