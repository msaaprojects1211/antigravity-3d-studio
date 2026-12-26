from __future__ import annotations

import zipfile
from pathlib import Path

import cv2
import numpy as np


def _make_seamless_offset(img: np.ndarray, blend_width_ratio: float = 0.22) -> np.ndarray:
    """Create a seamless tileable texture using half-shift cosine cross-fade blending."""
    h, w = img.shape[:2]
    shifted = np.roll(img, shift=(h // 2, w // 2), axis=(0, 1)).astype(np.float32)
    base = img.astype(np.float32)

    bw = max(8, int(w * blend_width_ratio))
    bh = max(8, int(h * blend_width_ratio))

    # Build diamond/edge weight mask that favors `shifted` along the original outer edges
    # and `base` near the center seam of the shifted image.
    wx = np.ones(w, dtype=np.float32)
    ramp_x = 0.5 * (1.0 - np.cos(np.linspace(0, np.pi, bw, dtype=np.float32)))
    wx[:bw] = ramp_x
    wx[-bw:] = ramp_x[::-1]

    wy = np.ones(h, dtype=np.float32)
    ramp_y = 0.5 * (1.0 - np.cos(np.linspace(0, np.pi, bh, dtype=np.float32)))
    wy[:bh] = ramp_y
    wy[-bh:] = ramp_y[::-1]

    mask = np.outer(wy, wx)
    if img.ndim == 3:
        mask = mask[:, :, None]

    blended = shifted * (1.0 - mask) + base * mask
    return np.clip(blended, 0, 255).astype(np.uint8)


def _generate_normal_map(gray: np.ndarray, strength: float = 1.6) -> np.ndarray:
    """Compute a tangent-space RGB normal map (OpenGL +Y up) using Sobel gradients."""
    norm_gray = gray.astype(np.float32) / 255.0
    norm_gray = cv2.GaussianBlur(norm_gray, (3, 3), 0)

    dx = cv2.Sobel(norm_gray, cv2.CV_32F, 1, 0, ksize=3) * strength
    dy = cv2.Sobel(norm_gray, cv2.CV_32F, 0, 1, ksize=3) * strength
    dz = np.ones_like(norm_gray)

    length = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-8
    nx = (-dx / length) * 0.5 + 0.5
    ny = (dy / length) * 0.5 + 0.5
    nz = (dz / length) * 0.5 + 0.5

    # OpenCV saves BGR; pack (nz, ny, nx) so PNG reads as RGB(nx, ny, nz)
    normal_bgr = np.stack([nz, ny, nx], axis=-1)
    return np.clip(normal_bgr * 255.0, 0, 255).astype(np.uint8)


def _generate_roughness_map(gray: np.ndarray, contrast: float = 1.15, invert: bool = True) -> np.ndarray:
    """Estimate a PBR roughness map from luminance + micro-detail high-pass."""
    f = gray.astype(np.float32) / 255.0
    base = 1.0 - f if invert else f

    blur = cv2.GaussianBlur(f, (0, 0), sigmaX=4.0)
    micro_detail = np.clip((f - blur) * 1.4 + 0.5, 0.0, 1.0)
    rough = 0.72 * base + 0.28 * micro_detail

    # Apply contrast curve centered around 0.5
    rough = (rough - 0.5) * contrast + 0.5
    rough = np.clip(rough, 0.06, 0.96)
    return (rough * 255.0).astype(np.uint8)


def _generate_height_map(gray: np.ndarray) -> np.ndarray:
    """Generate a normalized height/displacement map with subtle bilateral smoothing."""
    smooth = cv2.bilateralFilter(gray, d=5, sigmaColor=24, sigmaSpace=24)
    min_v, max_v = float(smooth.min()), float(smooth.max())
    if max_v - min_v < 1e-3:
        return smooth
    stretched = (smooth.astype(np.float32) - min_v) / (max_v - min_v)
    return np.clip(stretched * 255.0, 0, 255).astype(np.uint8)


def _generate_ao_map(gray: np.ndarray) -> np.ndarray:
    """Approximate crevice Ambient Occlusion using multi-scale local contrast darkening."""
    f = gray.astype(np.float32) / 255.0
    blur_small = cv2.GaussianBlur(f, (0, 0), sigmaX=3.0)
    blur_med = cv2.GaussianBlur(f, (0, 0), sigmaX=12.0)
    blur_large = cv2.GaussianBlur(f, (0, 0), sigmaX=28.0)

    cavities = (
        np.clip(f - blur_small, -0.5, 0.0) * 1.4
        + np.clip(f - blur_med, -0.5, 0.0) * 1.0
        + np.clip(f - blur_large, -0.5, 0.0) * 0.6
    )
    ao = np.clip(1.0 + cavities, 0.25, 1.0)
    return (ao * 255.0).astype(np.uint8)


def _resize_to_preset(img: np.ndarray, resolution: str) -> np.ndarray:
    targets = {
        "512": 512,
        "1K": 1024,
        "2K": 2048,
        "4K": 4096,
        "8K": 4096,  # Keep memory safe locally; metadata tags 8K target if upscaled on Colab
    }
    target = targets.get(resolution.upper(), 1024)
    h, w = img.shape[:2]
    if max(h, w) == target or resolution.upper() == "ORIGINAL":
        return img
    scale = target / float(max(h, w))
    new_w = max(64, int(round(w * scale)))
    new_h = max(64, int(round(h * scale)))
    interp = cv2.INTER_AREA if scale < 1.0 else cv2.INTER_CUBIC
    return cv2.resize(img, (new_w, new_h), interpolation=interp)


def build_pbr_texture_set(
    source_image_path: Path,
    output_dir: Path,
    slug: str,
    resolution: str = "2K",
    seamless: bool = True,
    normal_strength: float = 1.6,
    roughness_contrast: float = 1.15,
    invert_roughness: bool = True,
) -> dict[str, Path]:
    """Generate full PBR map set (Albedo, Normal, Roughness, Height, AO) + packed ZIP."""
    output_dir.mkdir(parents=True, exist_ok=True)
    img_bgr = cv2.imread(str(source_image_path), cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise ValueError(f"Could not decode image: {source_image_path}")

    img_bgr = _resize_to_preset(img_bgr, resolution)
    if seamless:
        img_bgr = _make_seamless_offset(img_bgr)

    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    albedo_path = output_dir / f"{slug}_albedo.png"
    normal_path = output_dir / f"{slug}_normal.png"
    roughness_path = output_dir / f"{slug}_roughness.png"
    height_path = output_dir / f"{slug}_height.png"
    ao_path = output_dir / f"{slug}_ao.png"
    zip_path = output_dir / f"{slug}_pbr_pack.zip"

    cv2.imwrite(str(albedo_path), img_bgr)
    cv2.imwrite(str(normal_path), _generate_normal_map(gray, strength=normal_strength))
    cv2.imwrite(
        str(roughness_path),
        _generate_roughness_map(gray, contrast=roughness_contrast, invert=invert_roughness),
    )
    cv2.imwrite(str(height_path), _generate_height_map(gray))
    cv2.imwrite(str(ao_path), _generate_ao_map(gray))

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in (albedo_path, normal_path, roughness_path, height_path, ao_path):
            zf.write(p, arcname=p.name)

    return {
        "albedo": albedo_path,
        "normal": normal_path,
        "roughness": roughness_path,
        "height": height_path,
        "ao": ao_path,
        "zip": zip_path,
    }


def generate_procedural_starter_albedo(style: str, output_path: Path, size: int = 512) -> Path:
    """Create sleek, realistic procedural starter textures (concrete, oak, travertine, brushed_metal)."""
    rng = np.random.default_rng(abs(hash(style)) % (2**32))
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)

    if style == "concrete":
        base = np.full((size, size), 132.0, dtype=np.float32)
        noise_coarse = cv2.GaussianBlur(rng.normal(0, 26, (size, size)).astype(np.float32), (0, 0), 18)
        noise_med = cv2.GaussianBlur(rng.normal(0, 18, (size, size)).astype(np.float32), (0, 0), 5)
        noise_fine = rng.normal(0, 5.5, (size, size)).astype(np.float32)
        lum = np.clip(base + noise_coarse + noise_med + noise_fine, 72, 195)
        # Subtle panel joints
        lum[:: size // 2, :] *= 0.72
        lum[:, :: size // 2] *= 0.78
        img = np.stack([lum * 1.01, lum * 0.99, lum * 0.96], axis=-1)
    elif style == "oak":
        warp = cv2.GaussianBlur(rng.normal(0, 6.0, (size, size)).astype(np.float32), (0, 0), 14)
        rings = np.sin((x / 11.0 + warp * 0.16) * 2.0 * np.pi) * 0.5 + 0.5
        grain = cv2.GaussianBlur(rng.normal(0, 10, (size, size)).astype(np.float32), (3, 35), 0)
        v = np.clip(115 + rings * 58 + grain, 55, 210)
        # BGR warm architectural oak
        img = np.stack([v * 0.48, v * 0.70, v * 0.96], axis=-1)
    elif style == "travertine":
        streak = cv2.GaussianBlur(rng.normal(0, 28, (size, size)).astype(np.float32), (41, 3), 0)
        pores = (rng.random((size, size)) > 0.985).astype(np.float32) * -42.0
        pores = cv2.GaussianBlur(pores, (7, 3), 0)
        wave = np.sin((y / 38.0 + streak * 0.015) * 2.0 * np.pi) * 14.0
        v = np.clip(188 + streak * 0.65 + wave + pores, 110, 232)
        img = np.stack([v * 0.78, v * 0.89, v * 0.98], axis=-1)
    else:  # brushed_metal
        streaks = cv2.GaussianBlur(rng.normal(0, 18, (size, size)).astype(np.float32), (65, 1), 0)
        v = np.clip(154 + streaks, 100, 220)
        img = np.stack([v * 1.04, v * 0.98, v * 0.93], axis=-1)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(output_path), np.clip(img, 0, 255).astype(np.uint8))
    return output_path
