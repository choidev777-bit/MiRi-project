"""
build_product_effectiveness — 개입 실적을 (위기유형×상품) 단위로 집계 (개선루프 2 · 처방 성적표).

data/interventions/intervention_cases.csv(개입-상품-결과)와 data/scores.csv(차주×월 crisis_type)를
결합해, "이 위기유형에 이 상품을 썼을 때 결과가 어땠나"를 결정적으로 집계한다.
백엔드(action 추천)가 근거 카드(evidence)·정렬 참고로 소비 — 상세: docs/핸드오프_개선루프_백엔드.md.

설계(기존 고정규칙 준수):
- 개입 당시 위기유형 = **개입 직전달**의 scores.csv crisis_type (개입 효과 미반영 시점 기준).
  직전달 룩업은 merge_intervention_scores._before_after_months **재사용**(규칙 중복정의 금지).
- 복합 위기(crisis_type "a|b")는 **주 유형(1순위)에만 귀속** — 결정적·중복계상 방지.
- ⚠️ 개선/미개선 **판정은 하지 않는다**(임계는 SYS-21, outcome_status 그룹핑은 backend
  verification 소유). 본 모듈은 사실만 공급: n · 평균 Δ · outcome_status별 건수 · 케이스 ID.
- 최소 표본(n≥5) 게이트·노출 여부도 소비처(backend) 책임 — 여기선 전 행 출력.
- LLM·확률 없음(같은 입력→같은 출력). 한국어 CSV는 utf-8-sig.

실행: uv run python src/build_product_effectiveness.py
  (선행: build_scores → merge_intervention_scores. scores.csv에 개입 차주 점수가 있어야 함)
→ data/product_effectiveness.csv (행 = 위기유형×상품)
"""
from __future__ import annotations

import pandas as pd

import model as M
from merge_intervention_scores import IV_PATH, SCORES_PATH, _before_after_months

OUT_PATH = M.ROOT / "data" / "product_effectiveness.csv"

ID_COL = "borrower_id"
TIME_COL = "as_of_month"
PRODUCT_COL = "recommended_product_id"

# 출력 계약 — backend evidence 카드 입력 (핸드오프 문서 §2와 정합)
OUT_COLS = ["crisis_type", "product_id", "n", "avg_delta_12m",
            "outcome_counts", "case_ids"]


def _primary_crisis(crisis_cell) -> str:
    """scores.csv crisis_type 셀('a|b'·''·NaN) → 주 위기유형 1개. 없으면 ''(미부여)."""
    if crisis_cell is None or (isinstance(crisis_cell, float) and pd.isna(crisis_cell)):
        return ""
    return str(crisis_cell).split("|")[0].strip()


def crisis_at_intervention(scores: pd.DataFrame, borrower_id: str,
                           intervention_at: str) -> str:
    """개입 직전달(merge_intervention_scores와 동일 규칙)의 주 위기유형."""
    g = scores[scores[ID_COL] == borrower_id]
    if g.empty:
        raise ValueError(f"scores.csv에 차주 {borrower_id} 점수 없음 — build_scores 먼저 실행")
    before_m, _ = _before_after_months(list(g[TIME_COL]), intervention_at)
    return _primary_crisis(g.loc[g[TIME_COL] == before_m, "crisis_type"].iloc[0])


def build_effectiveness(scores: pd.DataFrame, iv: pd.DataFrame) -> pd.DataFrame:
    """개입 케이스 → (crisis_type, product_id) 집계 DataFrame(OUT_COLS 스키마).

    scores: build_scores 산출(borrower_id·as_of_month·crisis_type 포함).
    iv:     intervention_cases (borrower_id·intervention_at·recommended_product_id·
            outcome_status·delta_score_12m 포함, merge 완료본).
    """
    rows = []
    for _, r in iv.iterrows():
        crisis = crisis_at_intervention(scores, r[ID_COL], r["intervention_at"])
        if not crisis:
            print(f"[경고] {r['intervention_id']}: 개입 직전달 위기유형 미부여(triage A/매핑공백) "
                  f"→ crisis_type='' 행으로 집계(소비처에서 제외 가능)")
        rows.append({
            "crisis_type": crisis,
            "product_id": str(r[PRODUCT_COL]),
            "delta": pd.to_numeric(r.get("delta_score_12m"), errors="coerce"),
            "outcome": str(r.get("outcome_status", "")),
            "case_id": str(r["intervention_id"]),
        })
    flat = pd.DataFrame(rows)

    out = []
    for (crisis, pid), g in flat.groupby(["crisis_type", "product_id"], sort=True):
        oc = g["outcome"].value_counts().sort_index()
        out.append({
            "crisis_type": crisis,
            "product_id": pid,
            "n": len(g),
            "avg_delta_12m": round(float(g["delta"].mean()), 4),
            "outcome_counts": "|".join(f"{k}:{v}" for k, v in oc.items()),
            "case_ids": "|".join(sorted(g["case_id"])),
        })
    return pd.DataFrame(out, columns=OUT_COLS)


def main() -> None:
    scores = pd.read_csv(SCORES_PATH, encoding="utf-8-sig")
    iv = pd.read_csv(IV_PATH, encoding="utf-8-sig", dtype=str)
    eff = build_effectiveness(scores, iv)
    eff.to_csv(OUT_PATH, index=False, encoding="utf-8-sig")
    print(f"[저장] {OUT_PATH.relative_to(M.ROOT)} ({len(eff)}행 = 위기유형×상품)")
    print(eff.to_string(index=False))
    small = eff[eff["n"] < 5]
    if not small.empty:
        print(f"[참고] n<5 {len(small)}행 — 소비처(backend) 최소표본 게이트 대상. "
              f"데모 숫자가 필요하면 개입 이력 시딩(김설빈 협의).")


if __name__ == "__main__":
    main()
