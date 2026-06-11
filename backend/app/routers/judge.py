"""판단(Judge) 엔드포인트 — STAGE 1 오케스트레이터 노출.

실시간 what-if 단건 추론: 직원이 차주를 고르면 오케스트레이터가 결정적 판단 +
케어 톤 자연어 서술을 반환한다. (대시보드 대량 점수는 배치 산출물 서빙 — 별도)

※ 이 엔드포인트는 모델 어휘(triage·0~100) 원본을 직원 트랙으로 노출한다. 화면 어휘
   (arche 8종 등) 변환은 STAGE 4 스키마 어댑터가 이 위에 얹는다.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.agent.runner import run_judge
from app.agent.schemas import JudgeResponse
from app.governance import guard_and_audit

router = APIRouter(prefix="/api/judge", tags=["judge"])


def get_score_service(request: Request):
    svc = getattr(request.app.state, "score_service", None)
    if svc is None:
        raise HTTPException(status_code=503, detail="ScoreService 미상주")
    return svc


def _gate(request: Request, borrower_id: str, audience: str):
    """거버넌스 게이트(STAGE 6) — 동의 확인 + 감사로그. 필수동의 철회면 여기서 503.

    상주 governance를 deps 슬롯에 채워 오케스트레이터까지 전달한다(슬롯 완성)."""
    gov = getattr(request.app.state, "governance", None)
    if gov is None:
        return None
    is_customer = audience == "customer"
    guard_and_audit(
        gov, request, borrower_id=borrower_id, purpose="judge", action="judge",
        related_screen=("C2" if is_customer else "E3"),
        default_role=("customer" if is_customer else "rm"),
        data_used="차주 프로필, 시계열 피처",
    )
    return gov


class JudgeRequest(BaseModel):
    audience: str = "staff"            # staff | customer
    question: str | None = None        # what-if/자유질문(선택)


@router.post("/{borrower_id}", response_model=JudgeResponse)
async def judge(borrower_id: str, request: Request, body: JudgeRequest | None = None,
                svc=Depends(get_score_service)):
    body = body or JudgeRequest()
    gov = _gate(request, borrower_id, body.audience)
    return await run_judge(svc, borrower_id, audience=body.audience,
                           question=body.question, governance=gov)


@router.get("/{borrower_id}", response_model=JudgeResponse)
async def judge_get(borrower_id: str, request: Request, audience: str = "staff",
                    svc=Depends(get_score_service)):
    """브라우저·데모용 단순 조회(GET). 자유질문은 POST 사용."""
    gov = _gate(request, borrower_id, audience)
    return await run_judge(svc, borrower_id, audience=audience, governance=gov)
