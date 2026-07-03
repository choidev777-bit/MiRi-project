"""포트폴리오 배치 패널 — 전 차주 1패스 평가(목록 서빙용 캐시).

설계(docs/ARCHITECTURE.md): 목록(E2 큐)은 '판단 단계를 전 차주로 확장한 배치 서빙'이다.
요청마다 차주별 SHAP를 재계산하지 않고, **상주 피처스토어를 1패스 평가해 캐시**한다.

왜 scores.csv(이재용 배치 산출물) 대신 라이브 평가인가:
  scores.csv는 앵커 피크 이동(2026-02→2025-10, config 주석) 이전 빌드라 heroes가 stale —
  목록을 scores.csv로 서빙하면 상세(라이브 앵커 2025-10)와 점수가 어긋난다(목록 C vs 상세 D).
  같은 상주 피처스토어를 SSOT로 1패스 평가하면 목록↔상세가 항상 일관된다.

delta(최근 1개월 변화):
  · heroes(시계열): 최신월 − 직전월 score_12m × 100.
  · 포트폴리오(단일 스냅샷): portfolio_dummy의 prev_* 4피처를 되돌린 '직전 스냅샷'을 점수화해 산출.
trend[12]: heroes=실제 월별, 포트폴리오=현재값으로 수렴하는 결정적 합성(난수 없음).
"""
from __future__ import annotations

import logging
from collections import defaultdict

import pandas as pd

from app import miri_credit_bridge as mc

logger = logging.getLogger("miri.portfolio_batch")

# 포트폴리오 단일 스냅샷의 '직전월' 재구성용 — 현재 피처 ← prev_* 4종.
_PREV_SWAP = {
    "monthly_sales_10k": "prev_monthly_sales_10k",
    "avg_account_balance_10k": "prev_avg_account_balance_10k",
    "fixed_cost_arrears_count": "prev_fixed_cost_arrears_count",
    "loan_count": "prev_loan_count",
}


def _ym(month: str) -> int:
    y, m = str(month)[:7].split("-")
    return int(y) * 12 + int(m)


def _synth_trend(end: int, delta: int, seed: str) -> list[int]:
    """단일 스냅샷 차주의 12개월 추이 합성 — 현재값(end)으로 수렴, 결정적 wiggle."""
    h = 2166136261
    for ch in seed:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    start = max(8, min(92, end - delta * 3 - 4))
    out: list[int] = []
    for i in range(12):
        t = i / 11
        base = start + (end - start) * (t ** 1.15)
        wig = ((h >> (i % 16)) & 7) - 3.5
        out.append(int(max(8, min(96, round(base + wig * 0.6)))))
    out[-1] = end
    return out


class PortfolioPanel:
    """borrower_id → 배치 평가 결과(score/triage/crisis_type/forecast/delta/trend)."""

    def __init__(self, by_id: dict[str, dict]) -> None:
        self.by_id = by_id

    def get(self, borrower_id: str) -> dict | None:
        return self.by_id.get(str(borrower_id))

    def ids(self) -> list[str]:
        return list(self.by_id.keys())


def build_panel(svc) -> PortfolioPanel:
    """상주 피처스토어 1패스 평가 → 차주별 패널. (기동/최초요청 1회)"""
    store = svc._store
    if store is None or "borrower_id" not in store.columns:
        return PortfolioPanel({})

    assessed = mc.assess_dataframe(svc, store)        # 전 행 1패스(점수+위기유형)
    groups: dict[str, list[dict]] = defaultdict(list)
    for rec in assessed:
        if rec.get("borrower_id"):
            groups[str(rec["borrower_id"])].append(rec)

    by_id: dict[str, dict] = {}
    single_ids: list[str] = []
    for bid, recs in groups.items():
        recs.sort(key=lambda r: _ym(r["as_of_month"]) if r.get("as_of_month") else 0)
        latest = recs[-1]
        trend = [round(r["score_12m"] * 100) for r in recs][-12:]
        if len(recs) >= 2:
            delta = round((recs[-1]["score_12m"] - recs[-2]["score_12m"]) * 100)
        else:
            delta = 0
            single_ids.append(bid)
        by_id[bid] = {
            "borrower_id": bid,
            "as_of_month": latest.get("as_of_month"),
            "score_3m": latest["score_3m"],
            "score_6m": latest["score_6m"],
            "score_12m": latest["score_12m"],
            "default_score": latest["default_score"],
            "triage": latest["triage"],
            "expected_default_time": latest["expected_default_time"],
            "crisis_type": list(latest.get("crisis_type") or []),
            "trend": trend,
            "delta": delta,
        }

    _fill_single_deltas(svc, store, by_id, single_ids)
    logger.info("포트폴리오 패널 빌드: %d명(단일스냅샷 %d)", len(by_id), len(single_ids))
    return PortfolioPanel(by_id)


def _fill_single_deltas(svc, store, by_id: dict[str, dict], single_ids: list[str]) -> None:
    """단일 스냅샷 차주: prev_* 4피처를 되돌린 직전 스냅샷을 점수화 → delta·trend 보강."""
    if not single_ids:
        return
    sub = store[store["borrower_id"].astype(str).isin(single_ids)].copy()
    if sub.empty or not all(p in sub.columns for p in _PREV_SWAP.values()):
        # prev_* 미보유 → 합성 trend만(현재값 수렴), delta=0 유지.
        for bid in single_ids:
            d = by_id.get(bid)
            if d:
                d["trend"] = _synth_trend(round(d["score_12m"] * 100), d["delta"], bid)
        return
    prev = sub.copy()
    for cur_col, prev_col in _PREV_SWAP.items():
        if cur_col in prev.columns and prev_col in prev.columns:
            prev[cur_col] = prev[prev_col]
    scored_prev = svc.score_dataframe(prev).reset_index(drop=True)
    prev_by_id = {
        str(scored_prev.loc[i, "borrower_id"]): float(scored_prev.loc[i, "score_12m"])
        for i in range(len(scored_prev)) if "borrower_id" in scored_prev.columns
    }
    for bid in single_ids:
        d = by_id.get(bid)
        if not d:
            continue
        cur = d["score_12m"]
        prev_s = prev_by_id.get(bid)
        if prev_s is not None:
            d["delta"] = round((cur - prev_s) * 100)
        d["trend"] = _synth_trend(round(cur * 100), d["delta"], bid)


def assessment_from_panel(rec: dict) -> "mc.RiskAssessment":
    """패널 dict → RiskAssessment(shap_top_n 없음). 목록 카드 변환 입력."""
    return mc.RiskAssessment(
        borrower_id=rec["borrower_id"],
        as_of_month=rec.get("as_of_month"),
        score_3m=rec["score_3m"],
        score_6m=rec["score_6m"],
        score_12m=rec["score_12m"],
        default_score=rec["default_score"],
        triage=rec["triage"],
        expected_default_time=rec["expected_default_time"],
        crisis_type=list(rec.get("crisis_type") or []),
        shap_top_n=[],
    )
