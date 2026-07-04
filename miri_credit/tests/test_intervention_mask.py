"""
intervention_mask 테스트 — 개입 차주 학습셋 제외(인과 분리, 개선루프 1).

검증:
- 개입 차주 행 전부 제거(개입 이전 월 포함 — 차주 단위 보수적 규칙).
- borrower_id 없는 프레임(합성 스냅샷) = no-op 통과.
- 개입 0건 = no-op. 원본 불변. masked_rows 기록.
- load_intervened_ids: 파일 부재 → 빈 집합.

실행: uv run python -m unittest tests.test_intervention_mask
"""
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from intervention_mask import exclude_intervened, load_intervened_ids


def _frame():
    return pd.DataFrame([
        {"borrower_id": "B-HERO-001", "as_of_month": "2025-09", "x": 1},  # 개입 이전 월
        {"borrower_id": "B-HERO-001", "as_of_month": "2025-12", "x": 2},  # 개입 이후 월
        {"borrower_id": "B-CLEAN-01", "as_of_month": "2025-12", "x": 3},
    ])


class InterventionMaskTest(unittest.TestCase):
    def test_intervened_borrower_fully_removed(self):
        out = exclude_intervened(_frame(), {"B-HERO-001"})
        self.assertEqual(list(out["borrower_id"]), ["B-CLEAN-01"])   # 이전 월도 제거
        self.assertEqual(out.attrs["masked_rows"], 2)

    def test_frame_without_id_col_passes_through(self):
        df = pd.DataFrame({"x": [1, 2, 3]})                          # 합성 스냅샷 형태
        out = exclude_intervened(df, {"B-HERO-001"})
        self.assertEqual(len(out), 3)
        self.assertEqual(out.attrs["masked_rows"], 0)

    def test_empty_ids_noop_and_original_unchanged(self):
        df = _frame()
        out = exclude_intervened(df, set())
        self.assertEqual(len(out), 3)
        self.assertEqual(len(df), 3)                                 # 원본 불변

    def test_load_ids_missing_file(self):
        self.assertEqual(load_intervened_ids(ROOT / "no_such.csv"), set())

    def test_load_ids_real_cases_file(self):
        # 2026-07-04 방침: 사전 개입 기록 없음(개입은 데모 중 상담신청으로만 발생).
        # 실제 SSOT 파일은 헤더만 → 빈 집합 = 마스크 무동작(전체 데이터로 재학습)이 정상.
        ids = load_intervened_ids()
        self.assertEqual(ids, set())


if __name__ == "__main__":
    unittest.main()
