"use client";

import { useEffect, useState } from "react";
import { getWsBase } from "@/lib/api";
import type { LocalHardwareSnapshot } from "@/lib/types";

export interface SocketJobUpdate {
  id: string;
  job_name: string;
  status: string;
  progress: number;
  eta_seconds: number;
  compute_mode: string;
  output_url: string;
  current_frame: number;
  frame_end: number;
}

export function useStudioSocket(enabled: boolean) {
  const [connected, setConnected] = useState(false);
  const [hardware, setHardware] = useState<LocalHardwareSnapshot | null>(null);
  const [jobTicks, setJobTicks] = useState<SocketJobUpdate[]>([]);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [ramHistory, setRamHistory] = useState<number[]>([]);

  useEffect(() => {
    if (!enabled) return;
    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      try {
        ws = new WebSocket(`${getWsBase()}/ws/studio`);
        ws.onopen = () => setConnected(true);
        ws.onclose = () => {
          setConnected(false);
          if (!cancelled) {
            retryTimer = setTimeout(connect, 3500);
          }
        };
        ws.onerror = () => {
          setConnected(false);
        };
        ws.onmessage = (evt) => {
          try {
            const data = JSON.parse(evt.data);
            if (data.type === "tick") {
              if (data.hardware) {
                const hw = data.hardware as LocalHardwareSnapshot;
                setHardware(hw);
                setCpuHistory((prev) => [...prev.slice(-23), hw.cpu.usage_pct]);
                setRamHistory((prev) => [...prev.slice(-23), hw.ram.usage_pct]);
              }
              if (Array.isArray(data.jobs)) {
                setJobTicks(data.jobs as SocketJobUpdate[]);
              }
            }
          } catch {
            // ignore malformed frames
          }
        };
      } catch {
        setConnected(false);
      }
    };

    connect();
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) ws.close();
    };
  }, [enabled]);

  return { connected, hardware, jobTicks, cpuHistory, ramHistory };
}
