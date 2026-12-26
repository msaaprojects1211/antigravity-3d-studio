"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Grid, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { Box, Grid3X3, RotateCcw, Sun, Upload, Layers } from "lucide-react";
import type { LightingPreset, TextureSetItem, ViewportShading } from "@/lib/types";
import { cn, resolveBackendUrl } from "@/lib/utils";

interface Viewport3DProps {
  modelUrl: string | null;
  modelName: string;
  modelFormat: string;
  activeProjectName?: string;
  activeProjectFormat?: string;
  activeTexture: TextureSetItem | null;
  tilingRepeat: number;
  onChangeTilingRepeat: (v: number) => void;
  shading: ViewportShading;
  onChangeShading: (s: ViewportShading) => void;
  lighting: LightingPreset;
  onChangeLighting: (l: LightingPreset) => void;
  onDropModelFile: (file: File) => void;
}

function usePbrTextures(textureSet: TextureSetItem | null, repeat: number) {
  const [maps, setMaps] = useState<{
    map: THREE.Texture | null;
    normalMap: THREE.Texture | null;
    roughnessMap: THREE.Texture | null;
    aoMap: THREE.Texture | null;
  }>({ map: null, normalMap: null, roughnessMap: null, aoMap: null });

  useEffect(() => {
    if (!textureSet || !textureSet.albedo_url) {
      setMaps({ map: null, normalMap: null, roughnessMap: null, aoMap: null });
      return;
    }
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    let cancelled = false;

    const loadTex = (url: string, isColor: boolean) =>
      new Promise<THREE.Texture | null>((resolve) => {
        if (!url) return resolve(null);
        loader.load(
          resolveBackendUrl(url),
          (t) => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(repeat, repeat);
            t.anisotropy = 8;
            if (isColor) t.colorSpace = THREE.SRGBColorSpace;
            t.needsUpdate = true;
            resolve(t);
          },
          undefined,
          () => resolve(null)
        );
      });

    Promise.all([
      loadTex(textureSet.albedo_url, true),
      loadTex(textureSet.normal_url, false),
      loadTex(textureSet.roughness_url, false),
      loadTex(textureSet.ao_url, false),
    ]).then(([map, normalMap, roughnessMap, aoMap]) => {
      if (!cancelled) setMaps({ map, normalMap, roughnessMap, aoMap });
    });

    return () => {
      cancelled = true;
    };
  }, [textureSet, repeat]);

  return maps;
}

function applyMaterialMode(
  root: THREE.Object3D,
  shading: ViewportShading,
  pbrMaps: ReturnType<typeof usePbrTextures>
) {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    // Preserve original imported material so switching back to PBR restores colors/textures
    if (!obj.userData.__origMaterial) {
      obj.userData.__origMaterial = obj.material;
    }

    if (shading === "wireframe") {
      obj.material = new THREE.MeshStandardMaterial({
        color: "#60A5FA",
        wireframe: true,
        roughness: 0.4,
      });
    } else if (shading === "clay") {
      obj.material = new THREE.MeshStandardMaterial({
        color: "#C8CDD5",
        roughness: 0.72,
        metalness: 0.04,
      });
    } else if (shading === "solid") {
      obj.material = new THREE.MeshStandardMaterial({
        color: "#6D798C",
        roughness: 0.48,
        metalness: 0.12,
      });
    } else if (pbrMaps.map) {
      obj.material = new THREE.MeshStandardMaterial({
        map: pbrMaps.map,
        normalMap: pbrMaps.normalMap,
        roughnessMap: pbrMaps.roughnessMap,
        aoMap: pbrMaps.aoMap,
        roughness: pbrMaps.roughnessMap ? 1.0 : 0.65,
        metalness: 0.08,
      });
    } else if (obj.userData.__origMaterial) {
      obj.material = obj.userData.__origMaterial;
    }
  });
}

function ImportedModel({
  url,
  format,
  shading,
  pbrMaps,
  onStatus,
}: {
  url: string;
  format: string;
  shading: ViewportShading;
  pbrMaps: ReturnType<typeof usePbrTextures>;
  onStatus: (status: "loading" | "ready" | "error", msg?: string) => void;
}) {
  const [object, setObject] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    let active = true;
    const ext = format.toLowerCase().replace(".", "");
    setObject(null);
    onStatus("loading");

    const normalizeAndSet = (obj: THREE.Object3D) => {
      if (!active) return;
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 3.8 / maxDim;
      obj.scale.setScalar(scale);
      obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      applyMaterialMode(obj, shading, pbrMaps);
      setObject(obj);
      onStatus("ready");
    };

    const handleError = (err: unknown) => {
      if (!active) return;
      console.error("[Viewport3D] Load error:", err);
      onStatus("error", `Could not parse .${ext.toUpperCase()} mesh in browser.`);
    };

    try {
      if (ext === "obj") {
        new OBJLoader().load(url, normalizeAndSet, undefined, handleError);
      } else if (ext === "fbx") {
        new FBXLoader().load(url, normalizeAndSet, undefined, handleError);
      } else {
        new GLTFLoader().load(url, (gltf) => normalizeAndSet(gltf.scene), undefined, handleError);
      }
    } catch (err) {
      handleError(err);
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, format]);

  useEffect(() => {
    if (object) applyMaterialMode(object, shading, pbrMaps);
  }, [object, shading, pbrMaps]);

  if (!object) return null;
  return <primitive object={object} />;
}

/** Default procedural architectural pavilion showcase for immediate visual richness */
function ArchitecturalShowcase({
  shading,
  pbrMaps,
}: {
  shading: ViewportShading;
  pbrMaps: ReturnType<typeof usePbrTextures>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = clock.getElapsedTime() * 0.12;
    }
  });

  const mainMatProps = useMemo(() => {
    if (shading === "wireframe") {
      return { color: "#60A5FA", wireframe: true, roughness: 0.4, metalness: 0.1 };
    }
    if (shading === "clay") {
      return { color: "#CFD4DC", roughness: 0.78, metalness: 0.02 };
    }
    if (shading === "solid") {
      return { color: "#6E7B90", roughness: 0.45, metalness: 0.15 };
    }
    if (pbrMaps.map) {
      return {
        map: pbrMaps.map,
        normalMap: pbrMaps.normalMap,
        roughnessMap: pbrMaps.roughnessMap,
        color: "#FFFFFF",
        roughness: pbrMaps.roughnessMap ? 1.0 : 0.7,
        metalness: 0.08,
      };
    }
    return { color: "#323A49", roughness: 0.52, metalness: 0.18 };
  }, [shading, pbrMaps]);

  const glassProps =
    shading === "wireframe"
      ? { color: "#2DD4BF", wireframe: true }
      : shading === "clay"
      ? { color: "#B8BEC8", roughness: 0.6 }
      : {
          color: "#7CC0FF",
          transparent: true,
          opacity: 0.34,
          roughness: 0.08,
          metalness: 0.65,
        };

  const matKey = `${shading}-${pbrMaps.map?.uuid || "none"}`;

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {/* Plinth */}
      <RoundedBox args={[5.8, 0.24, 4.4]} radius={0.04} smoothness={2} position={[0, 0.12, 0]} castShadow receiveShadow>
        <meshStandardMaterial key={matKey} {...mainMatProps} />
      </RoundedBox>

      {/* Main brutalist monolithic wall */}
      <RoundedBox args={[2.5, 2.3, 1.9]} radius={0.03} smoothness={2} position={[-1.1, 1.38, -0.4]} castShadow receiveShadow>
        <meshStandardMaterial key={matKey} {...mainMatProps} />
      </RoundedBox>

      {/* Cantilevered upper slab */}
      <RoundedBox args={[4.8, 0.26, 2.8]} radius={0.03} smoothness={2} position={[0.25, 2.55, 0.1]} castShadow receiveShadow>
        <meshStandardMaterial key={matKey} {...mainMatProps} />
      </RoundedBox>

      {/* Structural steel column */}
      <mesh position={[2.25, 1.34, 1.15]} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.075, 2.24, 24]} />
        <meshStandardMaterial
          color={shading === "clay" ? "#C8CDD5" : "#94A3B8"}
          metalness={shading === "clay" ? 0.05 : 0.85}
          roughness={0.28}
          wireframe={shading === "wireframe"}
        />
      </mesh>

      {/* Curtain wall glass pavilion */}
      <mesh position={[1.1, 1.34, 0.05]} castShadow>
        <boxGeometry args={[2.1, 2.16, 1.75]} />
        <meshStandardMaterial key={`glass-${shading}`} {...glassProps} />
      </mesh>

      {/* Sculptural hero torus / material test sphere */}
      <mesh position={[1.1, 0.92, 0.05]} castShadow receiveShadow>
        <sphereGeometry args={[0.62, 64, 64]} />
        <meshStandardMaterial key={matKey} {...mainMatProps} />
      </mesh>

      {/* Subtle architectural light accent strip */}
      <mesh position={[0.25, 2.41, 1.46]}>
        <boxGeometry args={[4.4, 0.04, 0.04]} />
        <meshBasicMaterial color={shading === "clay" ? "#E2E8F0" : "#5EEAD4"} />
      </mesh>

      {/* Floating Antigravity calibration ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[3.55, 3.6, 96]} />
        <meshBasicMaterial color="#4DA3FF" transparent opacity={0.32} />
      </mesh>
    </group>
  );
}

function LightingRig({ preset }: { preset: LightingPreset }) {
  const configs: Record<
    LightingPreset,
    { bg: string; ambient: number; keyColor: string; keyPos: [number, number, number]; keyInt: number; rimColor: string }
  > = {
    studio: { bg: "#080A0F", ambient: 0.28, keyColor: "#F8FAFC", keyPos: [6, 8, 5], keyInt: 1.45, rimColor: "#4DA3FF" },
    golden: { bg: "#100D0B", ambient: 0.22, keyColor: "#FFBE76", keyPos: [9, 3.5, 4], keyInt: 1.85, rimColor: "#70A1FF" },
    overcast: { bg: "#0E1218", ambient: 0.52, keyColor: "#E2E8F0", keyPos: [4, 10, 4], keyInt: 0.95, rimColor: "#94A3B8" },
    night: { bg: "#04060A", ambient: 0.12, keyColor: "#7CC0FF", keyPos: [5, 7, 5], keyInt: 1.15, rimColor: "#2DD4BF" },
  };
  const cfg = configs[preset];
  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.bg, 12, 30]} />
      <ambientLight intensity={cfg.ambient} />
      <directionalLight
        position={cfg.keyPos}
        intensity={cfg.keyInt}
        color={cfg.keyColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
      />
      <pointLight position={[-6, 4, -5]} intensity={1.1} color={cfg.rimColor} distance={20} />
      <hemisphereLight args={[cfg.rimColor, "#0B0D12", 0.38]} />
    </>
  );
}

function CameraResetHelper({ resetSignal }: { resetSignal: number }) {
  const { camera } = useThree();
  useEffect(() => {
    if (resetSignal === 0) return;
    camera.position.set(6.4, 4.1, 6.8);
    camera.lookAt(0, 1.1, 0);
  }, [resetSignal, camera]);
  return null;
}

export function Viewport3D({
  modelUrl,
  modelName,
  modelFormat,
  activeProjectName,
  activeProjectFormat,
  activeTexture,
  tilingRepeat,
  onChangeTilingRepeat,
  shading,
  onChangeShading,
  lighting,
  onChangeLighting,
  onDropModelFile,
}: Viewport3DProps) {
  const [dragging, setDragging] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [modelStatus, setModelStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [modelError, setModelError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const pbrMaps = usePbrTextures(activeTexture, tilingRepeat);

  useEffect(() => {
    if (!modelUrl) {
      setModelStatus("idle");
      setModelError("");
    }
  }, [modelUrl]);

  const isSourceOnlyProject =
    !modelUrl &&
    activeProjectFormat &&
    ["blend", "skp", "max", "vrscene"].includes(activeProjectFormat.toLowerCase());

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onDropModelFile(file);
  };

  return (
    <div
      className="relative w-full h-full viewport-grid-bg overflow-hidden select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={fileRef}
        type="file"
        accept=".glb,.gltf,.obj,.fbx"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onDropModelFile(file);
          e.target.value = "";
        }}
      />

      {/* Top Floating Viewport Toolbar */}
      <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 z-20 pointer-events-none">
        <div className="flex items-center gap-0.5 p-1 rounded-xl glass-panel border pointer-events-auto">
          {(["pbr", "solid", "clay", "wireframe"] as ViewportShading[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeShading(mode)}
              className={cn(
                "px-2 py-1 rounded-lg text-[10px] font-medium uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap",
                shading === mode
                  ? "bg-[#4DA3FF]/20 text-[#7CC0FF] border border-[#4DA3FF]/35"
                  : "text-slate-400 hover:text-white border border-transparent"
              )}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-0.5 p-1 rounded-xl glass-panel border">
            <Sun className="w-3 h-3 text-slate-400 ml-1 mr-0.5 shrink-0" />
            {(["studio", "golden", "overcast", "night"] as LightingPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangeLighting(p)}
                className={cn(
                  "px-1.5 py-1 rounded-lg text-[10px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap",
                  lighting === p ? "bg-white/[0.12] text-white" : "text-slate-400 hover:text-slate-200"
                )}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={cn(
              "h-8 w-8 rounded-xl glass-panel border flex items-center justify-center transition-colors cursor-pointer",
              showGrid ? "text-[#7CC0FF]" : "text-slate-500"
            )}
            title="Toggle Floor Grid"
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setResetSignal((n) => n + 1)}
            className="h-8 w-8 rounded-xl glass-panel border flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            title="Reset Camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-8 px-2.5 rounded-xl glass-panel border flex items-center gap-1.5 text-[11px] text-slate-200 hover:text-white hover:border-[#4DA3FF]/45 cursor-pointer"
            title="Load .glb/.gltf/.obj/.fbx"
          >
            <Upload className="w-3 h-3" />
            <span className="hidden sm:inline">Load Mesh</span>
          </button>
        </div>
      </div>

      {/* Three.js Canvas */}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [6.4, 4.1, 6.8], fov: 40, near: 0.1, far: 100 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
      >
        <LightingRig preset={lighting} />
        <CameraResetHelper resetSignal={resetSignal} />

        <Suspense fallback={null}>
          {modelUrl ? (
            <ImportedModel
              url={modelUrl}
              format={modelFormat}
              shading={shading}
              pbrMaps={pbrMaps}
              onStatus={(status, msg) => {
                setModelStatus(status);
                setModelError(msg || "");
              }}
            />
          ) : (
            <ArchitecturalShowcase shading={shading} pbrMaps={pbrMaps} />
          )}
        </Suspense>

        {showGrid && (
          <Grid
            args={[24, 24]}
            cellSize={0.5}
            cellThickness={0.45}
            cellColor="#1E293B"
            sectionSize={2}
            sectionThickness={0.9}
            sectionColor="#334155"
            fadeDistance={18}
            fadeStrength={1.6}
            position={[0, 0.002, 0]}
          />
        )}
        <ContactShadows position={[0, 0.005, 0]} opacity={0.48} scale={14} blur={2.4} far={5} />
        <OrbitControls makeDefault enableDamping dampingFactor={0.06} maxPolarAngle={Math.PI * 0.49} target={[0, 1.1, 0]} />
      </Canvas>

      {/* Loading / Error / Source-Scene Status Banners */}
      {modelStatus === "loading" && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 px-4 py-2.5 rounded-xl glass-panel border border-[#4DA3FF]/35 text-xs text-slate-200 font-mono">
          Loading {modelName}...
        </div>
      )}
      {modelStatus === "error" && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 max-w-xs p-4 rounded-xl glass-panel border border-red-500/40 text-center space-y-2">
          <div className="text-xs font-semibold text-red-300">Mesh Preview Failed</div>
          <div className="text-[11px] text-slate-300">{modelError}</div>
          <div className="text-[10px] text-slate-400">Tip: Re-export as uncompressed `.glb` or `.obj`.</div>
        </div>
      )}
      {isSourceOnlyProject && (
        <div className="absolute bottom-14 left-3 right-3 sm:right-auto sm:max-w-sm z-20 px-3 py-2 rounded-xl bg-amber-500/[0.12] backdrop-blur-md border border-amber-500/35 text-[10.5px] text-amber-100 leading-relaxed pointer-events-auto">
          <strong className="text-amber-300">{activeProjectName}</strong> (`.{activeProjectFormat?.toUpperCase()}`) selected as active project. Browsers preview <strong>.GLB / .GLTF / .OBJ / .FBX</strong> — click <strong>Load Mesh</strong> to view its exported 3D geometry here, or send it to <strong>Colab T4 GPU</strong>.
        </div>
      )}

      {/* Bottom Floating HUD: Active Scene + Texture Tiling */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-end justify-between gap-2 z-20 pointer-events-none">
        <div className="px-2.5 py-1.5 rounded-xl glass-panel border flex items-center gap-2 text-[10.5px] font-mono pointer-events-auto whitespace-nowrap">
          <Box className="w-3.5 h-3.5 text-[#4DA3FF] shrink-0" />
          <span className="text-slate-200 truncate max-w-[160px]">{modelUrl ? modelName : "Pavilion_Showcase"}</span>
          <span className="text-slate-500 hidden xl:inline">•</span>
          <span className="text-slate-400 hidden xl:inline">Orbit / Scroll Zoom</span>
        </div>

        {activeTexture && (
          <div className="px-3 py-1.5 rounded-xl glass-panel border flex items-center gap-3 text-[11px] pointer-events-auto">
            <Layers className="w-3.5 h-3.5 text-[#2DD4BF]" />
            <span className="text-slate-200 font-medium truncate max-w-[140px]">{activeTexture.name}</span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-slate-400">Tile {tilingRepeat.toFixed(1)}×</span>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.5}
                value={tilingRepeat}
                onChange={(e) => onChangeTilingRepeat(parseFloat(e.target.value))}
                className="w-20 h-1 cursor-pointer"
              />
            </div>
          </div>
        )}
      </div>

      {/* Drag & Drop Overlay */}
      {dragging && (
        <div className="absolute inset-0 z-30 bg-[#4DA3FF]/10 backdrop-blur-sm border-2 border-dashed border-[#4DA3FF] flex items-center justify-center">
          <div className="px-6 py-4 rounded-2xl glass-panel border text-center">
            <Upload className="w-7 h-7 mx-auto text-[#7CC0FF] mb-2" />
            <div className="text-sm font-semibold text-white">Drop 3D Model to Preview</div>
            <div className="text-xs text-slate-400 mt-0.5">Supports .GLB, .GLTF, .OBJ, .FBX</div>
          </div>
        </div>
      )}
    </div>
  );
}
