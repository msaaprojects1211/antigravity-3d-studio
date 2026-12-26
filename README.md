# Antigravity 3D Studio — Hybrid Local & Google Colab T4 Render Farm

A self-hosted, **100% free-for-lifetime** dark-mode 3D Web Studio inspired by Google Antigravity's clean, futuristic workspace UI. Manage **Blender**, **SketchUp**, **3ds Max**, and **V-Ray** scenes locally using SQLite and local disk storage, preview meshes and seamless PBR textures in real time via **Three.js / React Three Fiber**, generate procedural PBR maps locally with **OpenCV + NumPy**, and seamlessly offload heavy rendering to free **Google Colab NVIDIA T4 / L4 GPUs**.

---

## Architecture Overview

| Layer | Technology | Cost |
| :--- | :--- | :--- |
| **Frontend UI** | Next.js 15, React 18, Tailwind CSS, Framer Motion, Lucide Icons | \$0 (Local) |
| **3D Viewport** | Three.js + React Three Fiber + Drei (`.glb`, `.gltf`, `.obj`, `.fbx`) | \$0 (Browser WebGL) |
| **Backend API** | Python FastAPI + WebSockets + `psutil` / `GPUtil` telemetry | \$0 (Local) |
| **PBR Generator** | Python OpenCV + NumPy (Albedo → Normal, Roughness, Height, AO, Seamless Tile, ZIP) | \$0 (Local) |
| **Database & Storage** | SQLite (`backend/storage/studio.db`) + Local Filesystem | \$0 (Local) |
| **Cloud GPU Offload** | Google Colab Free T4/L4 GPU (`colab/Colab_Render_Node.ipynb`) + Cloudflare Quick Tunnel | \$0 (Free Tier) |

---

## Project Structure

```text
antigravity-3d-studio/
├── backend/
│   ├── main.py                      # FastAPI server + WebSocket live metrics + starter seeding
│   ├── requirements.txt
│   └── app/
│       ├── config.py                # Storage directories & Blender/V-Ray/Colab CLI discovery
│       ├── database.py              # SQLite + SQLAlchemy ORM models
│       ├── schemas.py               # Pydantic schemas
│       ├── routers/                 # hardware, projects, assets, textures, renders, colab, assistant
│       └── services/                # hardware_monitor, pbr_generator, render_engine, pipeline_scripts
├── colab/
│   └── Colab_Render_Node.ipynb      # 1-click T4/L4 GPU worker notebook with Cloudflare Tunnel
├── frontend/
│   └── src/
│       ├── app/                     # Next.js layout, dark design tokens, main studio page
│       ├── components/studio/       # TopBar, LeftSidebar, Viewport3D, RenderPreview, RightPanel, Modals
│       ├── components/ui/           # Sleek dark UI primitives + SVG sparklines
│       ├── hooks/                   # Live WebSocket telemetry & render queue hook
│       └── lib/                     # Typed API client & utilities
├── start_windows.bat                # One-click Windows launcher
└── start_linux.sh                   # One-click Linux/macOS launcher
```

---

## Quick Start (Windows — Recommended)

### Option A: One-Click Launcher
Double-click **`start_windows.bat`**. It automatically creates the Python virtual environment (via `uv`), installs backend dependencies, installs frontend packages on first run, and opens both servers.

### Option B: Manual Commands (PowerShell)

**Terminal 1 — FastAPI Backend:**
```powershell
cd backend
uv venv .venv
.\.venv\Scripts\activate
uv pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 — Next.js Frontend:**
```powershell
cd frontend
npm install
npm run dev
```

Open **`http://localhost:3000`** (API docs at `http://127.0.0.1:8000/docs`).

---

## Quick Start (Linux / macOS)

```bash
chmod +x start_linux.sh
./start_linux.sh
```

Or run manually:
```bash
# Terminal 1 (Backend)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 (Frontend)
cd frontend
npm install && npm run dev
```

---

## Offloading Heavy Renders to Google Colab T4 GPU (Free)

Keeping your laptop cool and RAM free:

1. Click **`Colab Bridge`** (or **`.ipynb`**) in the Studio Top Bar to download **`colab/Colab_Render_Node.ipynb`**.
2. Open it in [Google Colab](https://colab.research.google.com/).
3. Select **`Runtime → Change runtime type → T4 GPU`** (or L4 if available).
4. Run all 4 cells. Cell 4 prints your free **Cloudflare Tunnel URL** (`https://xxxx.trycloudflare.com`) and **Auth Token**.
5. Back in Antigravity 3D Studio, open **`Colab Bridge`**, paste the URL and token, and click **`Connect`**.
6. Keep the top switch on **`Colab T4 GPU`** and click **`Render`** — the backend automatically uploads your scene + generated Blender `bpy` script, streams progress, downloads the finished render straight into `backend/storage/renders/`, and displays it in the Live Render Preview tab.

### Direct Colab CLI Commands
```bash
colab new --gpu T4
colab upload scene.blend /content/studio/scene.blend
colab run "blender --background /content/studio/scene.blend --cycles-device OPTIX -f 1"
colab download /content/out/frame_0001.png ./renders/frame_0001.png
colab stop
```

---

## Multi-Software Pipeline Notes

- **Blender (`.blend`)**: Native headless GPU rendering with Cycles (`OPTIX` / `CUDA`) or Eevee Next + OptiX / OpenImageDenoise.
- **SketchUp (`.skp`)**: Because SketchUp does not run natively on Linux/Colab, export your model to **`.obj` or `.fbx`** first. You can preview the exported mesh instantly in the browser viewport and offload Cycles T4 rendering to Colab.
- **3ds Max & V-Ray (`.max`, `.vrscene`)**: Upload and manage `.max`/`.vrscene` project files directly. Run V-Ray Standalone locally if installed, or mount V-Ray Standalone Linux in Colab / export `.fbx`/`.glb` for Blender Cycles GPU rendering.

---

## Built-In PBR Material & Map Studio

1. Open **`Textures`** in the left sidebar or click **`PBR Lab`** in the top bar.
2. Upload any diffuse/albedo photo (PNG, JPG, WEBP, TIFF).
3. Python **OpenCV + NumPy** locally generates:
   - **Seamless Tileable Albedo** (cosine half-shift blend)
   - **Tangent-Space Normal Map** (Sobel gradient, adjustable strength)
   - **Roughness Map** (luminance inversion + micro-detail high-pass)
   - **Height / Displacement Map** (bilateral normalized)
   - **Ambient Occlusion (AO)** (multi-scale crevice darkening)
   - **Packed `.zip` download** containing all 5 maps.
4. Click **Apply to 3D Viewport** and drag the **Tile ×** slider to test seamless repeating directly on the 3D model.

---

## Optional Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `BLENDER_PATH` | Auto-detected | Path to local `blender.exe` / `blender` binary |
| `VRAY_PATH` | Auto-detected | Path to local V-Ray Standalone binary |
| `NEXT_PUBLIC_API_URL` | `http://127.0.0.1:8000` | Backend API base URL for Next.js frontend |
| `STUDIO_API_PORT` | `8000` | FastAPI server port |
