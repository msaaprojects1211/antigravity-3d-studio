#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "============================================================"
echo "  Antigravity 3D Studio - Zero-Cost Hybrid Render Farm"
echo "============================================================"

# 1. Start Python FastAPI backend
cd "$ROOT_DIR/backend"
if [ ! -d ".venv" ]; then
  if command -v uv >/dev/null 2>&1; then
    uv venv .venv
    # shellcheck disable=SC1091
    source .venv/bin/activate
    uv pip install -r requirements.txt
  else
    python3 -m venv .venv
    # shellcheck disable=SC1091
    source .venv/bin/activate
    pip install -r requirements.txt
  fi
else
  # shellcheck disable=SC1091
  source .venv/bin/activate
fi

uvicorn main:app --host 127.0.0.1 --port 8000 --reload &
BACK_PID=$!

# 2. Start Next.js frontend
cd "$ROOT_DIR/frontend"
if [ ! -d "node_modules" ]; then
  npm install
fi
npm run dev &
FRONT_PID=$!

cleanup() {
  echo ""
  echo "Stopping Antigravity 3D Studio..."
  kill "$BACK_PID" "$FRONT_PID" 2>/dev/null || true
}
trap cleanup INT TERM EXIT

echo ""
echo "Studio UI  : http://localhost:3000"
echo "FastAPI    : http://127.0.0.1:8000/docs"
echo "Press Ctrl+C to stop both services."
wait
