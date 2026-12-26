"use client";

import { useEffect, useState } from "react";
import { Check, Cloud, Copy, Download, Globe, Radio, RefreshCw, Terminal, Trash2, X } from "lucide-react";
import { Badge, Button, Input } from "@/components/ui/primitives";
import type { ColabNodeItem } from "@/lib/types";
import { getApiBase, setApiBase } from "@/lib/utils";

interface ColabBridgeModalProps {
  open: boolean;
  onClose: () => void;
  nodes: ColabNodeItem[];
  notebookDownloadUrl: string;
  onRegisterNode: (payload: { name: string; tunnel_url: string; auth_token: string }) => Promise<void>;
  onPingNode: (id: string) => Promise<void>;
  onDeleteNode: (id: string) => Promise<void>;
}

const CLI_SNIPPETS = [
  { label: "Provision T4 GPU", cmd: "colab new --gpu T4" },
  { label: "Upload .blend", cmd: "colab upload scene.blend /content/studio/scene.blend" },
  { label: "Headless OptiX Render", cmd: 'colab run "blender --background /content/studio/scene.blend --cycles-device OPTIX -f 1"' },
  { label: "Stop Runtime", cmd: "colab stop" },
];

export function ColabBridgeModal({
  open,
  onClose,
  nodes,
  notebookDownloadUrl,
  onRegisterNode,
  onPingNode,
  onDeleteNode,
}: ColabBridgeModalProps) {
  const [name, setName] = useState("Colab T4 Worker #1");
  const [tunnelUrl, setTunnelUrl] = useState("");
  const [authToken, setAuthToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [apiUrl, setApiUrl] = useState("http://127.0.0.1:8000");
  const [apiSaved, setApiSaved] = useState(false);

  useEffect(() => {
    if (open) setApiUrl(getApiBase());
  }, [open]);

  if (!open) return null;

  const handleSaveApiUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setApiBase(apiUrl);
    setApiSaved(true);
    setTimeout(() => setApiSaved(false), 1800);
    window.location.reload();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tunnelUrl.trim()) return;
    setSaving(true);
    try {
      await onRegisterNode({ name, tunnel_url: tunnelUrl.trim(), auth_token: authToken.trim() });
      setTunnelUrl("");
      setAuthToken("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl glass-panel border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2DD4BF]/15 border border-[#2DD4BF]/35 flex items-center justify-center">
              <Cloud className="w-4 h-4 text-[#5EEAD4]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Google Colab T4 GPU Bridge</h2>
              <p className="text-[11px] text-slate-400">Free Cloudflare Quick Tunnel worker for Blender, SketchUp (.obj/.fbx) & V-Ray</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Hosted Website Backend Endpoint */}
          <form onSubmit={handleSaveApiUrl} className="p-3.5 rounded-xl bg-[#4DA3FF]/[0.06] border border-[#4DA3FF]/25 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Globe className="w-3.5 h-3.5 text-[#7CC0FF]" />
                Hosted Website Backend URL
              </div>
              <Badge variant="blue">Saved Locally</Badge>
            </div>
            <p className="text-[10.5px] text-slate-400">
              Using this site on Cloudflare/GitHub Pages? Paste your local FastAPI Cloudflare Tunnel URL (<span className="font-mono text-slate-300">cloudflared tunnel --url http://127.0.0.1:8000</span>) or keep <span className="font-mono text-slate-300">http://127.0.0.1:8000</span> on your PC.
            </p>
            <div className="flex gap-2">
              <Input
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="http://127.0.0.1:8000 or https://xxxx.trycloudflare.com"
              />
              <Button type="submit" variant="primary" size="sm">
                {apiSaved ? <Check className="w-3.5 h-3.5" /> : "Save"}
              </Button>
            </div>
          </form>

          {/* Step 1 */}
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-white">Step 1 — Launch Free Colab T4 Node</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Download and open `Colab_Render_Node.ipynb` in Google Colab, select <strong className="text-[#5EEAD4]">T4 GPU</strong>, and run all 4 cells.
              </div>
            </div>
            <a
              href={notebookDownloadUrl}
              download="Colab_Render_Node.ipynb"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#2DD4BF]/15 hover:bg-[#2DD4BF]/25 border border-[#2DD4BF]/40 text-xs font-medium text-[#5EEAD4] shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download .ipynb
            </a>
          </div>

          {/* Step 2: Register Tunnel */}
          <form onSubmit={handleSubmit} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
            <div className="text-xs font-semibold text-white">Step 2 — Connect Cloudflare Tunnel URL</div>
            <div className="grid sm:grid-cols-2 gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Worker Name" />
              <Input
                value={authToken}
                onChange={(e) => setAuthToken(e.target.value)}
                placeholder="Auth Token (from Cell 4)"
              />
            </div>
            <div className="flex gap-2">
              <Input
                value={tunnelUrl}
                onChange={(e) => setTunnelUrl(e.target.value)}
                placeholder="https://xxxx-xxxx.trycloudflare.com"
              />
              <Button type="submit" variant="cyan" size="sm" disabled={saving}>
                <Radio className="w-3.5 h-3.5" />
                {saving ? "Probing..." : "Connect"}
              </Button>
            </div>
          </form>

          {/* Registered Nodes */}
          {nodes.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Registered Workers</div>
              {nodes.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-black/30 border border-white/[0.08] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-white truncate">{n.name}</span>
                      <Badge variant={n.status === "online" || n.status === "busy" ? "cyan" : "neutral"}>
                        {n.status}
                      </Badge>
                    </div>
                    <div className="text-[10.5px] font-mono text-slate-400 truncate mt-0.5">{n.tunnel_url}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => onPingNode(n.id)} title="Refresh Telemetry">
                      <RefreshCw className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => onDeleteNode(n.id)} title="Remove">
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Direct Colab CLI Alternative */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Terminal className="w-3.5 h-3.5" />
              Direct Colab CLI Workflow
            </div>
            <div className="grid gap-1.5">
              {CLI_SNIPPETS.map((s) => (
                <div
                  key={s.label}
                  className="px-3 py-2 rounded-lg bg-[#06070A] border border-white/[0.07] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500">{s.label}</div>
                    <div className="text-[11px] font-mono text-[#7CC0FF] truncate">{s.cmd}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(s.cmd);
                      setCopiedCmd(s.cmd);
                      setTimeout(() => setCopiedCmd(null), 1200);
                    }}
                    className="text-slate-400 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedCmd === s.cmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
