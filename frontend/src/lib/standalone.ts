import type {
  AssistantResponse,
  ComputeMode,
  ProjectItem,
  SoftwareType,
  TextureSetItem,
} from "./types";

/**
 * Pure client-side standalone utilities so the lifetime-free GitHub Pages website
 * works 100% in the browser even when no local FastAPI PC backend is running.
 */

export function getStandaloneStarterProjects(): ProjectItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: "demo-villa",
      name: "Brutalist Courtyard Villa",
      description: "Hero dusk exterior archviz with board-formed concrete and glass pavilion.",
      software: "blender",
      scene_filename: "courtyard_villa_v4.blend",
      preview_url: "",
      file_format: "blend",
      file_size_bytes: 48_200_000,
      poly_count: 1_280_000,
      tags: "archviz,exterior,cycles,t4",
      created_at: now,
      updated_at: now,
    },
    {
      id: "demo-penthouse",
      name: "Minimalist Penthouse Living",
      description: "SketchUp schematic exported to .obj for Colab T4 Cycles path tracing.",
      software: "sketchup",
      scene_filename: "penthouse_interior.skp",
      preview_url: "",
      file_format: "skp",
      file_size_bytes: 22_400_000,
      poly_count: 640_000,
      tags: "interior,sketchup,obj-bridge",
      created_at: now,
      updated_at: now,
    },
    {
      id: "demo-atrium",
      name: "Sculpted Atrium Lobby",
      description: "3ds Max + V-Ray .vrscene commercial lighting pass with OptiX denoiser.",
      software: "vray",
      scene_filename: "atrium_lobby.vrscene",
      preview_url: "",
      file_format: "vrscene",
      file_size_bytes: 91_600_000,
      poly_count: 2_940_000,
      tags: "vray,3dsmax,commercial",
      created_at: now,
      updated_at: now,
    },
  ];
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function computeMapsFromCanvas(
  albedoCanvas: HTMLCanvasElement,
  normalStrength = 1.6,
  roughnessContrast = 1.15,
  invertRoughness = true
) {
  const size = albedoCanvas.width;
  const srcCtx = albedoCanvas.getContext("2d")!;
  const src = srcCtx.getImageData(0, 0, size, size);
  const d = src.data;

  const gray = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const r = d[i * 4];
    const g = d[i * 4 + 1];
    const b = d[i * 4 + 2];
    gray[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  const [nCanvas, nCtx] = makeCanvas(size);
  const nImg = nCtx.createImageData(size, size);
  const [rCanvas, rCtx] = makeCanvas(size);
  const rImg = rCtx.createImageData(size, size);
  const [hCanvas, hCtx] = makeCanvas(size);
  const hImg = hCtx.createImageData(size, size);
  const [aCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);

  const sample = (x: number, y: number) => {
    const wx = (x + size) % size;
    const wy = (y + size) % size;
    return gray[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const p = idx * 4;
      const g = gray[idx];

      // Sobel gradient for tangent-space normal
      const dx =
        (sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1) -
          (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1))) *
        normalStrength;
      const dy =
        (sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1) -
          (sample(x - 1, y - 1) + 2 * sample(x, y - 1) + sample(x + 1, y - 1))) *
        normalStrength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      nImg.data[p] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 3] = 255;

      // Roughness
      const baseR = invertRoughness ? 1 - g : g;
      const rough = Math.max(0.06, Math.min(0.96, (baseR - 0.5) * roughnessContrast + 0.5));
      const rv = Math.round(rough * 255);
      rImg.data[p] = rv;
      rImg.data[p + 1] = rv;
      rImg.data[p + 2] = rv;
      rImg.data[p + 3] = 255;

      // Height
      const hv = Math.round(g * 255);
      hImg.data[p] = hv;
      hImg.data[p + 1] = hv;
      hImg.data[p + 2] = hv;
      hImg.data[p + 3] = 255;

      // Approximate AO from 4-neighbor average
      const avg = (sample(x - 2, y) + sample(x + 2, y) + sample(x, y - 2) + sample(x, y + 2)) * 0.25;
      const ao = Math.max(0.3, Math.min(1, 1 + Math.min(0, g - avg) * 2.2));
      const av = Math.round(ao * 255);
      aImg.data[p] = av;
      aImg.data[p + 1] = av;
      aImg.data[p + 2] = av;
      aImg.data[p + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  return {
    albedo_url: albedoCanvas.toDataURL("image/png"),
    normal_url: nCanvas.toDataURL("image/png"),
    roughness_url: rCanvas.toDataURL("image/png"),
    height_url: hCanvas.toDataURL("image/png"),
    ao_url: aCanvas.toDataURL("image/png"),
  };
}

export function generateBrowserProceduralTexture(style: string, name: string): TextureSetItem {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;

  // Deterministic pseudo-random
  let seed = style.split("").reduce((a, ch) => a + ch.charCodeAt(0) * 31, 1337);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      let r = 128;
      let g = 128;
      let b = 128;
      const n = (rand() - 0.5) * 24;
      if (style === "concrete") {
        const wave = Math.sin((x / size) * Math.PI * 4) * 8 + Math.cos((y / size) * Math.PI * 4) * 8;
        let lum = Math.max(70, Math.min(200, 132 + wave + n));
        if (y % 128 < 2 || x % 128 < 2) lum *= 0.72;
        r = lum * 0.98;
        g = lum;
        b = lum * 1.02;
      } else if (style === "oak") {
        const ring = Math.sin(((x / 9) + Math.sin(y / 38) * 1.4) * Math.PI) * 0.5 + 0.5;
        const v = Math.max(60, Math.min(215, 118 + ring * 55 + n * 0.6));
        r = v * 0.96;
        g = v * 0.71;
        b = v * 0.48;
      } else if (style === "travertine") {
        const streak = Math.sin((y / 14) + Math.sin(x / 52) * 0.8) * 18;
        const pore = rand() > 0.988 ? -42 : 0;
        const v = Math.max(108, Math.min(235, 188 + streak + pore + n * 0.45));
        r = v * 0.98;
        g = v * 0.9;
        b = v * 0.79;
      } else {
        const brushed = Math.sin((y / size) * Math.PI * 90) * 8 + (rand() - 0.5) * 18;
        const v = Math.max(92, Math.min(215, 152 + brushed));
        r = v * 0.94;
        g = v * 0.98;
        b = v * 1.04;
      }
      d[p] = Math.round(r);
      d[p + 1] = Math.round(g);
      d[p + 2] = Math.round(b);
      d[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const maps = computeMapsFromCanvas(canvas, style === "travertine" ? 2.1 : 1.6, 1.18, true);

  return {
    id: `local-${style}-${Date.now()}`,
    name,
    category: style,
    resolution: "1K",
    seamless: true,
    ...maps,
    pack_zip_url: "",
    tiling_x: 1,
    tiling_y: 1,
    normal_strength: 1.6,
    roughness_contrast: 1.18,
    created_at: new Date().toISOString(),
  };
}

export async function generateBrowserPbrFromForm(form: FormData): Promise<TextureSetItem> {
  const file = form.get("file") as File;
  const name = String(form.get("name") || "Custom Material");
  const category = String(form.get("category") || "surface");
  const resolution = String(form.get("resolution") || "1K");
  const normalStrength = parseFloat(String(form.get("normal_strength") || "1.6"));
  const roughnessContrast = parseFloat(String(form.get("roughness_contrast") || "1.15"));
  const invertRoughness = String(form.get("invert_roughness")) !== "false";

  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    const size = 512;
    const [canvas, ctx] = makeCanvas(size);
    ctx.drawImage(img, 0, 0, size, size);
    const maps = computeMapsFromCanvas(canvas, normalStrength, roughnessContrast, invertRoughness);
    return {
      id: `browser-pbr-${Date.now()}`,
      name,
      category,
      resolution,
      seamless: true,
      ...maps,
      pack_zip_url: "",
      tiling_x: 1,
      tiling_y: 1,
      normal_strength: normalStrength,
      roughness_contrast: roughnessContrast,
      created_at: new Date().toISOString(),
    };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export function runBrowserAssistant(
  prompt: string,
  software: SoftwareType,
  computeMode: ComputeMode,
  sceneFilename: string
): AssistantResponse {
  const text = prompt.toLowerCase();
  let width = text.includes("4k") || text.includes("uhd") ? 3840 : 1920;
  let height = width === 3840 ? 2160 : 1080;
  if (text.includes("9:16") || text.includes("vertical") || text.includes("reel")) {
    width = 1080;
    height = 1920;
  } else if (text.includes("draft") || text.includes("fast") || text.includes("preview")) {
    width = 1280;
    height = 720;
  }
  const samples =
    text.includes("4k") || text.includes("final") || text.includes("hero")
      ? 512
      : text.includes("draft") || text.includes("fast")
      ? 48
      : 128;
  const denoiser = text.includes("oidn") ? "OIDN" : "OPTIX";
  const targetMode: ComputeMode = text.includes("colab") || text.includes("t4") ? "colab" : computeMode;

  const extra = text.includes("golden") || text.includes("sunset")
    ? `# Golden Hour Nishita Sky\nworld = bpy.context.scene.world\nworld.use_nodes = True\nsky = world.node_tree.nodes.new("ShaderNodeTexSky")\nsky.sky_type = "NISHITA"\nsky.sun_elevation = 0.14\n`
    : text.includes("clay")
    ? `# Clay Material Override\nmat = bpy.data.materials.new("Studio_Clay")\nmat.use_nodes = True\nbpy.context.view_layer.material_override = mat\n`
    : "";

  return {
    summary: `Configured ${software.toUpperCase()} for '${sceneFilename}' → ${width}×${height}, ${samples} spp, ${denoiser} denoiser on ${targetMode === "colab" ? "Google Colab T4 GPU" : "Local Hardware"}.`,
    recommended_settings: {
      width,
      height,
      samples,
      denoiser,
      compute_mode: targetMode,
      device: targetMode === "colab" ? "OPTIX" : "CUDA",
    },
    script: `import bpy\nscene = bpy.context.scene\nscene.render.engine = "CYCLES"\nscene.cycles.device = "GPU"\nscene.cycles.samples = ${samples}\nscene.cycles.use_denoising = True\nscene.cycles.denoiser = "${denoiser}"\nscene.render.resolution_x = ${width}\nscene.render.resolution_y = ${height}\nscene.view_settings.view_transform = "AgX"\n${extra}print("[Antigravity Studio] Ready for ${targetMode.toUpperCase()}")\n`,
    cli_command: `colab new --gpu T4 && blender --background ${sceneFilename} --python generated_setup.py`,
  };
}
