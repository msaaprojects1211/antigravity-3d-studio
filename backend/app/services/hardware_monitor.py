from __future__ import annotations

import platform
import subprocess
from datetime import datetime, timezone
from typing import Any

import psutil

from app.config import (
    detect_blender_path,
    detect_cloudflared,
    detect_colab_cli,
    detect_vray_path,
)


def _read_gpu_via_gputil() -> list[dict[str, Any]]:
    try:
        import GPUtil  # type: ignore

        gpus = GPUtil.getGPUs()
        results = []
        for g in gpus:
            results.append(
                {
                    "id": g.id,
                    "name": g.name,
                    "load_pct": round(float(g.load) * 100.0, 1),
                    "memory_used_mb": round(float(g.memoryUsed), 1),
                    "memory_total_mb": round(float(g.memoryTotal), 1),
                    "memory_util_pct": round((float(g.memoryUsed) / max(float(g.memoryTotal), 1.0)) * 100.0, 1),
                    "temperature_c": round(float(g.temperature), 1) if g.temperature is not None else None,
                    "source": "gputil",
                }
            )
        return results
    except Exception:
        return []


def _read_gpu_via_nvidia_smi() -> list[dict[str, Any]]:
    try:
        cmd = [
            "nvidia-smi",
            "--query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu",
            "--format=csv,noheader,nounits",
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=2.5, check=False)
        if proc.returncode != 0 or not proc.stdout.strip():
            return []
        results = []
        for line in proc.stdout.strip().splitlines():
            parts = [p.strip() for p in line.split(",")]
            if len(parts) < 6:
                continue
            idx, name, util, mem_used, mem_total, temp = parts[:6]
            used_f = float(mem_used)
            total_f = float(mem_total)
            results.append(
                {
                    "id": int(idx),
                    "name": name,
                    "load_pct": round(float(util), 1),
                    "memory_used_mb": round(used_f, 1),
                    "memory_total_mb": round(total_f, 1),
                    "memory_util_pct": round((used_f / max(total_f, 1.0)) * 100.0, 1),
                    "temperature_c": round(float(temp), 1) if temp.replace(".", "", 1).isdigit() else None,
                    "source": "nvidia-smi",
                }
            )
        return results
    except Exception:
        return []


def get_local_hardware_snapshot() -> dict[str, Any]:
    mem = psutil.virtual_memory()
    disk = psutil.disk_usage("/") if platform.system() != "Windows" else psutil.disk_usage("C:\\")
    cpu_pct = psutil.cpu_percent(interval=None)
    cpu_freq = psutil.cpu_freq()

    gpus = _read_gpu_via_gputil()
    if not gpus:
        gpus = _read_gpu_via_nvidia_smi()

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "platform": f"{platform.system()} {platform.release()}",
        "hostname": platform.node(),
        "cpu": {
            "usage_pct": round(float(cpu_pct), 1),
            "cores_physical": psutil.cpu_count(logical=False) or 1,
            "cores_logical": psutil.cpu_count(logical=True) or 1,
            "frequency_mhz": round(float(cpu_freq.current), 0) if cpu_freq else None,
        },
        "ram": {
            "used_gb": round(mem.used / (1024**3), 2),
            "total_gb": round(mem.total / (1024**3), 2),
            "available_gb": round(mem.available / (1024**3), 2),
            "usage_pct": round(float(mem.percent), 1),
        },
        "disk": {
            "used_gb": round(disk.used / (1024**3), 1),
            "total_gb": round(disk.total / (1024**3), 1),
            "usage_pct": round(float(disk.percent), 1),
        },
        "gpus": gpus,
        "tools": {
            "blender_path": detect_blender_path(),
            "vray_path": detect_vray_path(),
            "colab_cli": detect_colab_cli(),
            "cloudflared": detect_cloudflared(),
        },
    }
