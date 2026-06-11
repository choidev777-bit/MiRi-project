"""리뷰 하이브리드 엔드포인트 — STAGE 7 (팀 재검토 안건).

  GET  /api/staff/borrowers/{id}/review-signals   비정형 신호 레이어(월별 rv_* 추세 + 최신 신호)
  POST /api/review/score                            리뷰 1건 운영건강도(1~5) — 운영 컴포넌트 시연
  POST /api/review/extract                          리뷰 1건 → 5 이진 선행신호 — 운영 컴포넌트 시연

review-signals는 차주 데이터 접근이므로 거버넌스 게이트(purpose=review_signal=외부 운영 신호 동의)를
통과한다. score/extract는 임의 텍스트 1건 분석(차주 비귀속)이라 게이트 없이 운영 데모.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from app.governance import guard_and_audit
from app.review import build_signal_layer, extract_signals, score_review
from app.review.schemas import ReviewBinarySignals, ReviewHealthScore, ReviewSignalLayer

router = APIRouter(tags=["review"])


@router.get("/api/staff/borrowers/{borrower_id}/review-signals", response_model=ReviewSignalLayer)
def get_review_signals(borrower_id: str, request: Request, anchor_month: str | None = None):
    """차주 비정형 리뷰 신호 레이어(모델 밖). 동의 게이트 통과 후 감사로그 기록.

    기본은 데모 앵커월(config.ANCHOR_MONTH)까지로 절단해 점수 판단과 정합. anchor_month
    쿼리로 다른 시점(예: 미래 회복월) 검수 가능."""
    gov = getattr(request.app.state, "governance", None)
    if gov is not None:
        guard_and_audit(
            gov, request, borrower_id=borrower_id, purpose="review_signal",
            action="review_signal", related_screen="E3", default_role="rm",
            data_used="공개 리뷰 신호",
        )
    return build_signal_layer(borrower_id, anchor_month=anchor_month)


class ReviewTextRequest(BaseModel):
    text: str


@router.post("/api/review/score", response_model=ReviewHealthScore)
async def post_review_score(body: ReviewTextRequest):
    """리뷰 1건 → 운영건강도 1~5(맛 평가 아님). LLM 가용 시 LLM, 아니면 결정적 폴백."""
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="리뷰 텍스트가 비었습니다.")
    return await score_review(body.text)


@router.post("/api/review/extract", response_model=ReviewBinarySignals)
async def post_review_extract(body: ReviewTextRequest):
    """리뷰 1건 → 5 이진 선행신호. LLM 가용 시 LLM, 아니면 결정적 폴백."""
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="리뷰 텍스트가 비었습니다.")
    return await extract_signals(body.text)
