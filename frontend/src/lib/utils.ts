import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

export function formatETA(seconds: number): string {
  if (!seconds || seconds <= 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatPolys(count: number): string {
  if (!count) return "—";
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(0)}K`;
  return `${count}`;
}

export const DEFAULT_API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const STORAGE_KEY_API = "antigravity_3d_api_base";

export function getApiBase(): string {
  if (typeof window !== "undefined") {
    const saved = window.localStorage.getItem(STORAGE_KEY_API);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/$/, "");
    }
  }
  return DEFAULT_API_BASE;
}

export function setApiBase(url: string): void {
  if (typeof window !== "undefined") {
    const clean = url.trim().replace(/\/$/, "");
    if (!clean) {
      window.localStorage.removeItem(STORAGE_KEY_API);
    } else {
      window.localStorage.setItem(STORAGE_KEY_API, clean);
    }
  }
}

export function resolveBackendUrl(path: string): string {
  if (!path) return "";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("blob:") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  const base = getApiBase();
  return `${base}${path.startsWith("/") ? "" : "/"}${path}`;
}
