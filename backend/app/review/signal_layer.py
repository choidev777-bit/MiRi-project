"""비정형 신호 레이어 (STAGE 7) — heroes_reviews_signals.csv → 월별 rv_* 추세(결정적).

review_features.py와 동일한 '직전 N개월 평균(0~1)' 집계를 백엔드에서 읽기 전용으로 재현한다
(원본은 김설빈 data/ — 0줄 수정). LLM·모델 불필요 → 항상 동작(오프라인 데모 안전).

이 레이어의 rv_* 신호는 합성 재학습으로 모델에 **반영**된다(28피처). 화면(E3/E4)엔 그 근거 추세로 노출.
SSOT 주의: 신호 5종 이름·집계 규칙은 review_features.SIGNALS/WINDOW가 원본. 여기선 config 윈도우.
"""
from __future__ import annotations

import csv
import logging

from app import config
from app.review.schemas import (
    SIGNAL_META,
    LeadingReviewSignal,
    ReviewSignalLayer,
    ReviewSignalPoint,
)

logger = logging.getLogger("miri.review.signal_layer")

# review_features.SIGNALS 정합(이진 신호 컬럼명). rv_ 접두는 피처명.
_SIGNALS = ["quality_decline", "portion_menu_shrink", "low_traffic",
            "competition", "positive_revisit"]
_LEAD_THRESHOLD = 0.15            # 최신월 이 값 초과 신호만 'leading'으로 노출(노이즈 컷)


def _mkey(ym: str) -> int:
    y, m = int(ym[:4]), int(ym[5:7])
    return y * 12 + (m - 1)


def _load_signals() -> list[dict]:
    try:
        with open(config.REVIEW_SIGNALS_CSV, encoding="utf-8-sig", newline="") as f:
            return list(csv.DictReader(f))
    except FileNotFoundError:
        logger.warning("리뷰 신호 CSV 없음: %s", config.REVIEW_SIGNALS_CSV)
        return []


def _window_avg(rows: list[dict], as_of: str, window: int) -> dict[str, float]:
    """직전 window개월 [m-(w-1) .. m] 신호 평균(0~1). 리뷰 0건 → 0.0(review_features 정합)."""
    hi = _mkey(as_of)
    lo = hi - (window - 1)
    win = [r for r in rows if lo <= _mkey(r["as_of_month"]) <= hi]
    if not win:
        return {f"rv_{s}": 0.0 for s in _SIGNALS}
    n = len(win)
    return {f"rv_{s}": round(sum(int(r[s]) for r in win) / n, 4) for s in _SIGNALS}


def build_signal_layer(borrower_id: str, *, anchor_month: str | None = None) -> ReviewSignalLayer:
    """차주 1명의 월별 rv_* 추세 + 최신월 두드러진 신호(위기유형 매핑).

    ★ anchor_month(기본 config.ANCHOR_MONTH=데모 today)까지로 절단한다 — credit_service.
    load_feature_store와 동일한 앵커 컷오프. 이렇게 해야 같은 E3 화면의 점수 판단(2025-10
    현금경색 피크)과 리뷰 신호가 정합한다(앵커를 무시하면 미래 회복월이 떠 판단과 모순).
    override가 필요하면 호출부가 명시 anchor_month를 넘긴다.
    """
    anchor = anchor_month if anchor_month is not None else config.ANCHOR_MONTH
    all_rows = _load_signals()
    rows = [r for r in all_rows if r["borrower_id"] == borrower_id]
    if anchor:
        rows = [r for r in rows if _mkey(r["as_of_month"]) <= _mkey(anchor)]
    if not rows:
        return ReviewSignalLayer(borrowerId=borrower_id, available=False, trend=[], leadingSignals=[])

    window = config.REVIEW_WINDOW_MONTHS
    months = sorted({r["as_of_month"] for r in rows}, key=_mkey)
    counts: dict[str, int] = {}
    for r in rows:
        counts[r["as_of_month"]] = counts.get(r["as_of_month"], 0) + 1

    trend = [
        ReviewSignalPoint(month=m, signals=_window_avg(rows, m, window), reviewCount=counts.get(m, 0))
        for m in months
    ]

    latest_month = months[-1]
    latest = trend[-1].signals
    leading: list[LeadingReviewSignal] = []
    for sig, val in sorted(latest.items(), key=lambda kv: -kv[1]):
        meta = SIGNAL_META.get(sig)
        if not meta or val <= _LEAD_THRESHOLD:
            continue
        leading.append(LeadingReviewSignal(
            signal=sig, label=meta["label"], value=val,
            crisisType=meta["crisis"], kind=meta["kind"],
        ))

    return ReviewSignalLayer(
        borrowerId=borrower_id, asOfMonth=latest_month,
        leadingSignals=leading, trend=trend,
    )
