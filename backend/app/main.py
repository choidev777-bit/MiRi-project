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
from app.governance.policy_watch import record_policy_state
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


def _prewarm_targets(panel, anchor: str) -> list[str]:
    """프리웜 대상 차주 id — '우선 케어'(C·D 등급 또는 delta≥임계) 위험 우선 정렬·앵커 제외·상한.

    default 필터 'attn'이 먼저 보여주는(=상세 모달이 먼저 클릭되는) 집합을 미리 데운다.
    score_12m 내림차순으로 위험 높은 차주를 먼저 → 데모 첫 클릭이 가장 빨리 준비된다.
    """
    rows: list[tuple[str, float]] = []
    for bid, rec in panel.by_id.items():
        if bid == anchor:                       # 앵커는 위에서 양 트랙으로 이미 데움
            continue
        triage = rec.get("triage")
        delta = rec.get("delta", 0) or 0
        if triage in config.PREWARM_GRADES or delta >= config.PREWARM_DELTA_MIN:
            rows.append((bid, rec.get("score_12m", 0.0)))
    rows.sort(key=lambda x: x[1], reverse=True)
    return [bid for bid, _ in rows[: config.PREWARM_MAX]]


async def _prewarm(app: FastAPI) -> None:
    """기동 직후 백그라운드 프리웜 — 화면 첫 진입을 즉시 응답시킨다(데모 스냅함).

      1) 포트폴리오 패널 선빌드(스레드 오프로드) → 첫 /borrowers 목록 즉시.
      2) LLM 활성 시 앵커 차주(박진철) 판단·추천을 staff/customer 양 트랙으로 미리 호출
         → 내러티브·추천 캐시 선적재 → 첫 상세 모달/고객 진단이 LLM 대기 없이 즉시.
      3) '우선 케어'(C·D + 급변) 차주의 staff 판단·추천도 동시성 제한으로 데움 → 앵커 외
         차주를 처음 열어도 콜드 LLM 대기(~13s) 없이 즉시(캐시 히트 ~1s).
    실패는 비치명(무시) — 패널은 첫 요청에서 lazy 빌드, LLM은 요청 시 예산 폴백으로 안전.
    """
    try:
        from app.adapters import portfolio_batch

        svc = getattr(app.state, "score_service", None)
        if svc is None:
            return
        panel = await asyncio.to_thread(portfolio_batch.build_panel, svc)
        app.state.portfolio_panel = panel

        # 사전계산 스냅샷이 있으면 즉시 로드 → 콜드 0(전 차주 웜·라이브 LLM 0). 라이브 워밍 생략.
        snap = config.LLM_SNAPSHOT_PATH
        if snap.exists():
            import json
            from app.action.recommend import prime_reco_cache
            from app.agent.runner import prime_narration_cache
            from app.assess_cache import prime_assess_cache

            data = await asyncio.to_thread(lambda: json.loads(snap.read_text(encoding="utf-8")))
            a = prime_assess_cache(data.get("assess", []))
            n = prime_narration_cache(data.get("narration", []))
            r = prime_reco_cache(data.get("reco", []))
            app.state.prewarm_done = True
            logger.info("프리웜 완료 — 스냅샷 로드(assess=%d · narration=%d · reco=%d) → 콜드 0 · 라이브 LLM·SHAP 0",
                        a, n, r)
            return

        if not (config.LLM_ENABLED and config.PREWARM_ANCHOR):
            logger.info("프리웜 완료 — 패널만 준비(LLM 비활성/프리웜 off)")
            app.state.prewarm_done = True
            return

        from app.action import recommend
        from app.agent.runner import run_judge

        anchor = config.ANCHOR_BORROWER
        gov = getattr(app.state, "governance", None)
        products = getattr(app.state, "products", None) or []
        rag = getattr(app.state, "rag", None)

        # ① 앵커: staff·customer 판단·추천을 동시에 데워 캐시 선적재(순차 ~52s → 병렬 ~13s).
        await asyncio.gather(
            run_judge(svc, anchor, audience="staff", governance=gov),
            run_judge(svc, anchor, audience="customer", governance=gov),
            recommend.recommend_for_borrower(svc, products, anchor, audience="staff", rag=rag),
            recommend.recommend_for_borrower(svc, products, anchor, audience="customer", rag=rag),
        )

        # 디바운스 — 광역 워밍을 잠깐 늦춘다. --reload 저장 폭주 시 이 sleep 도중 프로세스 재시작이
        #   프리웜 태스크를 취소(lifespan finally의 task.cancel) → 저장마다 40명 재워밍을 막는다.
        #   데모(1회 부팅)엔 사실상 무영향(광역 워밍은 어차피 수십 초~분 단위).
        if config.PREWARM_DELAY > 0:
            await asyncio.sleep(config.PREWARM_DELAY)

        # ② 우선 케어 차주: staff 트랙(상세 모달용)만, 동시성 제한으로 순차 가까이 데움.
        #    차주당 판단·추천 2콜이 병렬 → 동시 in-flight = PREWARM_CONCURRENCY × 2.
        targets = _prewarm_targets(panel, anchor)
        if targets:
            sem = asyncio.Semaphore(max(1, config.PREWARM_CONCURRENCY))

            async def warm_one(bid: str) -> None:
                async with sem:
                    try:
                        await asyncio.gather(
                            run_judge(svc, bid, audience="staff", governance=gov),
                            recommend.recommend_for_borrower(svc, products, bid, audience="staff", rag=rag),
                        )
                    except asyncio.CancelledError:
                        raise
                    except Exception as e:  # noqa: BLE001 — 차주 1명 실패는 비치명(요청 시 예산 폴백)
                        logger.warning("프리웜 차주 실패(무해) %s: %s", bid, e)

            logger.info("프리웜 — 우선케어 %d명 시작(동시 %d)", len(targets), config.PREWARM_CONCURRENCY)
            await asyncio.gather(*(warm_one(b) for b in targets))

        app.state.prewarm_done = True
        logger.info("프리웜 완료 — 패널 + 앵커(%s) + 우선케어 %d명 캐시 준비",
                    config.ANCHOR_BORROWER, len(targets))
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
    # 5-1) 판단 정책 감사 — 등급 경계·안전검사 임계가 바뀌었으면 감사로그에 남긴다(best-effort)
    record_policy_state()
    logger.info(
        "기동 완료 — 앵커월=%s · 상품=%d · RAG=%s · 거버넌스 enforce=%s",
        config.ANCHOR_MONTH, len(app.state.products), app.state.rag.backend_name,
        app.state.governance.enforce,
    )
    # 6) 프리웜(논블로킹) — 패널·앵커·우선케어 캐시 선적재. 기동을 막지 않는다.
    app.state.prewarm_done = False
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
        # 프리웜 완료 여부 — 데모 운영자가 '캐시 준비됨(우선케어 즉시)'을 확인하는 신호.
        #   False 동안 안 데워진 차주를 처음 열면 콜드(~13s) — 완료 후 시연 권장.
        "prewarm_done": getattr(app.state, "prewarm_done", False),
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
