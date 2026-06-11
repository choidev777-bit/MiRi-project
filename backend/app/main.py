"""미리(Miri) 백엔드 — FastAPI 통합 허브 (STAGE 0 스캐폴드).

lifespan 기동 순서:
  1) Logfire 관측 활성화 (configure + instrument_pydantic_ai/fastapi)
  2) SQLite 스키마 초기화 (init_db)
  3) ScoreService 1회 상주 로드 (앵커월 2026-02 피처스토어 결합)
앵커 차주 점수를 app.state.score_service로 공유 → 핸들러가 재로드 없이 사용.

STAGE 0은 '서버 틀'만 세운다. 화면용 스키마 변환(어댑터)·오케스트레이터·RAG는
STAGE 1~ 에서 이 틀 위에 얹는다(틀 재작업 불필요).
"""
from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app import config
from app.action.products_store import load_products
from app.credit_service import build_score_service
from app.db.database import init_db
from app.governance import GovernanceService
from app.observability import configure_observability
from app.rag import RagService
from app.routers import action as action_router
from app.routers import borrowers as borrowers_router
from app.routers import customer as customer_router
from app.routers import governance as governance_router
from app.routers import improve as improve_router
from app.routers import judge as judge_router
from app.routers import review as review_router
from app.routers import staff_extra as staff_extra_router
from app.routers import verification as verification_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s | %(message)s",
)
logger = logging.getLogger("miri.main")


async def _prewarm(app: FastAPI) -> None:
    """기동 직후 백그라운드 프리웜 — 화면 첫 진입을 즉시 응답시킨다(데모 스냅함).

      1) 포트폴리오 패널 선빌드(스레드 오프로드) → 첫 /borrowers 목록 즉시.
      2) LLM 활성 시 앵커 차주(박진철) 판단·추천을 staff/customer 양 트랙으로 미리 호출
         → 내러티브·추천 캐시 선적재 → 첫 상세 모달/고객 진단이 LLM 대기 없이 즉시.
    실패는 비치명(무시) — 패널은 첫 요청에서 lazy 빌드, LLM은 요청 시 예산 폴백으로 안전.
    """
    try:
        from app.adapters import portfolio_batch

        svc = getattr(app.state, "score_service", None)
        if svc is None:
            return
        app.state.portfolio_panel = await asyncio.to_thread(portfolio_batch.build_panel, svc)
        if config.LLM_ENABLED and config.PREWARM_ANCHOR:
            from app.action import recommend
            from app.agent.runner import run_judge

            anchor = config.ANCHOR_BORROWER
            gov = getattr(app.state, "governance", None)
            products = getattr(app.state, "products", None) or []
            rag = getattr(app.state, "rag", None)
            # staff·customer 판단·추천을 동시에 데워 캐시 선적재(순차 ~52s → 병렬 ~13s).
            await asyncio.gather(
                run_judge(svc, anchor, audience="staff", governance=gov),
                run_judge(svc, anchor, audience="customer", governance=gov),
                recommend.recommend_for_borrower(svc, products, anchor, audience="staff", rag=rag),
                recommend.recommend_for_borrower(svc, products, anchor, audience="customer", rag=rag),
            )
        logger.info("프리웜 완료 — 패널 + 앵커(%s) 캐시 준비", config.ANCHOR_BORROWER)
    except asyncio.CancelledError:
        raise
    except Exception as e:  # noqa: BLE001 — 프리웜 실패는 비치명(lazy 빌드·예산 폴백으로 안전)
        logger.warning("프리웜 실패(무해): %s", e)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1) 관측 (실패해도 기동 계속)
    configure_observability(app)
    # 2) DB 스키마
    db_path = init_db()
    logger.info("SQLite 초기화 완료: %s", db_path)
    # 3) 모델 상주
    app.state.score_service = build_score_service()
    # 4) 행동(STAGE 2) 상주 — 상품 카탈로그 + RAG 인덱스(기동 1회 빌드)
    app.state.products = load_products()
    app.state.rag = RagService.build(app.state.products)
    # 5) 거버넌스(STAGE 6) 상주 — 동의·감사·마스킹 단일 관문(상태없음, db 자기연결)
    app.state.governance = GovernanceService()
    logger.info(
        "기동 완료 — 앵커월=%s · 상품=%d · RAG=%s · 거버넌스 enforce=%s",
        config.ANCHOR_MONTH, len(app.state.products), app.state.rag.backend_name,
        app.state.governance.enforce,
    )
    # 6) 프리웜(논블로킹) — 패널·앵커 캐시 선적재. 기동을 막지 않는다.
    app.state.prewarm_task = asyncio.create_task(_prewarm(app))
    yield
    task = getattr(app.state, "prewarm_task", None)
    if task is not None and not task.done():
        task.cancel()
    app.state.score_service = None
    app.state.products = None
    app.state.rag = None
    app.state.governance = None


app = FastAPI(
    title="미리(Miri) 백엔드",
    version="0.1.0-stage1",
    summary="JB Fin:AI Challenge — 소상공인 부실 선제예방 AI Agent 통합 허브",
    lifespan=lifespan,
)

# CORS — 안치수 PWA(고객/직원 dev 서버) 라이브 연동 허용. X-RM-Id·X-Borrower-Token 헤더 통과.
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# STAGE 1 — 판단 오케스트레이터 엔드포인트(/api/judge)
app.include_router(judge_router.router)
# STAGE 2 — 행동(추천·상담대본·고객 지원) 엔드포인트
app.include_router(action_router.router)
# STAGE 4 — 어댑터: 직원 차주 목록·상세(judge+action 통합)·상태변경
app.include_router(borrowers_router.router)
# STAGE 4 — 직원 보조: 고객앱 상담신청·상담준비 기록 CRUD
app.include_router(staff_extra_router.router)
# STAGE 4 — 고객 어댑터: 내정보·진단(건강도 반전)·홈신호·상담신청
app.include_router(customer_router.router)
# STAGE 4 — 검증뷰 엔드포인트(/api/staff/verification)
app.include_router(verification_router.router)
# STAGE 5 — 개선(재학습 배관·AUC 비교) 엔드포인트(/api/staff/improve)
app.include_router(improve_router.router)
# STAGE 6 — 거버넌스(동의·연결·데이터사용내역) 엔드포인트
app.include_router(governance_router.router)
# STAGE 7 — 리뷰 하이브리드(비정형 신호 레이어) 엔드포인트
app.include_router(review_router.router)


@app.get("/health", tags=["system"])
def health():
    """기동 헬스체크 — 모델 상주 여부·앵커월·아티팩트 경로."""
    svc = getattr(app.state, "score_service", None)
    return {
        "status": "ok",
        "score_service_loaded": svc is not None,
        "anchor_month": config.ANCHOR_MONTH,
        "artifacts_dir": str(config.ARTIFACTS_DIR),
        "db_path": str(config.DB_PATH),
    }


@app.get("/health/score/{borrower_id}", tags=["system"])
def health_score(borrower_id: str):
    """STAGE 0 스모크: 모델→ScoreService→assess_borrower 흐름이 끝까지 도는지 확인.

    ※ 여기 출력은 **모델 어휘(0~1·triage·crisis_type 6종)** 원본이다. 화면 어휘
       (0~100·arche 8종)로의 변환은 STAGE 4 스키마 어댑터 책임 — 아직 입히지 않는다.
    """
    from app import miri_credit_bridge as mc

    svc = getattr(app.state, "score_service", None)
    if svc is None:
        raise HTTPException(status_code=503, detail="ScoreService 미상주")

    res = mc.assess_borrower(svc, borrower_id)
    if isinstance(res, mc.DataUnavailable):
        return {"borrower_id": borrower_id, "available": False, "reason": res.reason}
    return {"borrower_id": borrower_id, "available": True, "assessment": res.model_dump()}
