# Deploy Antigravity 3D Studio as a Lifetime Free Website (\$0 Forever)

This project is pre-configured for **100% static export** (`frontend/out/`), meaning you can host the entire dark-mode 3D Web Studio online **forever for \$0 with no credit card** — and access it from any laptop, tablet, or phone.

---

## Option 1: Cloudflare Pages (Fastest & Unlimited Bandwidth — \$0 Forever)

1. Push this repository to a free **GitHub** repo.
   ```bash
   git init
   git add .
   git commit -m "Initial Antigravity 3D Studio"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/antigravity-3d-studio.git
   git push -u origin main
   ```
   *(Or drag-and-drop the ready-built `frontend/out/` folder directly in **Cloudflare Pages → Direct Upload**!)*

2. Go to [dash.cloudflare.com](https://dash.cloudflare.com/) → **Workers & Pages → Create → Pages → Connect to Git**.
3. Use these exact build settings:
   - **Root directory:** `frontend`
   - **Build command:** `npm run build`
   - **Build output directory:** `out`
4. Click **Save and Deploy**. You get a free HTTPS URL forever:
   **`https://antigravity-3d-studio.pages.dev`**

---

## Option 2: GitHub Pages (100% Automatic via Included Workflow — \$0 Forever)

1. Push this repository to a **public GitHub repo**.
2. Go to **Repo Settings → Pages → Source → GitHub Actions**.
3. Every push to `main` automatically runs `.github/workflows/deploy-pages.yml` and publishes your live site at:
   **`https://YOUR_USERNAME.github.io/YOUR_REPO/`**

---

## Option 3: Vercel Hobby (Personal Free Tier — \$0 Forever)

1. Import your GitHub repo on [vercel.com](https://vercel.com/).
2. Set **Root Directory** to `frontend`.
3. Click **Deploy** → Live HTTPS URL forever!

---

## How to Connect Your Free Backend & Google Colab T4 GPU to the Live Website

When you open your live website (`https://...pages.dev`):
- **Standalone Mode (Works 24/7 even with PC off!):** Drag-and-drop `.glb/.gltf/.obj/.fbx` files into the 3D Viewport, test lighting/wireframe/clay modes, and download `Colab_Render_Node.ipynb` straight from the site.
- **Full Studio Mode (Free Cloudflare Tunnel to your PC FastAPI Backend):**
  1. Start your local FastAPI backend (`backend/`) on `http://127.0.0.1:8000`.
  2. Run a free Cloudflare Quick Tunnel (no account required):
     ```bash
     cloudflared tunnel --url http://127.0.0.1:8000
     ```
  3. Copy the printed `https://xxxx.trycloudflare.com` URL.
  4. On your live website, click **`Colab Bridge`**, paste it into **Hosted Website Backend URL**, and click **Save**.
- **Heavy Rendering (Free Google Colab T4 GPU):**
  1. Click **`.ipynb`** on your live website to download `Colab_Render_Node.ipynb`.
  2. Open in Google Colab (`Runtime → T4 GPU`), run all 4 cells.
  3. Paste the Colab Tunnel URL + Auth Token into **`Colab Bridge`** → **Connect**.
