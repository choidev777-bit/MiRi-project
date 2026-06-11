"""리뷰 하이브리드 레이어 (STAGE 7 · 팀 재검토 안건).

교수 2차 피드백. 비정형 리뷰 신호(rv_* 5종)를 **모델 밖 별도 신호 레이어**로 노출(모델 동결).
정식 채택은 팀 합의 + 데이터 접근(법적)·공정성·AUC 입증 통과가 전제(리뷰하이브리드_README §6·§9).

구성:
  · signal_layer.py: heroes_reviews_signals.csv → 월별 rv_* 추세(결정적, 항상 동작). E3/E4 신호.
  · scorer.py      : 리뷰 1건 운영건강도(1~5)·5 이진신호 — 이재용 review_score/llm_extract 재사용 +
                     키 없으면 결정적 키워드 폴백(degrade).
경계: frozen 모델에 투입하지 않는다(modelIntegrated=false). 보강·교차검증 신호로만 노출.
"""
from __future__ import annotations

from app.review.schemas import (
    ReviewBinarySignals,
    ReviewHealthScore,
    ReviewSignalLayer,
)
from app.review.scorer import extract_signals, score_review
from app.review.signal_layer import build_signal_layer

__all__ = [
    "build_signal_layer",
    "score_review",
    "extract_signals",
    "ReviewSignalLayer",
    "ReviewHealthScore",
    "ReviewBinarySignals",
]
