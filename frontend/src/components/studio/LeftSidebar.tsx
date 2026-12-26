"use client";

import { useRef, useState } from "react";
import {
  Box,
  Check,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge, Button, Input } from "@/components/ui/primitives";
import type { AssetItem, ProjectItem, TextureSetItem } from "@/lib/types";
import { cn, formatBytes, formatPolys, resolveBackendUrl } from "@/lib/utils";

type SidebarTab = "projects" | "assets" | "textures";

interface LeftSidebarProps {
  projects: ProjectItem[];
  assets: AssetItem[];
  textures: TextureSetItem[];
  activeProjectId: string | null;
  activeTextureId: string | null;
  onSelectProject: (p: ProjectItem) => void;
  onUploadProjectFile: (file: File) => void;
  onDeleteProject: (id: string) => void;
  onSelectAsset: (a: AssetItem) => void;
  onUploadAssetFile: (file: File) => void;
  onDeleteAsset: (id: string) => void;
  onApplyTexture: (t: TextureSetItem | null) => void;
  onDeleteTexture: (id: string) => void;
  onOpenPbrStudio: () => void;
  onCreateProceduralTexture: (style: string, name: string) => void;
}

const SOFTWARE_BADGE: Record<string, "blue" | "amber" | "purple" | "cyan"> = {
  blender: "blue",
  sketchup: "amber",
  "3dsmax": "purple",
  vray: "cyan",
};

export function LeftSidebar({
  projects,
  assets,
  textures,
  activeProjectId,
  activeTextureId,
  onSelectProject,
  onUploadProjectFile,
  onDeleteProject,
  onSelectAsset,
  onUploadAssetFile,
  onDeleteAsset,
  onApplyTexture,
  onDeleteTexture,
  onOpenPbrStudio,
  onCreateProceduralTexture,
}: LeftSidebarProps) {
  const [tab, setTab] = useState<SidebarTab>("projects");
  const [query, setQuery] = useState("");
  const projectInputRef = useRef<HTMLInputElement>(null);
  const assetInputRef = useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();
  const filteredProjects = projects.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.scene_filename.toLowerCase().includes(q)
  );
  const filteredAssets = assets.filter(
    (a) => !q || a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
  );
  const filteredTextures = textures.filter(
    (t) => !q || t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)
  );

  return (
    <aside className="w-[240px] xl:w-[280px] shrink-0 glass-panel border-r flex flex-col h-full min-h-0">
      {/* Segmented Tabs */}
      <div className="p-2.5 border-b border-white/[0.07]">
        <div className="grid grid-cols-3 p-0.5 rounded-lg bg-black/40 border border-white/[0.07]">
          {[
            { id: "projects" as const, label: "Projects", icon: FolderOpen },
            { id: "assets" as const, label: "Assets", icon: Box },
            { id: "textures" as const, label: "Textures", icon: ImageIcon },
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
                  active
                    ? "bg-white/[0.11] text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <Icon className="w-3 h-3" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center gap-1.5">
          <Input
            placeholder={`Search ${tab}...`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-7 text-[11px]"
          />
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={projectInputRef}
        type="file"
        accept=".blend,.skp,.max,.vrscene,.glb,.gltf,.obj,.fbx"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadProjectFile(file);
          e.target.value = "";
        }}
      />
      <input
        ref={assetInputRef}
        type="file"
        accept=".glb,.gltf,.obj,.fbx"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadAssetFile(file);
          e.target.value = "";
        }}
      />

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {tab === "projects" && (
          <>
            <div className="flex items-center justify-between px-0.5 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Scene Explorer ({filteredProjects.length})
              </span>
              <Button variant="ghost" size="xs" onClick={() => projectInputRef.current?.click()} className="h-6 px-2">
                <Upload className="w-3 h-3" /> Import
              </Button>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="p-4 text-center rounded-xl border border-dashed border-white/[0.1] text-xs text-slate-500">
                Import a `.blend`, `.skp`, `.max`, `.vrscene`, or `.glb` file to begin.
              </div>
            ) : (
              filteredProjects.map((p) => {
                const active = p.id === activeProjectId;
                return (
                  <div
                    key={p.id}
                    onClick={() => onSelectProject(p)}
                    className={cn(
                      "group p-2.5 rounded-xl border transition-all cursor-pointer",
                      active
                        ? "bg-[#4DA3FF]/[0.1] border-[#4DA3FF]/40"
                        : "bg-white/[0.025] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/[0.12]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100 truncate">{p.name}</div>
                        <div className="text-[10.5px] font-mono text-slate-400 truncate mt-0.5">
                          {p.scene_filename || "Untitled scene"}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(p.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-opacity p-1"
                        title="Delete project"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-2 gap-2">
                      <Badge variant={SOFTWARE_BADGE[p.software] || "blue"}>{p.software}</Badge>
                      <span className="text-[10px] font-mono text-slate-500">
                        {p.poly_count ? `${formatPolys(p.poly_count)} polys` : formatBytes(p.file_size_bytes)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}

            <div className="mt-3 p-2.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/20 text-[10.5px] text-amber-200/80 leading-relaxed">
              <strong className="text-amber-300">Pipeline Tip:</strong> SketchUp `.skp` files should be exported to `.obj`/`.fbx` before Colab T4 headless Blender rendering.
            </div>
          </>
        )}

        {tab === "assets" && (
          <>
            <div className="flex items-center justify-between px-0.5 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                3D Asset Library ({filteredAssets.length})
              </span>
              <Button variant="ghost" size="xs" onClick={() => assetInputRef.current?.click()} className="h-6 px-2">
                <Plus className="w-3 h-3" /> Add
              </Button>
            </div>

            {filteredAssets.length === 0 ? (
              <div
                onClick={() => assetInputRef.current?.click()}
                className="p-5 text-center rounded-xl border border-dashed border-white/[0.12] hover:border-[#4DA3FF]/45 hover:bg-[#4DA3FF]/[0.03] transition-colors cursor-pointer"
              >
                <Box className="w-6 h-6 mx-auto text-slate-500 mb-2" />
                <div className="text-xs text-slate-300 font-medium">Upload 3D Meshes</div>
                <div className="text-[10.5px] text-slate-500 mt-1">.glb, .gltf, .obj, .fbx for real-time viewport preview</div>
              </div>
            ) : (
              filteredAssets.map((a) => (
                <div
                  key={a.id}
                  onClick={() => onSelectAsset(a)}
                  className="group p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.06] hover:bg-white/[0.06] hover:border-[#4DA3FF]/35 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#4DA3FF]/10 border border-[#4DA3FF]/20 flex items-center justify-center shrink-0">
                        <Box className="w-4 h-4 text-[#7CC0FF]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100 truncate">{a.name}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          .{a.file_format.toUpperCase()} • {formatBytes(a.file_size_bytes)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteAsset(a.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 p-1"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {tab === "textures" && (
          <>
            <div className="flex items-center justify-between px-0.5 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                PBR Texture Vault ({filteredTextures.length})
              </span>
              {activeTextureId && (
                <button
                  type="button"
                  onClick={() => onApplyTexture(null)}
                  className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <Button variant="primary" size="xs" onClick={onOpenPbrStudio} className="w-full mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              Generate PBR Maps (OpenCV)
            </Button>

            {/* Quick Procedural Starters */}
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              {[
                { style: "concrete", label: "+ Concrete" },
                { style: "oak", label: "+ Oak Wood" },
              ].map((m) => (
                <button
                  key={m.style}
                  type="button"
                  onClick={() => onCreateProceduralTexture(m.style, `Procedural ${m.style.charAt(0).toUpperCase()}${m.style.slice(1)}`)}
                  className="text-[10.5px] py-1 px-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-slate-300 transition-colors cursor-pointer"
                >
                  {m.label}
                </button>
              ))}
            </div>

            {filteredTextures.map((tex) => {
              const applied = tex.id === activeTextureId;
              return (
                <div
                  key={tex.id}
                  onClick={() => onApplyTexture(applied ? null : tex)}
                  className={cn(
                    "group p-2 rounded-xl border transition-all cursor-pointer",
                    applied
                      ? "bg-[#2DD4BF]/[0.1] border-[#2DD4BF]/45"
                      : "bg-white/[0.025] border-white/[0.06] hover:bg-white/[0.055] hover:border-white/[0.14]"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="relative w-11 h-11 rounded-lg overflow-hidden border border-white/[0.1] shrink-0 bg-black/40">
                      {tex.albedo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveBackendUrl(tex.albedo_url)}
                          alt={tex.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-700 to-slate-900" />
                      )}
                      {applied && (
                        <div className="absolute inset-0 bg-[#2DD4BF]/30 flex items-center justify-center">
                          <Check className="w-4 h-4 text-white drop-shadow" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-slate-100 truncate">{tex.name}</div>
                      <div className="flex items-center gap-1 mt-1">
                        <Badge variant="neutral">{tex.resolution}</Badge>
                        {tex.seamless && <Badge variant="cyan">Tileable</Badge>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-white/[0.05] text-[10px] text-slate-400">
                    <span className="font-mono">ALB • NRM • RGH • HGT • AO</span>
                    <div className="flex items-center gap-1">
                      {tex.pack_zip_url && (
                        <a
                          href={resolveBackendUrl(tex.pack_zip_url)}
                          onClick={(e) => e.stopPropagation()}
                          className="p-1 hover:text-[#7CC0FF]"
                          title="Download Packed PBR ZIP"
                        >
                          <Download className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteTexture(tex.id);
                        }}
                        className="p-1 opacity-0 group-hover:opacity-100 hover:text-red-400"
                        title="Delete texture set"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </aside>
  );
}
