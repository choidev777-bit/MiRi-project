"""행동(Act) 엔드포인트 — STAGE 2.

- 직원: 추천(금융지원 Top2~3 + fail-closed 차단 노출 + care/후속액션), AI 상담 대본(⑤).
- 고객: '부담 줄이는 방법'(④, 숫자·등급·차단 숨김 코칭 톤).

모델 진입점: match_for_borrower + funding_plan(결정적) → RAG grounding → LLM 압축·자연어화.
※ 출력은 모델·상품 어휘. 화면 enum(type loan|gov…, catalog key 8종) 최종 매핑은 STAGE 4 어댑터.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.action import generate_script, recommend_for_borrower
from app.action.recommend import to_customer_support
from app.action.schemas import CustomerSupport, Recommendation, ScriptResult
from app.governance import guard_and_audit

router = APIRouter(tags=["action"])


def _deps(request: Request):
    """기동 상주분(ScoreService·products·RagService) 공유 — 요청마다 재로드 안 함."""
    svc = getattr(request.app.state, "score_service", None)
    products = getattr(request.app.state, "products", None)
    if svc is None or products is None:
        raise HTTPException(status_code=503, detail="상주 리소스 미준비(ScoreService/products)")
    rag = getattr(request.app.state, "rag", None)
    return svc, products, rag


def _gate(request: Request, borrower_id: str, *, purpose: str, action: str,
          screen: str, role: str, data_used: str | None = None) -> None:
    """거버넌스 게이트(STAGE 6) — 동의 확인 + 감사. 필수동의 철회면 503으로 차단."""
    gov = getattr(request.app.state, "governance", None)
    if gov is not None:
        guard_and_audit(gov, request, borrower_id=borrower_id, purpose=purpose,
                        action=action, related_screen=screen, default_role=role,
                        data_used=data_used)


# ── 직원 트랙 ────────────────────────────────────────────────────────
@router.get("/api/staff/borrowers/{borrower_id}/recommendation", response_model=Recommendation)
async def staff_recommendation(borrower_id: str, request: Request, deps=Depends(_deps)):
    """차주 추천(금융지원 Top2~3 + 차단 + care + 후속액션). 직원은 차단분을 투명하게 본다."""
    svc, products, rag = deps
    _gate(request, borrower_id, purpose="recommend", action="recommend",
          screen="E4", role="rm", data_used="차주 프로필, 시계열 피처, 추천상품")
    return await recommend_for_borrower(svc, products, borrower_id, audience="staff", rag=rag)


class ScriptRequest(BaseModel):
    caseId: str
    financeKeys: list[str] | None = None   # 선택된 카탈로그 key(FinanceRec.key)·product_id 모두 허용(미지정=추천 전체)
    careKeys: list[str] | None = None      # 선택된 care key


@router.post("/api/staff/script:generate", response_model=ScriptResult)
async def staff_script_generate(body: ScriptRequest, request: Request, deps=Depends(_deps)):
    """AI 상담 대본 생성(⑤). 선택 금융지원·케어 반영 → 대본+초안. LLM 실패 시 결정적 폴백."""
    svc, products, rag = deps
    _gate(request, body.caseId, purpose="script", action="script",
          screen="E5", role="rm", data_used="차주 프로필, 추천상품, 케어")
    return await generate_script(
        svc, products, body.caseId,
        finance_keys=body.financeKeys, care_keys=body.careKeys, rag=rag,
    )


# ── 고객 트랙 ────────────────────────────────────────────────────────
@router.get("/api/customer/support", response_model=CustomerSupport)
async def customer_support(request: Request, deps=Depends(_deps)):
    """고객 '부담 줄이는 방법'(④). 데모 단일 사용자(박진철) — id는 세션에서 도출(경로에 없음).

    숫자·등급·차단 사유 노출 금지 → 비대출·구제성 옵션만 코칭 톤 카드로(고객앱 명세 §0·④).
    """
    svc, products, rag = deps
    borrower_id = _customer_session_borrower(deps)
    _gate(request, borrower_id, purpose="recommend", action="customer_support",
          screen="C3", role="customer", data_used="사업자 정보, 매출 흐름, 상권 정보")
    reco = await recommend_for_borrower(svc, products, borrower_id, audience="customer", rag=rag)
    return to_customer_support(reco)


def _customer_session_borrower(deps) -> str:
    """데모: 고객앱은 로그인 본인(박진철)만. 본선 SSO 토큰 → 차주 id 매핑 예정.

    히어로 차주가 있으면 그를, 없으면 첫 차주를 데모 본인으로 사용(앵커 정합).
    """
    from app import config

    svc, _, _ = deps
    store = getattr(svc, "_store", None)
    if store is not None and "borrower_id" in getattr(store, "columns", []):
        ids = store["borrower_id"].astype(str).unique().tolist()
        for hero in ("B-HERO-001",):
            if hero in ids:
                return hero
        if ids:
            return ids[0]
    return "B-HERO-001"
