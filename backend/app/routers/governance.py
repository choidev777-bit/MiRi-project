"""거버넌스 엔드포인트 — STAGE 6. 고객 동의·연결(⑧) + 데이터 사용내역(C4) + 직원 동의 조회.

고객앱 명세 §2-⑧ 정합:
  GET   /api/customer/consent        동의 현황(groups req·data·opt)
  PATCH /api/customer/consent        동의 변경(토글) — 필수 철회 시 서비스 중단 플로우
  POST  /api/customer/connect        데이터 연결(온보딩4) — 연결 id→동의 스코프 grant
  GET   /api/customer/data-usage     내 데이터 사용내역(감사로그 고객 투영, C4)
  GET   /api/staff/borrowers/{id}/consent   직원용 동의 현황(HITL 게이트 확인)

차주 id는 고객 트랙에선 **세션(X-Borrower-Token)에서 도출**(경로에 없음, 명세 §0-3).
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from app.governance.schemas import ConsentStatus, DataUsageResponse

router = APIRouter(tags=["governance"])

# 온보딩4 데이터 연결 id → 동의 스코프(연결=해당 데이터 활용 동의).
_CONNECT_SCOPE = {
    "bank": "credit_loan_info",
    "sales": "operation_sales_data",
    "area": "market_public_data",
    "ext": "external_operation_signal",
}


def _gov(request: Request):
    gov = getattr(request.app.state, "governance", None)
    if gov is None:
        raise HTTPException(status_code=503, detail="GovernanceService 미상주")
    return gov


def _session_borrower(request: Request) -> str:
    """고객 세션 차주(데모: 박진철 고정). 본선 SSO 토큰 → 차주 id 매핑."""
    return request.headers.get("X-Borrower-Token") or "B-HERO-001"


# ── 고객 동의(⑧) ─────────────────────────────────────────────────────
@router.get("/api/customer/consent", response_model=ConsentStatus)
def get_consent(request: Request):
    gov = _gov(request)
    bid = _session_borrower(request)
    return gov.consent_status(bid)


class ConsentPatchRequest(BaseModel):
    id: str                              # req | data | opt (그룹 단위 토글)
    agreed: bool


@router.patch("/api/customer/consent", response_model=ConsentStatus)
def patch_consent(body: ConsentPatchRequest, request: Request):
    """그룹토글(고객앱 §2-⑧ {id,agreed}). 그룹 내 전 스코프 일괄 변경.

    필수 그룹(req·data)을 끄면 이후 분석 요청이 service_stop(503)으로 막힌다(철회 플로우).
    응답은 ConsentStatus(groups 포함) — 프론트 ConsentResponse{groups}의 상위집합(잉여키 무시).
    """
    gov = _gov(request)
    bid = _session_borrower(request)
    return gov.set_consent_group(bid, body.id, body.agreed)


# 데이터 연결 id → 화면 표시 메타(연결 응답 래핑용).
_CONNECT_META = {
    "bank": ("전북은행 대출·계좌 정보", "대출·계좌·상환 정보"),
    "sales": ("운영·매출 데이터", "월매출·원가·순익 흐름"),
    "area": ("상권·공공 데이터", "상권·인구 변화"),
    "ext": ("리뷰·채용 등 공개 운영 신호", "공개 정보 있을 때만 참고"),
}


class ConnectRequest(BaseModel):
    id: str                              # bank | sales | area | ext


class ConnectResponseModel(BaseModel):
    ok: bool
    connection: dict                     # {id, name, desc, state}


@router.post("/api/customer/connect", response_model=ConnectResponseModel)
def post_connect(body: ConnectRequest, request: Request):
    """데이터 연결(온보딩4) = 해당 데이터 활용 동의 grant → 연결 1건 상태 반환(§2-⑧).

    응답 {ok, connection{id,name,desc,state:'done'}} (프론트 ConnectResponse 정합). 미지 id는 400.
    """
    gov = _gov(request)
    bid = _session_borrower(request)
    scope = _CONNECT_SCOPE.get(body.id)
    if scope is None:
        raise HTTPException(status_code=400, detail=f"알 수 없는 연결 id: {body.id}")
    gov.set_consent(bid, scope, True)
    name, desc = _CONNECT_META.get(body.id, (body.id, ""))
    return ConnectResponseModel(
        ok=True, connection={"id": body.id, "name": name, "desc": desc, "state": "done"}
    )


@router.get("/api/customer/data-usage", response_model=DataUsageResponse)
def get_data_usage(request: Request, limit: int = 20):
    """내 데이터 사용내역(C4) — 감사로그의 고객 투영(actor 라벨화·내부필드 비노출)."""
    gov = _gov(request)
    bid = _session_borrower(request)
    return gov.data_usage(bid, limit=limit)


# ── 직원 동의 조회 ────────────────────────────────────────────────────
@router.get("/api/staff/borrowers/{borrower_id}/consent", response_model=ConsentStatus)
def get_staff_consent(borrower_id: str, request: Request):
    """직원이 HITL 승인 전 차주 동의 범위를 확인(거버넌스 게이트 가시화)."""
    gov = _gov(request)
    return gov.consent_status(borrower_id)
