# MiRi 백엔드 — 시연 배포용 (Railway / Render 등 Docker 웹서비스 공용)
#
# 구조상 주의:
#  - 백엔드(app)는 miri_credit/src 를 sys.path 로 import(코드 0줄 수정 원칙, app/miri_credit_bridge.py).
#  - 모델 아티팩트(miri_credit/artifacts/)는 .gitignore 대상 → 이미지 빌드 단계에서 생성해야 함.
#  - 백엔드가 참조하는 데이터: repo 루트 data/**, miri_credit/data/**, backend/miri.db, llm_cache_snapshot.json.
#  → 반드시 repo 루트를 빌드 컨텍스트로 사용한다:  docker build -t miri-backend .
#
# 런타임 환경변수(호스트 대시보드에서 주입):
#   ANTHROPIC_API_KEY      실시간 Claude(있으면 라이브, 없으면 결정적 폴백+캐시)
#   MIRI_CORS_ORIGINS      https://<customer>.vercel.app,https://<employee>.vercel.app  (배포 후 확정값으로 설정)
#   (선택) MIRI_ANCHOR_MONTH 기본 2025-10, MIRI_GOVERNANCE_ENFORCE 기본 1

FROM ghcr.io/astral-sh/uv:python3.11-bookworm-slim

# LightGBM 런타임(OpenMP) — 미설치 시 부팅/스코어링 시 로드 실패
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 소스 복사 (frontend·node_modules·.venv·디자인시스템 등은 .dockerignore로 제외)
COPY . /app

# 1) miri_credit 환경 동기화 + 모델 아티팩트(28피처) 빌드 → miri_credit/artifacts/model_latest
RUN cd /app/miri_credit \
    && uv sync --frozen \
    && uv run python src/build_artifacts.py

# 2) 백엔드 환경 동기화 (자체 venv에 ML 런타임 포함)
RUN cd /app/backend && uv sync --frozen

# 3) SQLite 시드(miri.db 생성) — 빌드 타임 베이크(시연용, 컨테이너 재시작 시 초기화 허용)
RUN cd /app/backend && uv run python -m app.db.seed

# 데모 앵커 고정(명시). CORS·API키는 호스트 시크릿으로 주입.
ENV MIRI_ANCHOR_MONTH=2025-10 \
    MIRI_GOVERNANCE_ENFORCE=1 \
    PORT=8000

EXPOSE 8000

# --reload 제거(운영), 호스트 주입 $PORT 바인딩
CMD ["sh", "-c", "cd /app/backend && uv run uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
