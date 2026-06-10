"""
build_intervention_tracking — 개입 사이클 분기 추적 데이터 산출 (작업3, SYS-21 소비용).

data/scores.csv(월별 score_12m)와 data/interventions/intervention_cases.csv(개입 시점)를
borrower_id로 결합해, 개입 이후 각 추적월의 점수·Δ를 분기 라벨과 함께 산출한다.
SYS-21(개선 추적 루프)·E6-03(미개선 에스컬레이션)이 소비.

- baseline = 개입 직전달 score_12m (개입 효과 미반영 기준선)
- 추적행 = 개입월 다음달 ~ 차주 최신월 (months_since_intervention ≥ 1)
- quarter = ceil(months_since / 3)  (개입 후 1~3개월=Q1, 4~6=Q2 …)
- delta_from_baseline = score_12m - baseline  (음수=개선, 양수=악화)

⚠️ 임계 판정(개선/미개선/악화/종료)은 **기능명세서 SYS-21 단독 소유** — 본 모듈은 Δ 실값과
   quarter 라벨만 공급하고 판정 라벨·임계 숫자는 정의하지 않는다(월권·중복정의 금지).
⚠️ 데모 데이터는 시계열이 최신월에서 끝나 실제로는 Q1까지만 채워진다(미래 분기는 데이터 도착 시).

실행: uv run python src/build_intervention_tracking.py
한국어 CSV는 utf-8-sig로만 기록.
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd

import model as M

SCORES_PATH = M.ROOT / "data" / "scores.csv"
IV_PATH = M.ROOT.parent / "data" / "interventions" / "intervention_cases.csv"
OUT_PATH = M.ROOT / "data" / "intervention_tracking.csv"

ID_COL = "borrower_id"
TIME_COL = "as_of_month"
SCORE_COL = "score_12m"

OUT_COLS = ["intervention_id", ID_COL, "intervention_at",
            "baseline_month", "baseline_score_12m",
            TIME_COL, "months_since_intervention", "quarter",
            SCORE_COL, "delta_from_baseline"]


def _months_between(start: pd.Period, end: pd.Period) -> int:
    """start→end 개월 수(부호 있음)."""
    return (end.year - start.year) * 12 + (end.month - start.month)


def build_tracking(scores: pd.DataFrame, iv: pd.DataFrame) -> pd.DataFrame:
    """scores(월별) + iv(개입) → 개입 후 분기 추적 df. 원본 불변.

    baseline 없는 차주(개입 직전달 점수 부재)는 baseline/delta를 비워두고 추적행은 유지한다.
    """
    by_id = {bid: g.sort_values(TIME_COL) for bid, g in scores.groupby(ID_COL)}
    rows: list[dict] = []
    for _, r in iv.iterrows():
        bid = r[ID_COL]
        g = by_id.get(bid)
        if g is None:
            raise ValueError(f"scores.csv에 차주 {bid} 점수 없음 — build_scores 먼저 실행")
        iv_month = pd.Period(str(r["intervention_at"])[:7], freq="M")
        before_m = str(iv_month - 1)
        base_hit = g.loc[g[TIME_COL] == before_m, SCORE_COL]
        baseline = float(base_hit.iloc[0]) if len(base_hit) else None
        for _, sr in g.iterrows():
            ms = _months_between(iv_month, pd.Period(sr[TIME_COL], freq="M"))
            if ms < 1:                      # 개입 후(추적)만, 개입월·이전 제외
                continue
            score = float(sr[SCORE_COL])
            rows.append({
                "intervention_id": r["intervention_id"],
                ID_COL: bid,
                "intervention_at": r["intervention_at"],
                "baseline_month": before_m,
                "baseline_score_12m": round(baseline, 4) if baseline is not None else None,
                TIME_COL: sr[TIME_COL],
                "months_since_intervention": ms,
                "quarter": (ms - 1) // 3 + 1,
                SCORE_COL: round(score, 4),
                "delta_from_baseline": (round(score - baseline, 4)
                                        if baseline is not None else None),
            })
    return pd.DataFrame(rows, columns=OUT_COLS)


def main() -> None:
    scores = pd.read_csv(SCORES_PATH, encoding="utf-8-sig")
    iv = pd.read_csv(IV_PATH, encoding="utf-8-sig", dtype=str)
    tracking = build_tracking(scores, iv)
    tracking.to_csv(OUT_PATH, index=False, encoding="utf-8-sig")
    print(f"[추적] {OUT_PATH.name}: {len(tracking)}행 "
          f"(개입 {iv[ID_COL].nunique()}명 × 추적월)")
    show = [ID_COL, "intervention_at", TIME_COL, "months_since_intervention",
            "quarter", SCORE_COL, "delta_from_baseline"]
    print(tracking[show].to_string(index=False))
    qmax = int(tracking["quarter"].max()) if len(tracking) else 0
    print(f"[범위] 채워진 분기: Q1~Q{qmax} (데모 데이터 한계 — 이후 분기는 실데이터 도착 시)")


if __name__ == "__main__":
    main()
