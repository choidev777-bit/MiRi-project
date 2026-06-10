"""
merge_intervention_scores — 개입 케이스의 demo_* 임시값을 실모델 점수로 교체 (작업1 완료기준).

data/scores.csv(build_scores 산출, 히어로 월별 score_12m)에서 개입 전후 점수를 룩업해
data/interventions/intervention_cases.csv의 demo_before/after_score_12m을 실값으로 교체한다.
- before_score_12m = 개입 직전달 score_12m (개입 효과 미반영)
- after_score_12m  = 해당 차주 최신달 score_12m (현재/회복 상태)
- delta_score_12m  = after - before  (작업3: SYS-21 Δscore 입력값. 개선/악화 임계 판정은
  기능명세서 SYS-21 단독 소유 — 여기선 실값만 공급, 임계 숫자는 정의하지 않음)
demo_ 접두를 떼어 '데모 임시값 소거' 완료기준(E6-02 before/after 실출력 닫힘)을 충족한다.

실행: uv run python src/merge_intervention_scores.py
한국어 CSV는 utf-8-sig로만 기록(CP949 깨짐 방지).
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd

import model as M

SCORES_PATH = M.ROOT / "data" / "scores.csv"
IV_PATH = M.ROOT.parent / "data" / "interventions" / "intervention_cases.csv"

ID_COL = "borrower_id"
TIME_COL = "as_of_month"
SCORE_COL = "score_12m"
DEMO_COLS = ["demo_before_score_12m", "demo_after_score_12m", "demo_score_note"]


def _before_after_months(months: list[str], intervention_at: str) -> tuple[str, str]:
    """차주 점수 보유월 리스트 + 개입일 → (개입 직전달, 최신달).

    직전달 = 개입월 직전 캘린더 달. 그 달 점수가 없으면 개입월 미만 최대월로 폴백.
    """
    ms = sorted(months)
    iv_month = pd.Period(str(intervention_at)[:7], freq="M")
    before_m = str(iv_month - 1)
    if before_m not in ms:
        prior = [m for m in ms if pd.Period(m, freq="M") < iv_month]
        before_m = prior[-1] if prior else ms[0]
    return before_m, ms[-1]


def merge_scores(scores: pd.DataFrame, iv: pd.DataFrame) -> pd.DataFrame:
    """개입 케이스 df의 demo_* 점수를 scores 실값으로 교체한 새 df 반환(원본 불변).

    scores: build_scores 산출(borrower_id·as_of_month·score_12m 포함).
    iv:     intervention_cases (borrower_id·intervention_at·demo_* 포함).
    """
    by_id = {bid: g for bid, g in scores.groupby(ID_COL)}
    before_vals, after_vals, delta_vals, notes = [], [], [], []
    for _, row in iv.iterrows():
        bid = row[ID_COL]
        g = by_id.get(bid)
        if g is None:
            raise ValueError(f"scores.csv에 차주 {bid} 점수 없음 — build_scores 먼저 실행")
        bm, am = _before_after_months(list(g[TIME_COL]), row["intervention_at"])
        bs = float(g.loc[g[TIME_COL] == bm, SCORE_COL].iloc[0])
        as_ = float(g.loc[g[TIME_COL] == am, SCORE_COL].iloc[0])
        before_vals.append(round(bs, 4))
        after_vals.append(round(as_, 4))
        delta_vals.append(round(as_ - bs, 4))
        notes.append(f"before={bm}(개입직전달) after={am}(최신달) · build_scores 실점수")

    out = iv.drop(columns=[c for c in DEMO_COLS if c in iv.columns]).copy()
    out["before_score_12m"] = before_vals
    out["after_score_12m"] = after_vals
    out["delta_score_12m"] = delta_vals          # SYS-21 Δscore 입력(임계는 SYS-21 소유)
    out["score_merge_status"] = "merged"
    out["score_note"] = notes
    return out


def main() -> None:
    scores = pd.read_csv(SCORES_PATH, encoding="utf-8-sig")
    # iv는 dtype=str로 읽어 원본 표기 보존(approved_by_rm 'true'가 bool 재직렬화로 안 바뀌게).
    iv = pd.read_csv(IV_PATH, encoding="utf-8-sig", dtype=str)
    merged = merge_scores(scores, iv)
    merged.to_csv(IV_PATH, index=False, encoding="utf-8-sig")
    print(f"[병합] {IV_PATH.name}: {len(merged)}개 개입 demo_* → 실점수 교체")
    cols = [ID_COL, "intervention_at", "before_score_12m", "after_score_12m",
            "delta_score_12m", "score_merge_status"]
    print(merged[cols].to_string(index=False))


if __name__ == "__main__":
    main()
