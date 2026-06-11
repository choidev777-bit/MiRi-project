"""검증(Verify) 엔드포인트 — STAGE 4. 직원 검증뷰(E6) API ⑦.

`GET /api/staff/verification`           개입 전후 효과 + 모델성능 + 인과분리(ITS)
`GET /api/staff/verification/{iid}`     개입 1건 분기추적 곡선(curve B→D→C)

이 라우터는 배치 산출물을 읽기만 한다(쓰기 없음). DB 연결은 요청 단위로 열고 닫는다.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.db.database import get_connection
from app.verification import build_case_tracking, build_verification
from app.verification.schemas import CaseTracking, VerificationResponse

router = APIRouter(prefix="/api/staff", tags=["verification"])


@router.get("/verification", response_model=VerificationResponse)
def get_verification():
    """케어 성과·사후관리 — 개입 KPI + 전후 비교 + 인과분리 보강."""
    conn = get_connection()
    try:
        return build_verification(conn)
    finally:
        conn.close()


@router.get("/verification/{intervention_id}", response_model=CaseTracking)
def get_verification_tracking(intervention_id: str):
    """개입 1건 분기추적 곡선(개입 후 월별 위험점수·Δ)."""
    conn = get_connection()
    try:
        tracking = build_case_tracking(conn, intervention_id)
    finally:
        conn.close()
    if tracking is None:
        raise HTTPException(status_code=404, detail=f"개입 추적 없음: {intervention_id}")
    return tracking
