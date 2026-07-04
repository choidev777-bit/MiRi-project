"""직원 차주 엔드포인트 — STAGE 4 어댑터 통합(판단+행동 → 화면).

  GET  /api/staff/borrowers              포트폴리오 목록(배치 서빙) + 서버 필터
  GET  /api/staff/borrowers/{id}         BorrowerDetail(judge+recommendation 통합) ★최대
  POST /api/staff/borrowers/{id}/status  상태 변경(거버넌스 게이트 + 감사)

목록 = 상주 피처스토어 1패스 평가(PortfolioPanel 캐시). 상세 = 실시간 단건(assess+recommend+LLM).
둘 다 같은 피처스토어를 SSOT로 써서 목록↔상세 점수가 일관(앵커 박진철 D/83).
"""
from __future__ import annotations

import asyncio
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.action import recommend
from app.action.matcher import borrower_row
from app.adapters import crisis_arche, portfolio_batch, profiles, screen
from app.adapters.portfolio_batch import assessment_from_panel
from app.adapters.schemas_screen import (
    AnalyzeBrief,
    AnalyzeLive,
    AnalyzeResponse,
    BorrowerDetail,
    BorrowerListResponse,
    BorrowerSummary,
    StatusChangeResponse,
)
from app.agent.portfolio import run_portfolio_analysis
from app.agent.runner import evict_narration, has_cached_narration, run_judge
from app.db.database import get_connection
from app.governance import guard_and_audit
from app import assess_cache
from app import config
from app import miri_credit_bridge as mc

router = APIRouter(prefix="/api/staff", tags=["staff-borrowers"])

_VALID_STATUS = {"new", "confirmed", "preparing", "done", "reopen"}
_DEFAULT_RM_ID = "RM-001"          # 데모 로그인 RM = 최연준(X-RM-Id 미전달 시)


def _svc(request: Request):
    svc = getattr(request.app.state, "score_service", None)
    if svc is None:
        raise HTTPException(status_code=503, detail="ScoreService 미상주")
    return svc


def get_panel(request: Request) -> portfolio_batch.PortfolioPanel:
    """포트폴리오 패널(최초 1회 빌드 후 app.state 캐시). 상태변경은 패널 무관(DB 직접)."""
    panel = getattr(request.app.state, "portfolio_panel", None)
    if panel is None:
        panel = portfolio_batch.build_panel(_svc(request))
        request.app.state.portfolio_panel = panel
    return panel


# ── ① 목록 ────────────────────────────────────────────────────────────
def _passes_filter(s: BorrowerSummary, filt: str | None, rm_key: str, profile: dict) -> bool:
    if not filt or filt == "all":
        return True
    if filt == "attn":
        return s.grade in ("C", "D") or s.delta >= 6 or s.status == "reopen"
    if filt == "mine":
        return rm_key in (profile.get("rm_id", ""), profile.get("rm", ""))
    if filt in ("A", "B", "C", "D"):
        return s.grade == filt
    return True


@router.get("/borrowers", response_model=BorrowerListResponse)
def list_borrowers(request: Request, filter: str | None = None, rm: str | None = None):
    """포트폴리오 요약 목록(배치). filter=attn|mine|all|A|B|C|D, rm=담당자(미지정=데모 RM)."""
    panel = get_panel(request)
    rm_key = rm or request.headers.get("X-RM-Id") or _DEFAULT_RM_ID

    conn = get_connection()
    try:
        profs = profiles.load_profiles(conn)
    finally:
        conn.close()

    all_items: list[BorrowerSummary] = []
    filtered: list[BorrowerSummary] = []
    for bid, rec in panel.by_id.items():
        profile = profs.get(bid)
        if profile is None:
            continue
        a = assessment_from_panel(rec)
        arche = crisis_arche.arche_of(a.crisis_type, a.triage)
        summary = screen.to_borrower_summary(
            a, profile, delta=rec["delta"], reason_lead=screen.reason_lead_for(arche)
        )
        all_items.append(summary)
        if _passes_filter(summary, filter, rm_key, profile):
            filtered.append(summary)

    filtered.sort(key=lambda s: s.score, reverse=True)   # 위험 우선
    return BorrowerListResponse(total=len(all_items), items=filtered)


# ── ② 상세(판단+행동 통합) ────────────────────────────────────────────
@router.get("/borrowers/{borrower_id}", response_model=BorrowerDetail)
async def get_borrower_detail(borrower_id: str, request: Request):
    """차주 전체 평가 — 실시간 판단(점수·SHAP·LLM 서술) + 행동(추천·차단·care) 통합."""
    svc = _svc(request)
    gov = getattr(request.app.state, "governance", None)
    if gov is not None:
        guard_and_audit(gov, request, borrower_id=borrower_id, purpose="judge",
                        action="view_detail", related_screen="E3", default_role="rm",
                        data_used="차주 프로필, 시계열 피처, 추천상품")

    # 평가(점수·SHAP)는 캐시 우선 — 스냅샷 prime 시 SHAP 라이브 0 → 모달 ~200ms. 미스는 즉석 계산.
    assessment = assess_cache.get(svc, borrower_id)
    if isinstance(assessment, mc.DataUnavailable):
        raise HTTPException(status_code=404, detail=f"차주 평가 불가: {assessment.reason}")

    products = getattr(request.app.state, "products", None) or []
    rag = getattr(request.app.state, "rag", None)
    # 판단(LLM 서술)·행동(LLM grounding)을 동시 실행. 사전계산 스냅샷이 로드돼 있으면 둘 다
    # 캐시 히트라 LLM 없이 즉시(~1.4s). 미스(스냅샷 밖)면 DETAIL_LLM_DEADLINE 안에 LLM이
    # 안 끝날 때 결정적 서술로 즉시 응답 → 모달이 항상 3초 천장 안에 뜬다.
    deadline = config.DETAIL_LLM_DEADLINE
    judge, reco = await asyncio.gather(
        run_judge(svc, borrower_id, audience="staff", governance=gov, budget=deadline, assessment=assessment),
        recommend.recommend_for_borrower(svc, products, borrower_id, audience="staff", rag=rag,
                                         budget=deadline, assessment=assessment),
    )
    feature_row = borrower_row(svc, borrower_id)

    conn = get_connection()
    try:
        profile = profiles.load_profile(conn, borrower_id)
    finally:
        conn.close()
    if profile is None:
        profile = {"name": borrower_id, "owner": "", "rm": "", "status": "new"}

    rec = get_panel(request).get(borrower_id) or {}
    trend = rec.get("trend") or [round(assessment.score_12m * 100)] * 12
    delta = rec.get("delta", 0)

    return screen.to_borrower_detail(
        assessment, reco, judge.narration, profile, feature_row, trend=trend, delta=delta
    )


# ── ③ 상태 변경 ───────────────────────────────────────────────────────
class StatusRequest(BaseModel):
    status: str


@router.post("/borrowers/{borrower_id}/status", response_model=StatusChangeResponse)
def change_status(borrower_id: str, body: StatusRequest, request: Request):
    """차주 케어 상태 변경(new→confirmed→preparing→done/reopen) + 감사로그."""
    status = body.status.strip()
    if status not in _VALID_STATUS:
        raise HTTPException(status_code=400, detail=f"알 수 없는 상태: {status}")

    conn = get_connection()
    try:
        cur = conn.execute(
            "UPDATE borrowers SET status = ? WHERE borrower_id = ?", (status, borrower_id)
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail=f"차주 없음: {borrower_id}")
    finally:
        conn.close()

    gov = getattr(request.app.state, "governance", None)
    if gov is not None:
        guard_and_audit(gov, request, borrower_id=borrower_id, purpose="status_change",
                        action="status_change", related_screen="E3", default_role="rm",
                        data_used=f"상태={status}")
    return StatusChangeResponse(id=borrower_id, status=status)


# ── ④ MiRi 분석 트리거 ────────────────────────────────────────────────
@router.post("/analyze", response_model=AnalyzeResponse)
async def run_analysis(request: Request):
    """'MiRi 분석 시작' — ① 포트폴리오 에이전트 run: LLM이 assess_portfolio 도구를
    호출해 전 차주 ML 배치(LightGBM 1패스)를 실행하고 총평(brief)을 서술 ② 상위
    위험(C/D) N명은 narration 캐시를 비우고 판단 에이전트를 라이브 실행해 LLM이
    assess_borrower 도구를 실제 호출하게 한다(시연 실증). LLM OFF/실패 시 두 단계
    모두 결정적 폴백으로 강등되므로 오프라인에서도 200이다. 동의 차단 차주는 라이브
    대상에서 제외."""
    t0 = time.perf_counter()
    svc = _svc(request)
    gov = getattr(request.app.state, "governance", None)

    conn = get_connection()
    try:
        profs = profiles.load_profiles(conn)
    finally:
        conn.close()

    # ① 배치 — 에이전트가 assess_portfolio 도구로 실행(LLM). 폴백이어도 패널은 항상 생성.
    brief, panel, tool_called = await run_portfolio_analysis(svc, profs)
    request.app.state.portfolio_panel = panel

    # ② 라이브 대상 선정 — C/D를 위험점수 내림차순 상위 N명(프로필 있는 차주만).
    candidates = sorted(
        (rec for bid, rec in panel.by_id.items() if rec["triage"] in ("C", "D") and bid in profs),
        key=lambda r: r["default_score"], reverse=True,
    )[: config.ANALYZE_LIVE_TOP_N]

    async def _live(rec: dict) -> AnalyzeLive | None:
        bid = rec["borrower_id"]
        if gov is not None:
            try:
                guard_and_audit(gov, request, borrower_id=bid, purpose="judge",
                                action="analyze_live", related_screen="E2", default_role="rm",
                                data_used="차주 시계열 피처, 판단 서술(라이브)")
            except HTTPException:
                return None                      # 동의 차단 — 라이브 제외(배치는 유지)
        # LLM 활성일 때만 캐시를 비워 라이브 재생성을 강제한다. 비활성이면 사전계산
        # 스냅샷 서술을 보존(evict하면 결정적 폴백으로 모달 품질만 떨어진다).
        if config.LLM_ENABLED:
            evict_narration(bid, "staff")
        assessment = assess_cache.get(svc, bid)
        if isinstance(assessment, mc.DataUnavailable):
            return None
        judge = await run_judge(svc, bid, audience="staff", governance=gov,
                                assessment=assessment)
        narration = judge.narration
        return AnalyzeLive(
            id=bid,
            name=profs.get(bid, {}).get("name", ""),
            grade=rec["triage"],
            score=round(rec["default_score"] * 100),
            headline=narration.headline if narration else "",
            # evict 직후 재적재 = 이번 호출에서 LLM이 도구를 호출해 생성했다는 증거
            # (run_judge는 LLM 성공분만 캐시). LLM OFF면 스냅샷 히트와 무관하게 False.
            llmLive=config.LLM_ENABLED and has_cached_narration(bid, "staff"),
        )

    live_results = await asyncio.gather(*(_live(rec) for rec in candidates))
    live = [x for x in live_results if x is not None]

    return AnalyzeResponse(
        analyzed=len(panel.by_id),
        llmEnabled=config.LLM_ENABLED,
        agentToolCalled=tool_called,
        brief=AnalyzeBrief(headline=brief.headline, summary=brief.summary, fallback=brief.fallback),
        live=live,
        elapsedMs=round((time.perf_counter() - t0) * 1000),
    )
