from __future__ import annotations

from fastapi import APIRouter

from app.schemas import AssistantPromptRequest

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


@router.post("/command")
def interpret_studio_command(req: AssistantPromptRequest):
    """Lightweight deterministic AI command bar parser generating bpy scripts, presets & CLI commands."""
    text = req.prompt.lower()

    # Infer smart render preset
    width, height = (3840, 2160) if any(k in text for k in ["4k", "uhd", "3840"]) else (1920, 1080)
    if any(k in text for k in ["vertical", "reel", "portrait", "9:16", "instagram"]):
        width, height = (1080, 1920)
    elif any(k in text for k in ["draft", "preview", "fast", "test"]):
        width, height = (1280, 720)

    samples = 128
    if any(k in text for k in ["final", "hero", "ultra", "photoreal", "production", "4k"]):
        samples = 512
    elif any(k in text for k in ["draft", "preview", "fast", "test"]):
        samples = 48
    elif any(k in text for k in ["interior", "glass", "caustic"]):
        samples = 384

    denoiser = "OIDN" if "oidn" in text or "openimage" in text else "OPTIX"
    compute_mode = "colab" if any(k in text for k in ["colab", "t4", "cloud", "offload", "gpu"]) else req.compute_mode

    # Build targeted Python snippet
    lighting_snippet = ""
    if any(k in text for k in ["sunset", "golden", "warm"]):
        lighting_snippet = """
# Golden hour Nishita sky setup
world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
bpy.context.scene.world = world
world.use_nodes = True
sky = world.node_tree.nodes.new("ShaderNodeTexSky")
sky.sky_type = "NISHITA"
sky.sun_elevation = 0.14
sky.sun_rotation = 1.15
bg = world.node_tree.nodes.get("Background")
world.node_tree.links.new(sky.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.65
"""
    elif any(k in text for k in ["clay", "white", "ambient", "override"]):
        lighting_snippet = """
# Architectural clay override material
mat = bpy.data.materials.new("Studio_Clay")
mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.76, 0.77, 0.79, 1.0)
bsdf.inputs["Roughness"].default_value = 0.62
bpy.context.view_layer.material_override = mat
"""
    elif any(k in text for k in ["night", "moody", "dark", "studio"]):
        lighting_snippet = """
# Moody architectural studio lighting
world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
bpy.context.scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.015, 0.02, 0.035, 1.0)
bg.inputs["Strength"].default_value = 0.35
"""

    script = f"""import bpy

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "GPU"
scene.cycles.samples = {samples}
scene.cycles.use_adaptive_sampling = True
scene.cycles.use_denoising = True
scene.cycles.denoiser = "{denoiser}"
scene.render.resolution_x = {width}
scene.render.resolution_y = {height}
scene.view_settings.view_transform = "AgX"
{lighting_snippet}
print("[AI Studio] Configured {req.scene_filename}: {width}x{height} @ {samples} spp ({denoiser})")
"""

    summary = (
        f"Configured {req.software.upper()} pipeline for '{req.scene_filename}' -> "
        f"{width}x{height}, {samples} spp, {denoiser} denoiser on "
        f"{'Google Colab T4 GPU' if compute_mode == 'colab' else 'Local Hardware'}."
    )
    if req.software == "sketchup":
        summary += " Note: Export .skp to .obj/.fbx before offloading to Colab Linux."

    return {
        "summary": summary,
        "recommended_settings": {
            "width": width,
            "height": height,
            "samples": samples,
            "denoiser": denoiser,
            "compute_mode": compute_mode,
            "device": "OPTIX" if compute_mode == "colab" else "CUDA",
        },
        "script": script,
        "cli_command": f"colab new --gpu T4 && blender --background {req.scene_filename} --python generated_setup.py",
    }
