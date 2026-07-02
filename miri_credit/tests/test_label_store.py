"""
label_store 테스트 — 스냅샷 적재·이벤트 기록·라벨 성숙(개선루프 1).

검증:
- append: 스키마 강제(누락 컬럼 ValueError), (borrower_id, as_of_month) 키 불변(keep first).
- mature: t+12M ≤ today 성숙분만 방출. 라벨 = 이벤트월 ∈ (t, t+h] (경계 포함/제외 정확).
- 이벤트 없는 차주 = 전 라벨 0. 수치 피처 숫자 복원.
- store_status 카운트.

실행: uv run python -m unittest tests.test_label_store
"""
import sys
import tempfile
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model as M
from label_store import append_snapshots, ingest_outcomes, mature, store_status


def _snapshot_rows(pairs):
    """(borrower_id, as_of_month) 리스트 → FEATURE_COLS 채운 스냅샷 df."""
    rows = []
    for bid, m in pairs:
        r = {"borrower_id": bid, "as_of_month": m}
        for c in M.FEATURE_COLS:
            r[c] = "전북" if c == "province" else (
                "전주시" if c == "city" else (
                    "골목상권" if c == "area_type" else (
                        "한식음식점" if c == "food_subtype" else 1.0)))
        rows.append(r)
    return pd.DataFrame(rows)


class LabelStoreTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.store = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def test_append_schema_enforced(self):
        with self.assertRaises(ValueError):
            append_snapshots(pd.DataFrame({"borrower_id": ["A"]}), self.store)

    def test_append_dedup_keeps_first(self):
        n1 = append_snapshots(_snapshot_rows([("A", "2025-01")]), self.store)
        n2 = append_snapshots(_snapshot_rows([("A", "2025-01"), ("B", "2025-01")]), self.store)
        self.assertEqual((n1, n2), (1, 1))                       # A 재적재는 무시

    def test_mature_only_ripe_rows(self):
        # A: 2025-01(성숙, +12M=2026-01 ≤ 2026-06) / B: 2025-08(미성숙)
        append_snapshots(_snapshot_rows([("A", "2025-01"), ("B", "2025-08")]), self.store)
        out = mature(self.store, today="2026-06")
        self.assertEqual(list(out["borrower_id"]), ["A"])

    def test_labels_horizon_boundaries(self):
        # 스냅샷 t=2025-01, 이벤트 2025-04(=t+3 경계 → 3m 포함) / 2026-01(=t+12 경계 → 12m만)
        append_snapshots(_snapshot_rows([("A", "2025-01"), ("B", "2025-01"),
                                         ("C", "2025-01")]), self.store)
        ingest_outcomes(pd.DataFrame([
            {"borrower_id": "A", "event_month": "2025-04"},
            {"borrower_id": "B", "event_month": "2026-01"},
        ]), self.store)
        out = mature(self.store, today="2026-06").set_index("borrower_id")
        self.assertEqual(list(out.loc["A", ["default_3m", "default_6m", "default_12m"]]),
                         [1, 1, 1])                              # (t, t+3] 포함 → 상위도 1
        self.assertEqual(list(out.loc["B", ["default_3m", "default_6m", "default_12m"]]),
                         [0, 0, 1])                              # t+12 경계 포함
        self.assertEqual(list(out.loc["C", ["default_3m", "default_6m", "default_12m"]]),
                         [0, 0, 0])                              # 이벤트 없음

    def test_event_at_snapshot_month_excluded(self):
        # 이벤트월 == t 는 (t, t+h]에 미포함(피처 윈도우와 시간축 분리 — 누수 방지)
        append_snapshots(_snapshot_rows([("A", "2025-01")]), self.store)
        ingest_outcomes(pd.DataFrame([{"borrower_id": "A", "event_month": "2025-01"}]),
                        self.store)
        out = mature(self.store, today="2026-06")
        self.assertEqual(int(out.loc[0, "default_12m"]), 0)

    def test_numeric_restored_and_status(self):
        append_snapshots(_snapshot_rows([("A", "2025-01")]), self.store)
        out = mature(self.store, today="2026-06")
        self.assertEqual(float(out.loc[0, "biz_age_years"]), 1.0)   # 문자열→숫자 복원
        st = store_status(self.store, today="2026-06")
        self.assertEqual((st["snapshots"], st["matured_rows"]), (1, 1))


if __name__ == "__main__":
    unittest.main()
