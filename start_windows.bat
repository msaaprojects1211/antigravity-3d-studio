@echo off
title Antigravity 3D Studio Launcher
echo ============================================================
echo   Antigravity 3D Studio - Zero-Cost Hybrid Render Farm
echo ============================================================
echo.

REM 1. Backend (FastAPI + SQLite + OpenCV PBR Generator)
echo [1/2] Starting Python FastAPI backend on http://127.0.0.1:8000 ...
start "Antigravity Backend (FastAPI)" cmd /k "cd /d %~dp0backend && (if exist .venv\Scripts\activate.bat (call .venv\Scripts\activate.bat && uvicorn main:app --host 127.0.0.1 --port 8000 --reload) else (echo Creating venv with uv... && uv venv --python 3.11 .venv && call .venv\Scripts\activate.bat && uv pip install -r requirements.txt && uvicorn main:app --host 127.0.0.1 --port 8000 --reload))"

REM 2. Frontend (Next.js + Three.js Viewport)
echo [2/2] Starting Next.js 3D Studio UI on http://localhost:3000 ...
start "Antigravity Frontend (Next.js)" cmd /k "cd /d %~dp0frontend && (if not exist node_modules (npm install)) && npm run dev"

echo.
echo Both services are launching in separate windows.
echo Open your browser at: http://localhost:3000
echo API Documentation:    http://127.0.0.1:8000/docs
echo.
pause
