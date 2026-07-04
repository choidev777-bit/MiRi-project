"""고객 엔드포인트 — STAGE 4 고객 어댑터 + 상담신청 왕복.

  GET  /api/customer/me            내 정보(마스킹·연결상태)
  GET  /api/customer/diagnosis     진단(건강도 4축 반전·코칭 톤) ★
  GET  /api/customer/home-signal   홈 신호(위기유형 코칭)
  POST /api/customer/consult       상담 신청 → app_requests 적재(HITL, 자동발송 없음)
  GET  /api/customer/consult       내 상담 내역

데모 세션 차주 = 박진철(B-HERO-001), X-Borrower-Token 헤더로 도출(경로에 없음, 명세 §0-3).
점수·등급은 절대 노출하지 않는다(정보차단벽). 자유텍스트는 customer_screen에서 누수 후검증.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pandas as pd
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from app.action.matcher import borrower_row
from app.adapters import customer_screen as cs
from app.adapters import profiles
from app.db.database import get_connection
from app.governance import guard_and_audit
from app import miri_credit_bridge as mc

router = APIRouter(prefix="/api/customer", tags=["customer"])

_KST = timezone(timedelta(hours=9))

# 상담 enum → 표시 라벨(고객앱 fixtures CONSULT_OPTIONS 정합).
_PURPOSE_LABEL = {
    "상환조정": "상환 일정 조정", "정책자금": "정책자금·지원 확인", "비용점검": "비용 구조 점검",
    "운영자금": "운영자금 마련", "기타": "기타 상담",
}
_METHOD_LABEL = {"전화": "전화 상담", "지점": "지점 방문", "비대면": "비대면 상담"}
_CONTACT_BY = {
    "오늘 오후": "오늘 오후 6시 이전", "내일 오전": "내일 오전 중",
    "내일 오후": "내일 오후 중", "이번 주 중": "이번 주 안에",
}
_STATUS_LABEL = {"received": "접수됨", "assigned": "담당 배정", "done": "상담 완료"}


def _svc(request: Request):
    svc = getattr(request.app.state, "score_service", None)
    if svc is None:
        raise HTTPException(status_code=503, detail="ScoreService 미상주")
    return svc


def _session_borrower(request: Request) -> str:
    return request.headers.get("X-Borrower-Token") or "B-HERO-001"


def _gate(request: Request, bid: str, *, purpose: str, action: str, screen: str,
          data_used: str | None = None) -> None:
    gov = getattr(request.app.state, "governance", None)
    if gov is not None:
        guard_and_audit(gov, request, borrower_id=bid, purpose=purpose, action=action,
                        related_screen=screen, default_role="customer", data_used=data_used)


def _assess_or_404(svc, bid: str):
    a = mc.assess_borrower(svc, bid)
    if isinstance(a, mc.DataUnavailable):
        raise HTTPException(status_code=404, detail=f"진단 불가: {a.reason}")
    return a


# ── ① 내 정보 ─────────────────────────────────────────────────────────
@router.get("/me", response_model=cs.CustomerMe)
def get_me(request: Request):
    bid = _session_borrower(request)
    gov = getattr(request.app.state, "governance", None)
    _gate(request, bid, purpose="view_me", action="view_me", screen="C1",
          data_used="사업자 정보(마스킹)")
    conn = get_connection()
    try:
        profile = profiles.load_profile(conn, bid)
    finally:
        conn.close()
    if profile is None:
        raise HTTPException(status_code=404, detail=f"차주 없음: {bid}")
    status = gov.consent_status(bid) if gov is not None else _empty_consent(bid)
    return cs.build_me(profile, status)


def _empty_consent(bid):
    from app.governance.schemas import ConsentStatus
    return ConsentStatus(borrower_id=bid, consent_known=False, service_active=True,
                         required_total=0, required_granted=0)


# ── ② 진단 ────────────────────────────────────────────────────────────
@router.get("/diagnosis", response_model=cs.Diagnosis)
async def get_diagnosis(request: Request):
    bid = _session_borrower(request)
    svc = _svc(request)
    _gate(request, bid, purpose="judge", action="diagnosis", screen="C2",
          data_used="매출 흐름, 상권 정보, 금융행태")
    a = _assess_or_404(svc, bid)
    contribs = svc.contribs_borrower(bid)
    contribs = contribs if isinstance(contribs, dict) else {}
    from app.agent.runner import run_judge
    gov = getattr(request.app.state, "governance", None)
    judge = await run_judge(svc, bid, audience="customer", governance=gov)
    feature_row = borrower_row(svc, bid)
    sales6 = _sales6(svc, bid)

    conn = get_connection()
    try:
        profile = profiles.load_profile(conn, bid) or {}
    finally:
        conn.close()
    return cs.build_diagnosis(a, contribs, judge.narration, feature_row, profile, sales6)


def _sales6(svc, bid: str) -> list[cs.SalesPoint]:
    """피처스토어에서 차주 최근 6개월 월매출(만원) → SalesPoint[]. 단일 스냅샷이면 1점."""
    store = getattr(svc, "_store", None)
    if store is None or "borrower_id" not in store.columns:
        return []
    rows = store[store["borrower_id"].astype(str) == str(bid)].copy()
    if rows.empty or "monthly_sales_10k" not in rows.columns:
        return []
    if "as_of_month" in rows.columns:
        key = pd.to_datetime(rows["as_of_month"], format="%Y-%m", errors="coerce")
        rows = rows.assign(_t=key).sort_values("_t").tail(6)
    out: list[cs.SalesPoint] = []
    for _, r in rows.iterrows():
        m = str(r.get("as_of_month", ""))[5:7].lstrip("0") or "?"
        try:
            out.append(cs.SalesPoint(m=f"{m}월", v=round(float(r["monthly_sales_10k"]))))
        except (ValueError, TypeError):
            continue
    return out


# ── ③ 홈 신호 ─────────────────────────────────────────────────────────
@router.get("/home-signal", response_model=cs.HomeSignal)
async def get_home_signal(request: Request):
    bid = _session_borrower(request)
    svc = _svc(request)
    _gate(request, bid, purpose="judge", action="home_signal", screen="C0",
          data_used="매출 흐름, 결제 일정")
    a = _assess_or_404(svc, bid)
    from app.agent.runner import run_judge
    gov = getattr(request.app.state, "governance", None)
    judge = await run_judge(svc, bid, audience="customer", governance=gov)
    feature_row = borrower_row(svc, bid)
    return cs.build_home_signal(a, judge.narration, feature_row)


# ── ⑤ 상담 신청 ───────────────────────────────────────────────────────
class ConsultRequest(BaseModel):
    purpose: str
    method: str
    time: str
    memo: str | None = None


class ConsultTicket(BaseModel):
    id: str
    purpose: str
    method: str
    time: str
    status: str
    contactBy: str
    createdAt: str


class NextStep(BaseModel):
    n: str
    title: str
    desc: str


class ConsultResponse(BaseModel):
    ok: bool
    request: ConsultTicket
    nextSteps: list[NextStep]


class ConsultHistoryItem(BaseModel):
    id: str
    purpose: str
    method: str
    date: str
    status: str
    statusLabel: str


class ConsultHistory(BaseModel):
    history: list[ConsultHistoryItem]


def _next_seq(conn, ymd: str) -> int:
    cur = conn.execute(
        "SELECT COUNT(*) AS n FROM app_requests WHERE id LIKE ?", (f"REQ-{ymd}-%",)
    )
    return int(cur.fetchone()["n"]) + 1


@router.post("/consult", response_model=ConsultResponse)
def post_consult(body: ConsultRequest, request: Request):
    """상담 신청 → app_requests 적재. 자동발송 없음(HITL) — 직원 app-requests에 노출."""
    bid = _session_borrower(request)
    now = datetime.now(_KST)
    ymd = now.strftime("%Y%m%d")
    purpose_label = _PURPOSE_LABEL.get(body.purpose, body.purpose)
    method_label = _METHOD_LABEL.get(body.method, body.method)
    contact_by = _CONTACT_BY.get(body.time, "이번 주 안에")
    topic = f"{purpose_label} 문의"
    msg = (body.memo or "").strip() or f"{purpose_label} 관련 상담을 신청합니다."

    conn = get_connection()
    try:
        rid = f"REQ-{ymd}-{_next_seq(conn, ymd):03d}"
        conn.execute(
            """INSERT INTO app_requests
                 (id, borrower_id, purpose, method, time_pref, topic, msg, status, created_at)
               VALUES (?,?,?,?,?,?,?, 'received', ?)""",
            (rid, bid, body.purpose, body.method, body.time, topic, msg, now.isoformat()),
        )
        conn.commit()
    finally:
        conn.close()

    _gate(request, bid, purpose="recommend", action="consult_request", screen="C5",
          data_used="상담 신청")
    ticket = ConsultTicket(
        id=rid, purpose=purpose_label, method=method_label, time=body.time,
        status="received", contactBy=contact_by,
        createdAt=f"오늘 {now.strftime('%H:%M')}",
    )
    steps = [
        NextStep(n="1", title="담당자 배정", desc="전북은행 정읍지점 관계금융 담당이 배정돼요"),
        NextStep(n="2", title="연락", desc=f"{contact_by} 연락드릴 예정이에요"),
        NextStep(n="3", title="조건 확인", desc="사장님 상황에 맞는 지원 방법을 함께 확인해요"),
    ]
    return ConsultResponse(ok=True, request=ticket, nextSteps=steps)


# ── ⑦ AI 도우미 (STAGE 3 챗봇) ────────────────────────────────────────
class AssistantRequest(BaseModel):
    context: str                    # home | diagnosis | info | complete
    question: str
    session_id: str | None = None   # 멀티턴 대화 세션(클라이언트 생성). 없으면 스테이트리스.


class AssistantCta(BaseModel):
    go: str
    label: str


class AssistantResponse(BaseModel):
    answer: str
    evidence: str
    cta: AssistantCta


@router.post("/assistant", response_model=AssistantResponse)
async def post_assistant(body: AssistantRequest, request: Request):
    """고객 AI 도우미 — 오케스트레이터 코어 재사용(audience=customer 마스킹). 점수·등급 답변 금지."""
    bid = _session_borrower(request)
    svc = _svc(request)
    _gate(request, bid, purpose="judge", action="assistant", screen="C-AI",
          data_used="가게 신호 맥락")
    from app.agent.assistant import answer_question

    result = await answer_question(svc, bid, body.context, body.question,
                                   rag=getattr(request.app.state, "rag", None),
                                   session_id=body.session_id)
    return AssistantResponse(**result)


@router.get("/consult", response_model=ConsultHistory)
def get_consult_history(request: Request, limit: int = 20):
    """내 상담 내역(app_requests의 본인분, 최신순)."""
    bid = _session_borrower(request)
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT id, purpose, method, status, created_at
                 FROM app_requests WHERE borrower_id = ?
                ORDER BY created_at DESC LIMIT ?""",
            (bid, limit),
        ).fetchall()
    finally:
        conn.close()
    history = [
        ConsultHistoryItem(
            id=r["id"],
            purpose=_PURPOSE_LABEL.get(r["purpose"], r["purpose"] or "상담"),
            method=_METHOD_LABEL.get(r["method"], r["method"] or ""),
            date=str(r["created_at"])[:10].replace("-", "."),
            status=r["status"] or "received",
            statusLabel=_STATUS_LABEL.get(r["status"], "접수됨"),
        )
        for r in rows
    ]
    return ConsultHistory(history=history)
