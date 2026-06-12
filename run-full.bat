@echo off
REM ============================================================
REM  Miri - FULL STACK (backend API + frontend)
REM  Backend (FastAPI 8000) + Customer 5173 + Employee 5174 (API mode).
REM  Frontend .env VITE_API_URL=http://localhost:8000 calls the real backend.
REM  Without ANTHROPIC_API_KEY the backend uses deterministic fallback (demo OK).
REM  For live LLM narration, put ANTHROPIC_API_KEY in backend\.env
REM ============================================================
echo [Miri] Starting FULL STACK...  Backend 8000 / Customer 5173 / Employee 5174

REM --- First run only: build model artifacts if missing (miri_credit\artifacts is gitignored) ---
if not exist "%~dp0miri_credit\artifacts\model_latest\manifest.json" (
  echo [First-time setup] Model artifacts missing - building... this may take a while.
  pushd "%~dp0miri_credit"
  uv run python src/build_artifacts.py
  popd
  echo Model artifacts build done.
  echo.
)

start "Miri Backend (8000)" /D "%~dp0backend" cmd /k "uv run uvicorn app.main:app --host 127.0.0.1 --port 8000"
start "Miri Customer (5173)" /D "%~dp0frontend\customer" cmd /k "npm run dev -- --port 5173 --strictPort"
start "Miri Employee (5174)" /D "%~dp0frontend\employee" cmd /k "npm run dev -- --port 5174 --strictPort"

echo Backend model load may take tens of seconds. Opening browser shortly...
timeout /t 6 >nul
start "" "http://localhost:5173"
start "" "http://localhost:5174"
echo.
echo   Backend  : http://localhost:8000/health
echo   Customer : http://localhost:5173
echo   Employee : http://localhost:5174
echo   (Close each server window to stop that server)
timeout /t 5 >nul
