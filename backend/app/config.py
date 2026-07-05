"""백엔드 설정 — 경로·앵커월·DB. 모든 값은 환경변수로 오버라이드 가능(데모/본선 분리).

경로 기준: backend/app/config.py → backend/ → 레포 루트. 레포 내 산출물(miri_credit
아티팩트, 김설빈 data/)을 상대경로로 안전하게 가리킨다(작업 폴더 무관).
"""
from __future__ import annotations

import os
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
BACKEND_DIR = APP_DIR.parent
REPO_ROOT = BACKEND_DIR.parent

# backend/.env 로드 — 아래 os.getenv(특히 ANTHROPIC_API_KEY)보다 먼저. config가 가장
#   먼저 import되므로 여기서 1회 로드하면 전 모듈이 키를 본다. 따옴표는 dotenv가 벗긴다.
#   기존 os.environ 값은 덮지 않음(override=False) — CI·셸 주입을 .env가 가리지 않게.
try:
    from dotenv import load_dotenv

    load_dotenv(BACKEND_DIR / ".env", override=False)
except Exception:  # noqa: BLE001 — dotenv 부재/오류도 비치명(셸 환경변수로 폴백)
    pass

# ── miri_credit (이재용) ──────────────────────────────────────────────
MIRI_CREDIT_ROOT = REPO_ROOT / "miri_credit"
MIRI_CREDIT_SRC = MIRI_CREDIT_ROOT / "src"
# build_artifacts.py 기본 출력 = miri_credit/artifacts/model_latest (gitignore → 재생성 필요)
ARTIFACTS_DIR = Path(
    os.getenv("MIRI_ARTIFACTS_DIR", str(MIRI_CREDIT_ROOT / "artifacts" / "model_latest"))
)

# ── 피처스토어 (김설빈 heroes 더미: 데모 척추 5인 시계열) ──────────────
#   _plus = rv_* 리뷰신호 컬럼 포함(없어도 모델 FEATURE_COLS만 쓰므로 무해).
FEATURE_STORE_CSV = Path(
    os.getenv(
        "MIRI_FEATURE_STORE",
        str(REPO_ROOT / "data" / "borrowers" / "heroes_timeseries_plus.csv"),
    )
)
# 데모 today = 2026-06 (팀장 확정 2026-07-04: 시계열 12개월 창 2025-07~2026-06, 개입·회복 구간 제거).
#   B-HERO-001 위기피크 D 0.875 · 현금경색이 마지막 행 = 앵커. '평잔 60만원·고정비 미납 4건·
#   리뷰 양·메뉴 축소'가 2026-06 행을 묘사. 개입은 데모 중 상담신청으로만 발생(사전 기록 없음).
ANCHOR_MONTH = os.getenv("MIRI_ANCHOR_MONTH", "2026-06")

# ── 원천 데이터 (상품·거버넌스·개입) ──────────────────────────────────
PRODUCTS_JSON = Path(
    os.getenv("MIRI_PRODUCTS_JSON", str(REPO_ROOT / "data" / "products.json"))
)
PROFILE_CSV = REPO_ROOT / "data" / "borrowers" / "heroes_profile.csv"
# portfolio_dummy = 전체 차주 마스터(90곳 포트폴리오 + heroes 5, 단일 스냅샷)
PORTFOLIO_CSV = REPO_ROOT / "data" / "borrowers" / "portfolio_dummy.csv"
CONSENTS_CSV = REPO_ROOT / "data" / "governance" / "consents.csv"
INTERVENTION_CASES_CSV = REPO_ROOT / "data" / "interventions" / "intervention_cases.csv"

# ── 검증/개선 배치 산출물 (이재용 build_scores·build_intervention_tracking) ─────
#   STAGE 4 검증뷰 입력. scores.csv=월별 점수 패널(영웅 전체 시계열·포트폴리오 단일스냅샷),
#   intervention_tracking.csv=개입 후 분기추적(일관된 개입일·baseline), manifest=모델 AUC.
SCORES_CSV = Path(
    os.getenv("MIRI_SCORES_CSV", str(MIRI_CREDIT_ROOT / "data" / "scores.csv"))
)
INTERVENTION_TRACKING_CSV = Path(
    os.getenv(
        "MIRI_INTERVENTION_TRACKING_CSV",
        str(MIRI_CREDIT_ROOT / "data" / "intervention_tracking.csv"),
    )
)
MODEL_MANIFEST_JSON = ARTIFACTS_DIR / "manifest.json"

# ── SQLite (예선 데모) ────────────────────────────────────────────────
DB_PATH = Path(os.getenv("MIRI_DB_PATH", str(BACKEND_DIR / "miri.db")))

# ── CORS (프론트 라이브 연동) ─────────────────────────────────────────
#   안치수 PWA(고객/직원) dev 서버에서 백엔드 호출 허용. env로 오버라이드(콤마구분).
#   기본 = Vite dev(5173/5174) + preview(4173) + launch.json 고정 포트(직원 5180/5190·고객 5181).
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "MIRI_CORS_ORIGINS",
        "http://localhost:5173,http://localhost:5174,http://localhost:4173,"
        "http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:4173,"
        "http://localhost:5180,http://localhost:5181,http://localhost:5190,"
        "http://127.0.0.1:5180,http://127.0.0.1:5181,http://127.0.0.1:5190",
    ).split(",")
    if o.strip()
]

# ── 관측성 (Logfire) ─────────────────────────────────────────────────
#   토큰 없으면 'if-token-present' → 로컬 무전송으로 안전 기동(오프라인 데모).
LOGFIRE_SEND = os.getenv("LOGFIRE_SEND_TO_LOGFIRE", "if-token-present")
SERVICE_NAME = "miri-backend"

# ── LLM 오케스트레이터 (STAGE 1+) ─────────────────────────────────────
#   Claude Sonnet 4.6. 키 없으면 LLM_ENABLED=False → 결정적 폴백 서술로 안전 기동
#   (오프라인 데모에서도 점수·근거는 항상 나간다 — Logfire if-token-present와 동일 철학).
LLM_MODEL = os.getenv("MIRI_LLM_MODEL", "anthropic:claude-sonnet-4-6")
LLM_ENABLED = bool(os.getenv("ANTHROPIC_API_KEY"))
LLM_TEMPERATURE = float(os.getenv("MIRI_LLM_TEMPERATURE", "0.2"))
LLM_RETRIES = int(os.getenv("MIRI_LLM_RETRIES", "2"))
#   LLM 응답 예산(초). 판단/추천 LLM이 이 시간을 넘으면 결정적 폴백 서술로 강등(화면 무한대기
#   방지). 프론트(직원/고객) tryApi의 LLM 타임아웃(25s)보다 작게 두어 폴백 전에 항상 응답.
LLM_BUDGET_SECONDS = float(os.getenv("MIRI_LLM_BUDGET", "20"))
#   상담 대본(script:generate) 전용 예산. 대본+draft는 한국어 ~1,000자 구조화 출력이라
#   실측 20~35s — 공용 20s 예산으로는 항상 타임아웃돼 결정적 골격만 나갔다(선택 상품 미반영
#   버그와 겹쳐 '대본 품질' 이슈로 관측됨). 프론트 staff.ts SCRIPT_TIMEOUT_MS(60s)보다 작게.
LLM_SCRIPT_BUDGET_SECONDS = float(os.getenv("MIRI_SCRIPT_BUDGET", "45"))
#   데모 앵커 차주 — 기동 시 프리웜(판단·추천 캐시 선적재) 대상. 첫 상세/진단을 즉시 응답시킨다.
ANCHOR_BORROWER = os.getenv("MIRI_ANCHOR_BORROWER", "B-HERO-001")
#   앵커 프리웜 토글 — 기동 직후 백그라운드로 앵커 LLM을 미리 호출(데모 첫 진입 즉시). dev에서
#   매 재기동 LLM 호출이 부담되면 MIRI_PREWARM=0으로 끈다(끄면 첫 진입만 느리고 이후 캐시).
PREWARM_ANCHOR = os.getenv("MIRI_PREWARM", "1") not in {"0", "false", "False"}
#   프리웜 확장 — 앵커뿐 아니라 '우선 케어' 차주(기본 C·D 등급 + 급변 delta≥임계)의 staff
#   판단·추천 캐시를 기동 직후 미리 데운다 → 상세 모달 첫 진입의 콜드 LLM 대기(~13s)를 제거.
#   default 필터 'attn'이 먼저 보여주는(=먼저 클릭되는) 집합과 정합. 동시성·상한으로 LLM
#   호출 폭주(rate limit·비용)를 막는다. MIRI_PREWARM_MAX=0이면 앵커만 데움(기존 동작).
PREWARM_GRADES = {
    g.strip().upper()
    for g in os.getenv("MIRI_PREWARM_GRADES", "C,D").split(",")
    if g.strip()
}
PREWARM_DELTA_MIN = int(os.getenv("MIRI_PREWARM_DELTA_MIN", "6"))     # 급변 차주도 데움(isAttn 정합)
PREWARM_CONCURRENCY = int(os.getenv("MIRI_PREWARM_CONCURRENCY", "3")) # 동시 차주 수(차주당 LLM 2콜)
PREWARM_MAX = int(os.getenv("MIRI_PREWARM_MAX", "40"))               # 프리웜 차주 상한(비용 바운드)
#   광역 워밍 디바운스(초) — C·D 차주 워밍 시작을 이만큼 늦춘다. uvicorn --reload 개발 중 저장이
#   잦으면 이 sleep 도중 프로세스 재시작이 워밍 태스크를 취소 → 저장마다 40명을 재워밍하지 않는다
#   (개발 토큰/레이트리밋 보호). 데모는 1회 부팅이라 무영향. 0이면 디바운스 없음.
PREWARM_DELAY = float(os.getenv("MIRI_PREWARM_DELAY", "4"))

# ── LLM 캐시 스냅샷 (사전계산·영속) — 콜드 제거, 3초 천장 ────────────────
#   app.precompute가 전 차주 판단·추천 LLM 결과를 1회 생성해 이 파일에 저장한다. 부팅 시 main이
#   캐시에 즉시 로드 → 첫 순간부터 모든 차주가 웜(~1.4s)이고 데모 중 라이브 LLM 호출 0건
#   (키·네트워크 장애에도 안전). 파일이 없으면 기존 라이브 프리웜(앵커+C·D)으로 폴백.
LLM_SNAPSHOT_PATH = Path(os.getenv("MIRI_LLM_SNAPSHOT", str(BACKEND_DIR / "llm_cache_snapshot.json")))
#   precompute 동시성(차주-트랙 단위 · 각 judge+reco 2콜 병렬). 레이트리밋 보호.
PRECOMPUTE_CONCURRENCY = int(os.getenv("MIRI_PRECOMPUTE_CONCURRENCY", "4"))
#   상세 모달 라이브 LLM 데드라인(초) — 캐시 미스 시 이 시간 안에 LLM이 안 끝나면 결정적 서술로
#   즉시 응답해 3초 천장을 보장한다(오버헤드 ~1.4s + 데드라인 → 총 <3s). 스냅샷이 완비되면
#   전 차주 캐시 히트라 미발동(순수 안전망). 본선 실시간이면 올려도 됨.
DETAIL_LLM_DEADLINE = float(os.getenv("MIRI_DETAIL_DEADLINE", "1.0"))
#   'MiRi 분석 시작' 트리거(POST /api/staff/analyze)에서 LLM 에이전트를 라이브로 태울 상위
#   위험(C/D) 차주 수. 전 차주는 ML 배치(~1s)로 재평가하고, 이 N명만 narration 캐시를 비워
#   오케스트레이터가 assess_borrower 도구를 실제 호출하게 한다(차주당 ~13s, 병렬 실행).
ANALYZE_LIVE_TOP_N = int(os.getenv("MIRI_ANALYZE_LIVE_TOP_N", "3"))

# ── RAG (STAGE 2 · 행동) ──────────────────────────────────────────────
#   임베딩 백엔드(RAG구현 문서 §3 결정 = 로컬 bge-m3, 단 LLM_ENABLED와 같은 'degrade'
#   철학을 임베딩에도 적용). 'auto'=sentence-transformers 설치돼 있으면 bge-m3, 아니면
#   의존성 0 결정적 lexical 폴백(오프라인 데모 항상 동작). 'st'=강제 bge-m3, 'lexical'=강제 폴백.
RAG_EMBEDDINGS = os.getenv("MIRI_RAG_EMBEDDINGS", "auto")     # auto | st | lexical
RAG_EMBED_MODEL = os.getenv("MIRI_RAG_EMBED_MODEL", "BAAI/bge-m3")
RAG_LEXICAL_DIM = int(os.getenv("MIRI_RAG_LEXICAL_DIM", "1024"))  # 폴백 임베딩 차원
RAG_TOP_K = int(os.getenv("MIRI_RAG_TOP_K", "3"))

# ── 거버넌스 (STAGE 6) ────────────────────────────────────────────────
#   동의 체크·감사로그·마스킹/정보차단벽. data README가 백엔드에 지정한 GovernanceService.
#   감사로그 원천(seed) CSV 경로 — 런타임 append는 SQLite audit_log로 한다(CSV는 시드/참고용).
AUDIT_LOG_CSV = REPO_ROOT / "data" / "governance" / "audit_log.csv"
CUSTOMER_DATA_USAGE_CSV = REPO_ROOT / "data" / "governance" / "customer_data_usage_log.csv"
#   fail-closed 강제: 필수 동의가 '명시적으로 철회(granted=0)'면 서비스 중단(503). 기본 on.
#   ⚠️ '동의 기록 부재(미온보딩)'는 철회와 구분 — 부재는 차단하지 않고 감사만 남긴다(데모 관용).
GOVERNANCE_ENFORCE = os.getenv("MIRI_GOVERNANCE_ENFORCE", "1") not in {"0", "false", "False"}

# ── 개선/재학습 (STAGE 5 · ★MVP=뼈대만) ───────────────────────────────
#   결정(2026-06-11): 예선=재학습 배관(seam)+AUC 로깅 골격만. 합성 더미로 '실제 개선'
#   입증 불가(시간경과·실 부실라벨 부재) → "개선을 실증했다" 주장 금지(비과장 원칙).
#   데이터소스 seam: 'fixed'(예선 고정 스냅샷=이재용 학습 CSV) / 'real'(본선 커넥터, 미구현 stub).
#   RAG VectorStore Protocol과 '동일 추상화' — DataSource Protocol 뒤에 숨겨 본선 무수정 교체.
IMPROVE_DATA_SOURCE = os.getenv("MIRI_IMPROVE_DATA_SOURCE", "fixed")   # fixed | real
#   재학습 CV fold 수(학습 파라미터일 뿐 점수로직 무수정). 데모 빠른 시연용 축소 가능.
IMPROVE_RETRAIN_FOLDS = int(os.getenv("MIRI_IMPROVE_RETRAIN_FOLDS", "5"))
#   재학습 산출물 저장 경로(저장 옵션 사용 시). 기본은 model_latest를 덮지 않는 별도 디렉터리.
IMPROVE_ARTIFACTS_OUT = Path(
    os.getenv("MIRI_IMPROVE_ARTIFACTS_OUT", str(MIRI_CREDIT_ROOT / "artifacts" / "model_retrain"))
)
#   본선 라벨 적재소(label_store) — 실데이터 커넥터(real seam)가 소비하는 스냅샷·이벤트 보관소.
#   적재는 이재용 label_store.append_snapshots/ingest_outcomes, 소비는 datasource가 담당.
LABEL_STORE_DIR = Path(
    os.getenv("MIRI_LABEL_STORE_DIR", str(MIRI_CREDIT_ROOT / "data" / "label_store"))
)
#   검증 게이트(개선루프 1): 평가 홀드아웃 비율(학습에 안 쓴 데이터로 판정) · 후보 저장 경로.
IMPROVE_GATE_EVAL_FRAC = float(os.getenv("MIRI_IMPROVE_GATE_EVAL_FRAC", "0.2"))
IMPROVE_GATE_CANDIDATE_OUT = Path(
    os.getenv("MIRI_IMPROVE_GATE_CANDIDATE_OUT",
              str(MIRI_CREDIT_ROOT / "artifacts" / "model_candidate"))
)

# ── 리뷰 하이브리드 (STAGE 7 · 팀 재검토 안건) ─────────────────────────
#   교수 2차 피드백. rv_* 5신호를 **모델 밖 별도 '비정형 신호 레이어'**로 노출(모델 동결 원칙).
#   ⚠️ 학습셋 5000건엔 리뷰 없음 → 모델은 23피처 그대로. rv_*는 frozen model에 투입하지 않고
#   화면(E3/E4)에 보강·교차검증 신호로만 노출(리뷰하이브리드_README §5·§9 정합).
REVIEWS_CSV = REPO_ROOT / "data" / "borrowers" / "heroes_reviews.csv"
REVIEW_SIGNALS_CSV = REPO_ROOT / "data" / "borrowers" / "heroes_reviews_signals.csv"
REVIEW_WINDOW_MONTHS = int(os.getenv("MIRI_REVIEW_WINDOW", "3"))   # 직전 N개월 평활(review_features 정합)
