from __future__ import annotations

import asyncio
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import cv2
import httpx
import numpy as np

from app.config import (
    RENDERS_DIR,
    SCRIPTS_DIR,
    detect_blender_path,
    detect_vray_path,
)
from app.database import ColabNode, RenderJob, SessionLocal
from app.services.pipeline_scripts import (
    build_cli_command_preview,
    generate_blender_render_script,
)

# Simple in-memory cancellation flags keyed by job.id
_CANCELLED_JOBS: set[str] = set()


def cancel_render_job(job_id: str) -> None:
    _CANCELLED_JOBS.add(job_id)


def _create_preview_render_frame(
    output_path: Path,
    job_name: str,
    width: int,
    height: int,
    compute_mode: str,
    device: str,
    samples: int,
    denoiser: str,
) -> Path:
    """Create a sleek diagnostic preview image when neither local Blender nor live Colab tunnel is attached."""
    pw = min(1280, max(640, width))
    ph = max(360, int(pw * (height / max(width, 1))))
    img = np.zeros((ph, pw, 3), dtype=np.uint8)

    # Radial futuristic studio dark background + architectural silhouette glow
    y, x = np.mgrid[0:ph, 0:pw].astype(np.float32)
    nx = (x - pw * 0.5) / (pw * 0.5)
    ny = (y - ph * 0.45) / (ph * 0.55)
    dist = np.sqrt(nx * nx + ny * ny)
    vignette = np.clip(1.0 - dist * 0.72, 0.12, 1.0)

    # Subtle cyan/indigo studio gradient
    b = np.clip(28 + vignette * 42 + np.maximum(0, -ny) * 18, 0, 255)
    g = np.clip(18 + vignette * 24 + np.maximum(0, 1 - abs(nx)) * 12, 0, 255)
    r = np.clip(16 + vignette * 18 + np.maximum(0, nx * 0.6) * 20, 0, 255)
    img[:, :, 0] = b.astype(np.uint8)
    img[:, :, 1] = g.astype(np.uint8)
    img[:, :, 2] = r.astype(np.uint8)

    # Perspective ground grid
    horizon = int(ph * 0.62)
    for i in range(-8, 9):
        cv2.line(img, (pw // 2 + i * 24, horizon), (pw // 2 + i * 165, ph), (62, 54, 48), 1, cv2.LINE_AA)
    for j in range(1, 9):
        yy = int(horizon + (j / 8.0) ** 1.8 * (ph - horizon))
        cv2.line(img, (0, yy), (pw, yy), (52, 46, 42), 1, cv2.LINE_AA)

    # Stylized architectural glass monolith render preview
    cx, cy = pw // 2, int(ph * 0.48)
    pts_left = np.array([[cx - 170, cy + 85], [cx - 170, cy - 95], [cx - 10, cy - 155], [cx - 10, cy + 120]], np.int32)
    pts_right = np.array([[cx - 10, cy + 120], [cx - 10, cy - 155], [cx + 150, cy - 82], [cx + 150, cy + 88]], np.int32)
    pts_top = np.array([[cx - 170, cy - 95], [cx - 10, cy - 155], [cx + 150, cy - 82], [cx + 10, cy - 30]], np.int32)
    cv2.fillPoly(img, [pts_left], (72, 64, 58))
    cv2.fillPoly(img, [pts_right], (118, 86, 52))
    cv2.fillPoly(img, [pts_top], (156, 134, 112))
    cv2.polylines(img, [pts_left, pts_right, pts_top], True, (240, 200, 120), 1, cv2.LINE_AA)

    # Soft accent halo ring
    cv2.ellipse(img, (cx, horizon + 6), (225, 28), 0, 0, 360, (245, 192, 92), 1, cv2.LINE_AA)

    # HUD overlay text
    label_mode = "COLAB T4 GPU (OFFLOAD PREVIEW)" if compute_mode == "colab" else "LOCAL WORKSTATION (DRY-RUN PREVIEW)"
    cv2.putText(img, label_mode, (32, 46), cv2.FONT_HERSHEY_SIMPLEX, 0.62, (255, 212, 110), 1, cv2.LINE_AA)
    cv2.putText(img, f"JOB: {job_name}", (32, 82), cv2.FONT_HERSHEY_SIMPLEX, 0.78, (242, 244, 248), 2, cv2.LINE_AA)
    meta = f"{width}x{height}  |  {samples} SPP  |  {device}  |  DENOISE: {denoiser}"
    cv2.putText(img, meta, (32, ph - 32), cv2.FONT_HERSHEY_SIMPLEX, 0.54, (195, 204, 216), 1, cv2.LINE_AA)
    note = "Connect Colab_Render_Node.ipynb tunnel or install Blender CLI for pixel-exact path tracing"
    cv2.putText(img, note, (32, ph - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (130, 142, 158), 1, cv2.LINE_AA)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(output_path), img)
    return output_path


def _append_log(db, job: RenderJob, message: str) -> None:
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    existing = job.logs or ""
    job.logs = f"{existing}[{ts}] {message}\n"
    job.updated_at = datetime.now(timezone.utc)
    db.commit()


async def dispatch_render_job(job_id: str, scene_file_path: str = "") -> None:
    """Execute a render job either on a live Google Colab T4 node or via local headless CLI."""
    db = SessionLocal()
    try:
        job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
        if not job:
            return

        job_dir = RENDERS_DIR / job.id
        job_dir.mkdir(parents=True, exist_ok=True)
        out_ext = "exr" if job.output_format == "OPEN_EXR" else job.output_format.lower()
        output_path = job_dir / f"{job.id}_final.{out_ext}"
        script_path = SCRIPTS_DIR / f"{job.id}_render.py"

        import_model = (
            scene_file_path
            if scene_file_path and Path(scene_file_path).suffix.lower() in {".obj", ".fbx", ".glb", ".gltf"}
            else None
        )
        script_content = generate_blender_render_script(
            output_path=str(output_path),
            width=job.width,
            height=job.height,
            samples=job.samples,
            engine=job.engine,
            device=job.device,
            denoiser=job.denoiser,
            use_denoiser=job.use_denoiser,
            output_format=job.output_format,
            frame_start=job.frame_start,
            frame_end=job.frame_end,
            import_model_path=import_model,
        )
        script_path.write_text(script_content, encoding="utf-8")

        job.command_preview = build_cli_command_preview(
            source_software=job.source_software,
            compute_mode=job.compute_mode,
            scene_filename=job.scene_filename,
            output_path=str(output_path),
            script_path=str(script_path),
            engine=job.engine,
            device=job.device,
            width=job.width,
            height=job.height,
            samples=job.samples,
            denoiser=job.denoiser if job.use_denoiser else "NONE",
        )
        db.commit()

        if job.compute_mode == "colab":
            await _run_colab_offload(db, job, scene_file_path, script_path, output_path)
        else:
            await _run_local_cli(db, job, scene_file_path, script_path, output_path)
    except Exception as exc:
        job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
        if job:
            job.status = "failed"
            job.error_message = str(exc)
            _append_log(db, job, f"ERROR: {exc}")
    finally:
        _CANCELLED_JOBS.discard(job_id)
        db.close()


async def _run_colab_offload(db, job: RenderJob, scene_file_path: str, script_path: Path, output_path: Path) -> None:
    node = (
        db.query(ColabNode)
        .filter(ColabNode.status.in_(["online", "busy"]))
        .order_by(ColabNode.last_heartbeat.desc())
        .first()
    )
    if node and node.tunnel_url.startswith("http"):
        job.status = "uploading"
        job.progress = 8.0
        _append_log(db, job, f"Connecting to Colab node '{node.name}' ({node.tunnel_url})...")
        headers = {"Authorization": f"Bearer {node.auth_token}"} if node.auth_token else {}
        payload_meta = {
            "job_name": job.job_name,
            "engine": job.engine,
            "device": job.device,
            "denoiser": job.denoiser,
            "use_denoiser": job.use_denoiser,
            "width": job.width,
            "height": job.height,
            "samples": job.samples,
            "frame_start": job.frame_start,
            "frame_end": job.frame_end,
            "output_format": job.output_format,
        }
        async with httpx.AsyncClient(timeout=120.0) as client:
            files = {"script": (script_path.name, script_path.read_bytes(), "text/x-python")}
            if scene_file_path and Path(scene_file_path).is_file():
                p = Path(scene_file_path)
                files["scene"] = (p.name, p.read_bytes(), "application/octet-stream")
            resp = await client.post(
                f"{node.tunnel_url.rstrip('/')}/render",
                data={"metadata": json.dumps(payload_meta)},
                files=files,
                headers=headers,
            )
            resp.raise_for_status()
            remote = resp.json()
            remote_id = remote.get("job_id", "")
            job.remote_job_id = remote_id
            job.status = "rendering"
            job.progress = 20.0
            _append_log(db, job, f"Uploaded to Colab T4 GPU. Remote job ID: {remote_id}")

            # Poll remote Colab node until done
            while True:
                if job.id in _CANCELLED_JOBS:
                    await client.post(f"{node.tunnel_url.rstrip('/')}/jobs/{remote_id}/cancel", headers=headers)
                    job.status = "cancelled"
                    _append_log(db, job, "Job cancelled by user.")
                    return

                await asyncio.sleep(2.0)
                st = await client.get(f"{node.tunnel_url.rstrip('/')}/jobs/{remote_id}", headers=headers)
                if st.status_code != 200:
                    continue
                data = st.json()
                job.progress = float(data.get("progress", job.progress))
                job.eta_seconds = int(data.get("eta_seconds", 0))
                job.current_frame = int(data.get("current_frame", job.current_frame))
                if data.get("last_log"):
                    _append_log(db, job, f"[COLAB] {data['last_log']}")
                if data.get("status") == "completed":
                    job.status = "downloading"
                    job.progress = 95.0
                    _append_log(db, job, "Downloading rendered frame from Colab T4...")
                    dl = await client.get(f"{node.tunnel_url.rstrip('/')}/download/{remote_id}", headers=headers)
                    dl.raise_for_status()
                    output_path.write_bytes(dl.content)
                    job.output_path = str(output_path)
                    job.output_url = f"/storage/renders/{job.id}/{output_path.name}"
                    job.preview_url = job.output_url
                    job.status = "completed"
                    job.progress = 100.0
                    job.eta_seconds = 0
                    _append_log(db, job, f"Saved locally -> {output_path.name}")
                    return
                if data.get("status") == "failed":
                    job.status = "failed"
                    job.error_message = data.get("error", "Remote Colab render failed")
                    _append_log(db, job, f"[COLAB ERROR] {job.error_message}")
                    return
    else:
        # Safe simulation/staging mode when Colab tunnel is not yet connected
        _append_log(db, job, "No active Colab tunnel registered — staging render package & preview.")
        _append_log(db, job, f"Generated bpy script -> {script_path.name}")
        total_steps = 8
        for step in range(1, total_steps + 1):
            if job.id in _CANCELLED_JOBS:
                job.status = "cancelled"
                _append_log(db, job, "Job cancelled.")
                return
            job.status = "uploading" if step == 1 else "rendering"
            job.progress = round((step / total_steps) * 92.0, 1)
            job.eta_seconds = max(0, (total_steps - step) * 1)
            _append_log(
                db,
                job,
                f"Colab T4 Pipeline Stage {step}/{total_steps} ({job.engine.upper()} | {job.samples} spp | {job.denoiser if job.use_denoiser else 'No Denoise'})",
            )
            await asyncio.sleep(0.55)

        preview_png = output_path.with_suffix(".png")
        _create_preview_render_frame(
            preview_png,
            job.job_name,
            job.width,
            job.height,
            "colab",
            job.device,
            job.samples,
            job.denoiser if job.use_denoiser else "NONE",
        )
        job.output_path = str(preview_png)
        job.output_url = f"/storage/renders/{job.id}/{preview_png.name}"
        job.preview_url = job.output_url
        job.status = "completed"
        job.progress = 100.0
        job.eta_seconds = 0
        _append_log(db, job, "Staged preview ready. Launch Colab_Render_Node.ipynb to run real T4 GPU Cycles/V-Ray renders.")


async def _run_local_cli(db, job: RenderJob, scene_file_path: str, script_path: Path, output_path: Path) -> None:
    blender_bin = detect_blender_path()
    vray_bin = detect_vray_path()

    # Prefer real local CLI only when both binary and actual scene file exist
    if job.source_software in {"vray"} and vray_bin and scene_file_path and Path(scene_file_path).is_file():
        cmd = [
            vray_bin,
            f"-sceneFile={scene_file_path}",
            f"-imgFile={output_path}",
            f"-imgWidth={job.width}",
            f"-imgHeight={job.height}",
            "-display=0",
        ]
        job.status = "rendering"
        job.progress = 15.0
        _append_log(db, job, f"Executing local V-Ray Standalone: {' '.join(cmd)}")
        proc = await asyncio.to_thread(subprocess.run, cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise RuntimeError(proc.stderr[-600:] or "V-Ray exited with non-zero code")
        job.output_path = str(output_path)
        job.output_url = f"/storage/renders/{job.id}/{output_path.name}"
        job.preview_url = job.output_url
        job.status = "completed"
        job.progress = 100.0
        job.eta_seconds = 0
        _append_log(db, job, f"Local V-Ray render complete -> {output_path.name}")
        return

    if blender_bin and scene_file_path and Path(scene_file_path).is_file() and Path(scene_file_path).suffix.lower() == ".blend":
        cmd = [blender_bin, "--background", scene_file_path, "--python", str(script_path)]
        job.status = "rendering"
        job.progress = 15.0
        _append_log(db, job, f"Executing local Blender CLI: {' '.join(cmd)}")
        proc = await asyncio.to_thread(subprocess.run, cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise RuntimeError(proc.stderr[-600:] or "Blender CLI exited with non-zero code")
        job.output_path = str(output_path)
        job.output_url = f"/storage/renders/{job.id}/{output_path.name}"
        job.preview_url = job.output_url
        job.status = "completed"
        job.progress = 100.0
        job.eta_seconds = 0
        _append_log(db, job, f"Local Blender render complete -> {output_path.name}")
        return

    # Dry-run fallback keeps laptops cool and demonstrates exact CLI workflow
    _append_log(
        db,
        job,
        "Local Blender/V-Ray CLI or scene file not attached — generating lightweight dry-run preview (recommended: offload heavy renders to Colab T4).",
    )
    for step in range(1, 6):
        if job.id in _CANCELLED_JOBS:
            job.status = "cancelled"
            return
        job.status = "rendering"
        job.progress = round((step / 5.0) * 90.0, 1)
        job.eta_seconds = max(0, 5 - step)
        _append_log(db, job, f"Dry-run pass {step}/5 completed.")
        await asyncio.sleep(0.45)

    preview_png = output_path.with_suffix(".png")
    _create_preview_render_frame(
        preview_png,
        job.job_name,
        job.width,
        job.height,
        "local",
        job.device,
        job.samples,
        job.denoiser if job.use_denoiser else "NONE",
    )
    job.output_path = str(preview_png)
    job.output_url = f"/storage/renders/{job.id}/{preview_png.name}"
    job.preview_url = job.output_url
    job.status = "completed"
    job.progress = 100.0
    job.eta_seconds = 0
    _append_log(db, job, "Dry-run preview saved.")
