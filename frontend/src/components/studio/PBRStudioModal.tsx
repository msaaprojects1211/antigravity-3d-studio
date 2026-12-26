"use client";

import { useState } from "react";
import { Download, Loader2, Sparkles, Upload, X } from "lucide-react";
import { Badge, Button, Input, Select, Switch } from "@/components/ui/primitives";
import type { TextureSetItem } from "@/lib/types";
import { resolveBackendUrl } from "@/lib/utils";

interface PBRStudioModalProps {
  open: boolean;
  onClose: () => void;
  onGenerate: (form: FormData) => Promise<TextureSetItem | null>;
  onApplyToViewport: (tex: TextureSetItem) => void;
}

export function PBRStudioModal({ open, onClose, onGenerate, onApplyToViewport }: PBRStudioModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("Custom Architectural Material");
  const [category, setCategory] = useState("surface");
  const [resolution, setResolution] = useState("2K");
  const [seamless, setSeamless] = useState(true);
  const [normalStrength, setNormalStrength] = useState(1.6);
  const [roughnessContrast, setRoughnessContrast] = useState(1.15);
  const [invertRoughness, setInvertRoughness] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TextureSetItem | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Upload a diffuse / albedo image first.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("name", name);
      form.append("category", category);
      form.append("resolution", resolution);
      form.append("seamless", String(seamless));
      form.append("normal_strength", String(normalStrength));
      form.append("roughness_contrast", String(roughnessContrast));
      form.append("invert_roughness", String(invertRoughness));
      const created = await onGenerate(form);
      if (created) setResult(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate PBR maps.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl glass-panel border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-violet-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">PBR Material & Map Generator</h2>
              <p className="text-[11px] text-slate-400">
                Generates Seamless Albedo, Normal, Roughness, Height & AO locally via Python OpenCV + NumPy
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <label className="block border border-dashed border-white/[0.18] hover:border-[#4DA3FF]/60 rounded-xl p-5 text-center cursor-pointer bg-white/[0.02] transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
                <Upload className="w-6 h-6 mx-auto text-[#7CC0FF] mb-2" />
                <div className="text-xs font-medium text-white">{file ? file.name : "Upload Diffuse / Albedo Image"}</div>
                <div className="text-[10.5px] text-slate-400 mt-1">PNG, JPG, WEBP, TIFF (up to 4K/8K target)</div>
              </label>

              <div>
                <label className="text-[10.5px] text-slate-400 block mb-1">Material Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10.5px] text-slate-400 block mb-1">Category</label>
                  <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="surface">Surface</option>
                    <option value="concrete">Concrete</option>
                    <option value="wood">Wood</option>
                    <option value="stone">Stone</option>
                    <option value="metal">Metal</option>
                    <option value="fabric">Fabric</option>
                  </Select>
                </div>
                <div>
                  <label className="text-[10.5px] text-slate-400 block mb-1">Export Resolution</label>
                  <Select value={resolution} onChange={(e) => setResolution(e.target.value)}>
                    <option value="1K">1K (1024px)</option>
                    <option value="2K">2K (2048px)</option>
                    <option value="4K">4K (4096px)</option>
                    <option value="8K">8K Target</option>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-slate-300">Normal Map Strength</span>
                  <span className="font-mono text-[#7CC0FF]">{normalStrength.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={4}
                  step={0.1}
                  value={normalStrength}
                  onChange={(e) => setNormalStrength(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-slate-300">Roughness Contrast</span>
                  <span className="font-mono text-[#7CC0FF]">{roughnessContrast.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={2.2}
                  step={0.05}
                  value={roughnessContrast}
                  onChange={(e) => setRoughnessContrast(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="pt-1 space-y-2.5">
                <Switch checked={seamless} onCheckedChange={setSeamless} label="Auto-make Seamless Tileable" />
                <Switch checked={invertRoughness} onCheckedChange={setInvertRoughness} label="Invert Luminance → Roughness" />
              </div>

              {error && <div className="text-[11px] text-red-400">{error}</div>}

              <Button type="submit" variant="primary" size="md" className="w-full mt-2" disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {loading ? "Generating PBR Maps..." : "Generate Full PBR Pack"}
              </Button>
            </div>
          </form>

          {result && (
            <div className="space-y-3 pt-4 border-t border-white/[0.08]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white">{result.name}</span>
                  <Badge variant="cyan">{result.resolution} Ready</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="cyan"
                    size="xs"
                    onClick={() => {
                      onApplyToViewport(result);
                      onClose();
                    }}
                  >
                    Apply to 3D Viewport
                  </Button>
                  {result.pack_zip_url && (
                    <a
                      href={resolveBackendUrl(result.pack_zip_url)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-white/[0.08] border border-white/[0.12] text-[11px] text-white"
                    >
                      <Download className="w-3 h-3" /> Download ZIP
                    </a>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[
                  { label: "Albedo", url: result.albedo_url },
                  { label: "Normal", url: result.normal_url },
                  { label: "Roughness", url: result.roughness_url },
                  { label: "Height", url: result.height_url },
                  { label: "AO", url: result.ao_url },
                ].map((m) => (
                  <div key={m.label} className="rounded-lg border border-white/[0.08] overflow-hidden bg-black/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveBackendUrl(m.url)} alt={m.label} className="w-full aspect-square object-cover" />
                    <div className="text-center text-[10px] font-mono text-slate-300 py-1">{m.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
