@echo off
chcp 65001 >nul
REM ============================================================
REM  미리(Miri) — 백엔드 연동 풀스택 실행
REM  백엔드(FastAPI 8000) + 고객앱 5173 + 직원앱 5174 (API 모드) 동시 기동.
REM  프론트 .env 의 VITE_API_URL=http://localhost:8000 로 실제 백엔드 호출.
REM  ANTHROPIC_API_KEY 없으면 백엔드가 결정적 폴백 서술로 동작(데모 OK).
REM  실제 LLM 서술이 필요하면 backend\.env 에 ANTHROPIC_API_KEY 를 넣으세요.
REM ============================================================
echo [미리] 풀스택 실행 중...  백엔드 8000 / 고객앱 5173 / 직원앱 5174

REM --- 최초 1회: 모델 아티팩트가 없으면 빌드 (miri_credit\artifacts\ 는 gitignore라 저장소에 없음) ---
if not exist "%~dp0miri_credit\artifacts\model_latest\manifest.json" (
  echo [최초 1회 셋업] 모델 아티팩트가 없어 빌드합니다... 수십 초 걸릴 수 있습니다.
  pushd "%~dp0miri_credit"
  uv run python src/build_artifacts.py
  popd
  echo 모델 아티팩트 빌드 완료.
  echo.
)

start "Miri 백엔드 (8000)" /D "%~dp0backend" cmd /k "uv run uvicorn app.main:app --host 127.0.0.1 --port 8000"
start "Miri 고객앱 (5173)" /D "%~dp0frontend\customer" cmd /k "npm run dev -- --port 5173 --strictPort"
start "Miri 직원앱 (5174)" /D "%~dp0frontend\employee" cmd /k "npm run dev -- --port 5174 --strictPort"

echo 백엔드 모델 로딩에 수십 초 걸릴 수 있습니다. 잠시 후 브라우저가 자동으로 열립니다...
timeout /t 6 >nul
start "" "http://localhost:5173"
start "" "http://localhost:5174"
echo.
echo   백엔드 : http://localhost:8000/health
echo   고객앱 : http://localhost:5173
echo   직원앱 : http://localhost:5174
echo   (각 서버 창을 닫으면 종료됩니다)
timeout /t 5 >nul
