@echo off
chcp 65001 >nul
REM ============================================================
REM  미리(Miri) — 프론트만 실행 (mock / 백엔드 불필요)
REM  고객앱 5173 + 직원앱 5174 를 VITE_FORCE_MOCK=1 로 동시 기동.
REM  백엔드 없이 100%% mock 데이터로 동작 (시연용).
REM ============================================================
echo [미리] 프론트만(mock) 실행 중...  고객앱 5173 / 직원앱 5174

start "Miri 고객앱 (mock:5173)" /D "%~dp0frontend\customer" cmd /k "set VITE_FORCE_MOCK=1&& npm run dev -- --port 5173 --strictPort"
start "Miri 직원앱 (mock:5174)" /D "%~dp0frontend\employee" cmd /k "set VITE_FORCE_MOCK=1&& npm run dev -- --port 5174 --strictPort"

echo 잠시 후 브라우저가 자동으로 열립니다...
timeout /t 4 >nul
start "" "http://localhost:5173"
start "" "http://localhost:5174"
echo.
echo   고객앱 : http://localhost:5173
echo   직원앱 : http://localhost:5174
echo   (각 서버 창을 닫으면 종료됩니다)
timeout /t 5 >nul
