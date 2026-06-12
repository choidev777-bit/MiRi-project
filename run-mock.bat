@echo off
REM ============================================================
REM  Miri - FRONTEND ONLY (mock / no backend)
REM  Customer 5173 + Employee 5174 with VITE_FORCE_MOCK=1.
REM  Runs 100 percent on mock data, no backend required.
REM ============================================================
echo [Miri] Starting FRONTEND ONLY (mock)...  Customer 5173 / Employee 5174

start "Miri Customer (mock:5173)" /D "%~dp0frontend\customer" cmd /k "set VITE_FORCE_MOCK=1&& npm run dev -- --port 5173 --strictPort"
start "Miri Employee (mock:5174)" /D "%~dp0frontend\employee" cmd /k "set VITE_FORCE_MOCK=1&& npm run dev -- --port 5174 --strictPort"

echo Opening browser shortly...
timeout /t 4 >nul
start "" "http://localhost:5173"
start "" "http://localhost:5174"
echo.
echo   Customer : http://localhost:5173
echo   Employee : http://localhost:5174
echo   (Close each server window to stop that server)
timeout /t 5 >nul
