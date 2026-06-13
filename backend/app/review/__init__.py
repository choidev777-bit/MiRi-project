"""리뷰 하이브리드 레이어 (STAGE 7 · 팀 재검토 안건).

리뷰 rv_* 5신호를 합성 재학습으로 **모델에 반영**(28피처, D1·D2)하고, 신호 레이어는 그 근거 추세를
화면(E3/E4)에 시각화한다. 리뷰는 조작 가능성이 있어 보조 신호로 보수적으로 해석(리뷰하이브리드_README §6·§9).

구성:
  · signal_layer.py: heroes_reviews_signals.csv → 월별 rv_* 추세(결정적, 항상 동작). E3/E4 신호.
  · scorer.py      : 리뷰 1건 → 5 이진 선행신호 — 이재용 review_llm_extract 재사용 +
                     키 없으면 결정적 키워드 폴백(degrade).
정합: rv_*는 모델에 반영됨(modelIntegrated=true). 본 레이어는 그 근거를 시각화하는 보조 신호.
"""
from __future__ import annotations

from app.review.schemas import (
    ReviewBinarySignals,
    ReviewSignalLayer,
)
from app.review.scorer import extract_signals
from app.review.signal_layer import build_signal_layer

__all__ = [
    "build_signal_layer",
    "extract_signals",
    "ReviewSignalLayer",
    "ReviewBinarySignals",
]
