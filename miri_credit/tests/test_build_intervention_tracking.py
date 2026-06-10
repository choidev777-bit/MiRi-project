"""
build_intervention_tracking 테스트 — 개입 분기 추적(작업3, SYS-21 소비용).

검증:
- 추적행은 개입 후만(months_since ≥ 1), 개입월·이전 제외.
- baseline = 개입 직전달 score_12m, delta = score - baseline.
- quarter = ceil(months_since/3) (Q1=1~3, Q2=4~6 …).
- baseline 결측 차주는 baseline/delta None, 추적행은 유지.
- 임계 판정 라벨(개선/미개선 등)은 산출하지 않는다(SYS-21 소유).

실행: uv run python -m unittest tests.test_build_intervention_tracking
"""
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from build_intervention_tracking import build_tracking, OUT_COLS


def _scores(months_scores):
    return pd.DataFrame([
        {"borrower_id": "B-HERO-001", "as_of_month": m, "score_12m": s}
        for m, s in months_scores
    ])


def _iv(intervention_at="2026-03-15"):
    return pd.DataFrame([{
        "intervention_id": "INT-001", "borrower_id": "B-HERO-001",
        "intervention_at": intervention_at,
    }])


class TrackingTest(unittest.TestCase):
    def setUp(self):
        # 개입 2026-03 → baseline=2026-02(0.82). 추적=03이후. 06까지 + Q2 확인 위해 09 추가.
        self.scores = _scores([
            ("2026-01", 0.80), ("2026-02", 0.82), ("2026-03", 0.78),
            ("2026-04", 0.60), ("2026-06", 0.45), ("2026-09", 0.40),
        ])
        self.out = build_tracking(self.scores, _iv())

    def test_columns_and_post_intervention_only(self):
        self.assertEqual(list(self.out.columns), OUT_COLS)
        # 추적행은 개입월(2026-03)·이전 제외 → 2026-04,06,09 (3행)
        self.assertEqual(list(self.out["as_of_month"]), ["2026-04", "2026-06", "2026-09"])
        self.assertTrue((self.out["months_since_intervention"] >= 1).all())

    def test_baseline_and_delta(self):
        r0 = self.out.iloc[0]                       # 2026-04
        self.assertEqual(r0["baseline_month"], "2026-02")
        self.assertAlmostEqual(r0["baseline_score_12m"], 0.82)
        self.assertAlmostEqual(r0["delta_from_baseline"], round(0.60 - 0.82, 4))

    def test_quarter_boundary(self):
        # months_since: 2026-04=1(Q1), 2026-06=3(Q1), 2026-09=6(Q2)
        q = dict(zip(self.out["as_of_month"], self.out["quarter"]))
        self.assertEqual(q["2026-04"], 1)
        self.assertEqual(q["2026-06"], 1)
        self.assertEqual(q["2026-09"], 2)

    def test_no_verdict_label_columns(self):
        # 개선/미개선/악화/종료 판정 라벨은 산출하지 않음(SYS-21 소유)
        for forbidden in ["verdict", "status", "improved", "판정"]:
            self.assertNotIn(forbidden, self.out.columns)

    def test_missing_baseline_keeps_rows(self):
        # baseline달(2026-02) 없으면 baseline/delta None, 추적행은 유지
        scores = _scores([("2026-03", 0.78), ("2026-04", 0.60), ("2026-06", 0.45)])
        out = build_tracking(scores, _iv())
        self.assertEqual(len(out), 2)               # 04, 06
        self.assertTrue(out["baseline_score_12m"].isna().all())
        self.assertTrue(out["delta_from_baseline"].isna().all())


if __name__ == "__main__":
    unittest.main()
