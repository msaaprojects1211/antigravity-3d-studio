from __future__ import annotations

import os
import shutil
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent
STORAGE_DIR = BASE_DIR / "storage"

PROJECTS_DIR = STORAGE_DIR / "projects"
ASSETS_DIR = STORAGE_DIR / "assets"
TEXTURES_DIR = STORAGE_DIR / "textures"
RENDERS_DIR = STORAGE_DIR / "renders"
EXPORTS_DIR = STORAGE_DIR / "exports"
SCRIPTS_DIR = STORAGE_DIR / "scripts"
DB_PATH = STORAGE_DIR / "studio.db"
COLAB_NOTEBOOK_PATH = PROJECT_ROOT / "colab" / "Colab_Render_Node.ipynb"

ALL_STORAGE_DIRS = [
    STORAGE_DIR,
    PROJECTS_DIR,
    ASSETS_DIR,
    TEXTURES_DIR,
    RENDERS_DIR,
    EXPORTS_DIR,
    SCRIPTS_DIR,
]

ALLOWED_MODEL_EXTENSIONS = {".glb", ".gltf", ".obj", ".fbx"}
ALLOWED_SCENE_EXTENSIONS = {".blend", ".skp", ".max", ".vrscene", ".glb", ".gltf", ".obj", ".fbx"}
ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".exr", ".hdr", ".tif", ".tiff"}

DEFAULT_COMPUTE_MODE = os.getenv("STUDIO_DEFAULT_COMPUTE", "colab")
API_HOST = os.getenv("STUDIO_API_HOST", "127.0.0.1")
API_PORT = int(os.getenv("STUDIO_API_PORT", "8000"))
CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
]


def ensure_storage_dirs() -> None:
    for directory in ALL_STORAGE_DIRS:
        directory.mkdir(parents=True, exist_ok=True)


def detect_cli_tool(name: str, env_var: str, fallback_globs: list[str]) -> str | None:
    explicit = os.getenv(env_var)
    if explicit and Path(explicit).exists():
        return explicit

    found = shutil.which(name)
    if found:
        return found

    for pattern in fallback_globs:
        for match in sorted(Path("/").glob(pattern.lstrip("/")), reverse=True):
            if match.is_file():
                return str(match)
        # Windows drive paths
        if len(pattern) >= 2 and pattern[1] == ":":
            drive = pattern[:3]
            rest = pattern[3:]
            root = Path(drive)
            if root.exists():
                for match in sorted(root.glob(rest), reverse=True):
                    if match.is_file():
                        return str(match)
    return None


def detect_blender_path() -> str | None:
    return detect_cli_tool(
        "blender",
        "BLENDER_PATH",
        [
            "C:/Program Files/Blender Foundation/Blender */blender.exe",
            "/usr/bin/blender",
            "/usr/local/bin/blender",
            "/Applications/Blender.app/Contents/MacOS/Blender",
        ],
    )


def detect_vray_path() -> str | None:
    return detect_cli_tool(
        "vray",
        "VRAY_PATH",
        [
            "C:/Program Files/Chaos Group/V-Ray/*/bin/vray.exe",
            "C:/Program Files/Chaos/V-Ray/*/bin/vray.exe",
            "/usr/ChaosGroup/V-Ray/Standalone_*/bin/vray",
        ],
    )


def detect_colab_cli() -> str | None:
    return shutil.which("colab")


def detect_cloudflared() -> str | None:
    return shutil.which("cloudflared")
