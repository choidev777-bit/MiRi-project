"""
build_product_effectiveness 테스트 — 개입 실적 (위기유형×상품) 집계(개선루프 2).

검증:
- 개입 당시 위기유형 = 개입 직전달 crisis_type (merge_intervention_scores 규칙 재사용).
- 복합 위기 'a|b' → 주 유형(1순위) 귀속. ''/NaN → '' 행(판정·제외는 소비처 몫).
- 같은 (위기유형×상품) 케이스 합산: n·avg_delta_12m·outcome_counts·case_ids.
- 판정 컬럼(improved 등) 없음 — 임계는 SYS-21/backend 소유.
- scores.csv에 차주 없으면 ValueError(선행 배치 누락 안내).

실행: uv run python -m unittest tests.test_build_product_effectiveness
"""
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from build_product_effectiveness import (
    OUT_COLS,
    build_effectiveness,
    crisis_at_intervention,
)


def _scores():
    rows = []
    # H1: 위기 진행(부채과다 → 현금경색|매출위기 복합) / H2: 현금경색 / H3: triage A(미부여)
    for bid, m, crisis in [
        ("B-H1", "2025-09", "부채과다"), ("B-H1", "2025-10", "현금경색|매출위기"),
        ("B-H1", "2025-11", "현금경색"),
        ("B-H2", "2025-10", "현금경색"), ("B-H2", "2025-11", "현금경색"),
        ("B-H3", "2025-11", ""),
    ]:
        rows.append({"borrower_id": bid, "as_of_month": m, "crisis_type": crisis})
    return pd.DataFrame(rows)


def _iv():
    def case(cid, bid, at, pid, outcome, delta):
        return {"intervention_id": cid, "borrower_id": bid, "intervention_at": at,
                "recommended_product_id": pid, "outcome_status": outcome,
                "delta_score_12m": delta}
    return pd.DataFrame([
        # H1 개입 2025-11 → 직전달 2025-10 = '현금경색|매출위기' → 주 유형 '현금경색'
        case("INT-001", "B-H1", "2025-11-15", "loan119", "partial_recovery", "-0.752"),
        # H2 개입 2025-11 → 직전달 2025-10 = '현금경색' → 같은 (현금경색, loan119)에 합산
        case("INT-002", "B-H2", "2025-11-20", "loan119", "improving", "-0.30"),
        # H3 개입 2025-12 → 직전달 2025-11 = ''(미부여) → crisis_type '' 행
        case("INT-003", "B-H3", "2025-12-05", "growth01", "stable", "-0.01"),
    ])


class ProductEffectivenessTest(unittest.TestCase):
    def setUp(self):
        self.out = build_effectiveness(_scores(), _iv())

    def test_schema_and_no_judgement_cols(self):
        self.assertEqual(list(self.out.columns), OUT_COLS)
        for banned in ["improved_n", "improved", "result"]:   # 판정은 SYS-21/backend 소유
            self.assertNotIn(banned, self.out.columns)

    def test_crisis_is_before_month_primary_type(self):
        # 개입월 2025-11의 직전달 2025-10 값 '현금경색|매출위기'에서 1순위만
        self.assertEqual(crisis_at_intervention(_scores(), "B-H1", "2025-11-15"), "현금경색")

    def test_same_bucket_aggregated(self):
        row = self.out[(self.out["crisis_type"] == "현금경색")
                       & (self.out["product_id"] == "loan119")].iloc[0]
        self.assertEqual(row["n"], 2)
        self.assertAlmostEqual(row["avg_delta_12m"], round((-0.752 - 0.30) / 2, 4))
        self.assertEqual(row["outcome_counts"], "improving:1|partial_recovery:1")
        self.assertEqual(row["case_ids"], "INT-001|INT-002")

    def test_unassigned_crisis_kept_as_empty(self):
        row = self.out[self.out["product_id"] == "growth01"].iloc[0]
        self.assertEqual(row["crisis_type"], "")
        self.assertEqual(row["n"], 1)

    def test_missing_borrower_raises(self):
        iv = _iv()
        iv.loc[0, "borrower_id"] = "B-NOPE"
        with self.assertRaises(ValueError):
            build_effectiveness(_scores(), iv)


if __name__ == "__main__":
    unittest.main()
