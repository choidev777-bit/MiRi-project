"""리뷰 하이브리드 입출력 스키마 (STAGE 7).

리뷰 rv_* 5신호는 합성 재학습으로 **모델에 반영**된다(23→28피처, D1·D2). 본 신호 레이어는
   그 rv_* 추세를 화면(E3/E4)에 **근거로 시각화**한다(점수 판단의 SHAP 사유를 보강).
   (modelIntegrated=true. 구 '모델 밖 별도 레이어'는 1~5 트랙 폐기 전 설계 — 2026-06-13 갱신)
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
    """차주 1명의 리뷰 rv_* 신호 추세 레이어. 모델 반영 점수의 근거를 시각화."""

    borrowerId: str
    asOfMonth: str | None = None
    modelIntegrated: bool = Field(default=True, description="모델에 rv_* 반영됨(28피처). 본 레이어는 근거 추세 시각화")
    available: bool = True
    leadingSignals: list[LeadingReviewSignal] = Field(default_factory=list)
    trend: list[ReviewSignalPoint] = Field(default_factory=list)
    note: str = (
        "리뷰 신호는 모델 점수에 반영되며(rv_* 5종, 28피처), 이 추세는 그 근거(SHAP 위험사유)를 "
        "시각화합니다. 리뷰는 조작 가능성이 있어 보조 신호로 보수적으로 해석합니다."
    )


class ReviewBinarySignals(BaseModel):
    """리뷰 1건 → 5 이진 선행신호 — review_llm_extract.py 계약 정합."""

    quality_decline: bool = False
    portion_menu_shrink: bool = False
    low_traffic: bool = False
    competition: bool = False
    positive_revisit: bool = False
    method: str = Field(description="llm | deterministic")
    llmEnabled: bool
