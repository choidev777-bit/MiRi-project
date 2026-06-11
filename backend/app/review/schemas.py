"""리뷰 하이브리드 입출력 스키마 (STAGE 7 · 팀 재검토 안건).

⚠️ 모델 동결 원칙(리뷰하이브리드_README §5·§9): 학습셋 5000건엔 리뷰가 없어 frozen 모델은
   23피처 그대로다. rv_* 신호는 **모델 안에 넣지 않고**, 화면(E3/E4)에 **별도 '비정형 신호
   레이어'**로 노출한다 — 구조화 신호를 보강·교차검증하는 용도. (modelIntegrated=false로 못박음)
"""
from __future__ import annotations

from pydantic import BaseModel, Field

# rv_* → 한글 라벨 + 위기유형 매핑(README §5.2 FEATURE_TO_CRISIS). positive_revisit=완화(미매핑).
SIGNAL_META: dict[str, dict] = {
    "rv_quality_decline": {"label": "품질 저하", "crisis": "매출위기", "kind": "risk"},
    "rv_portion_menu_shrink": {"label": "양·메뉴 축소", "crisis": "현금경색", "kind": "risk"},
    "rv_low_traffic": {"label": "집객 부진", "crisis": "매출위기", "kind": "risk"},
    "rv_competition": {"label": "경쟁 심화", "crisis": "입지위기", "kind": "risk"},
    "rv_positive_revisit": {"label": "호평·재방문", "crisis": None, "kind": "mitigant"},
}


class ReviewSignalPoint(BaseModel):
    """월 1점 — 직전 N개월 평균 rv_* 신호(0~1) + 그 달 리뷰 수."""

    month: str
    signals: dict[str, float] = Field(description="rv_* → 0~1 (직전 N개월 평균, review_features 정합)")
    reviewCount: int


class LeadingReviewSignal(BaseModel):
    """최신월 두드러진 신호 1건(E3/E4 표시용)."""

    signal: str = Field(description="rv_* 피처명")
    label: str
    value: float = Field(description="최신월 신호 강도 0~1")
    crisisType: str | None = Field(default=None, description="매핑 위기유형(완화신호는 null)")
    kind: str = Field(description="risk | mitigant")


class ReviewSignalLayer(BaseModel):
    """차주 1명의 비정형 리뷰 신호 레이어(모델 밖). 구조화 판단을 보강·교차검증."""

    borrowerId: str
    asOfMonth: str | None = None
    modelIntegrated: bool = Field(default=False, description="frozen 모델 미반영(별도 신호 레이어)")
    available: bool = True
    leadingSignals: list[LeadingReviewSignal] = Field(default_factory=list)
    trend: list[ReviewSignalPoint] = Field(default_factory=list)
    note: str = (
        "리뷰 신호는 모델 점수에 들어가지 않는 별도 레이어입니다(모델 동결). 구조화 판단을 "
        "보강·교차검증하는 참고 신호이며, 조작 가능성이 있어 보수적으로 해석합니다."
    )


class ReviewHealthScore(BaseModel):
    """리뷰 1건 운영건강도(1~5) — review_score.py 계약 정합(맛 평가 아님)."""

    score: int = Field(ge=1, le=5, description="1 위험 ~ 5 안정(운영 건강도)")
    reason: str
    signals: list[str] = Field(default_factory=list, description="감지 신호 한글 태그")
    confidence: float = Field(ge=0.0, le=1.0)
    method: str = Field(description="llm | deterministic(키 없거나 실패 시 규칙 폴백)")
    llmEnabled: bool


class ReviewBinarySignals(BaseModel):
    """리뷰 1건 → 5 이진 선행신호 — review_llm_extract.py 계약 정합."""

    quality_decline: bool = False
    portion_menu_shrink: bool = False
    low_traffic: bool = False
    competition: bool = False
    positive_revisit: bool = False
    method: str = Field(description="llm | deterministic")
    llmEnabled: bool
