"""
merge_intervention_scores 테스트 — 개입 demo_* → 실점수 교체(작업1 완료기준).

검증:
- demo_ 접두 컬럼 소거 + before/after/delta_score_12m·score_note 부착.
- before=개입 직전달, after=최신달, delta=after-before (scores.csv 룩업 정확).
- score_merge_status=merged. 원본 불변.
- 직전달 점수 결측 시 개입월 미만 최대월로 폴백.

실행: uv run python -m unittest tests.test_merge_intervention_scores
"""
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from merge_intervention_scores import merge_scores, _before_after_months


def _scores():
    rows = []
    for m, s in [("2026-01", 0.80), ("2026-02", 0.82), ("2026-03", 0.78),
                 ("2026-04", 0.60), ("2026-05", 0.50), ("2026-06", 0.45)]:
        rows.append({"borrower_id": "B-HERO-001", "as_of_month": m, "score_12m": s})
    return pd.DataFrame(rows)


def _iv():
    return pd.DataFrame([{
        "intervention_id": "INT-001", "borrower_id": "B-HERO-001",
        "intervention_at": "2026-03-15", "approved_by_rm": "true",
        "score_merge_status": "pending_jaeyong_score",
        "demo_before_score_12m": "0.72", "demo_after_score_12m": "0.54",
        "demo_score_note": "데모 임시값",
    }])


class MergeInterventionTest(unittest.TestCase):
    def setUp(self):
        self.scores, self.iv = _scores(), _iv()
        self.out = merge_scores(self.scores, self.iv)

    def test_demo_cols_removed(self):
        for c in ["demo_before_score_12m", "demo_after_score_12m", "demo_score_note"]:
            self.assertNotIn(c, self.out.columns)
        for c in ["before_score_12m", "after_score_12m", "delta_score_12m", "score_note"]:
            self.assertIn(c, self.out.columns)

    def test_before_is_prev_month_after_is_latest(self):
        # 개입 2026-03 → before=2026-02(0.82), after=최신 2026-06(0.45)
        self.assertAlmostEqual(self.out.loc[0, "before_score_12m"], 0.82)
        self.assertAlmostEqual(self.out.loc[0, "after_score_12m"], 0.45)
        self.assertAlmostEqual(self.out.loc[0, "delta_score_12m"], round(0.45 - 0.82, 4))

    def test_status_merged_and_other_cols_preserved(self):
        self.assertEqual(self.out.loc[0, "score_merge_status"], "merged")
        self.assertEqual(self.out.loc[0, "approved_by_rm"], "true")   # 원본 표기 보존

    def test_original_unchanged(self):
        self.assertIn("demo_before_score_12m", self.iv.columns)       # 입력 df 불변

    def test_month_picker_fallback(self):
        # 직전달(2026-02)이 없으면 개입월 미만 최대월(2026-01)로 폴백
        months = ["2026-01", "2026-04", "2026-06"]
        before, after = _before_after_months(months, "2026-03-15")
        self.assertEqual(before, "2026-01")
        self.assertEqual(after, "2026-06")


if __name__ == "__main__":
    unittest.main()
