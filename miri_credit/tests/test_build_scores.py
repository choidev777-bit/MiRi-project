"""
build_scores (SYS-12 월별 시계열 스코어링) 테스트 — Phase 1.

검증 초점:
- 출력 계약: scores 레코드 키(SCORE_COLS) + shap_topn items(feature/shap_value/direction/rank).
- 행 정합: scores ↔ shap_topn 동수·동일 키. SHAP rank 1..n, direction ∈ {위험,완화}.
- 결정성: 같은 입력 → 같은 점수(인코더 재사용 회귀).
- dedup: (borrower_id, as_of_month) 중복 유일화(heroes 우선 keep first).
- 시계열 반영: 박진철 12개월 점수가 상수가 아니라 월별로 변한다(개입 곡선의 전제).
  ※ 회복곡선 강검증(피크>최종)은 실 artifacts 통합이라 @skip.

실행: uv run python -m unittest tests.test_build_scores
"""
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model as M
from score_service import ScoreService
from borrower_adapter import adapt_frame
from build_scores import build_scores, dedup_by_key, SCORE_COLS

HEROES = ROOT.parent / "data" / "borrowers" / "heroes_timeseries.csv"


class BuildScoresTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # 작은 표본·2-fold로 빠르게 학습(인메모리 result, artifacts 불필요)
        df = M.load_dataset().sample(600, random_state=42).reset_index(drop=True)
        cls.result = M.train(df, n_folds=2)
        cls.svc = ScoreService(cls.result)
        cls.heroes = adapt_frame(pd.read_csv(HEROES))     # 설빈 라벨 → 학습어휘(필수)
        cls.scores, cls.shap = build_scores(cls.svc, cls.heroes, top_n=10)

    # 1) 출력 계약 — scores 키 == SCORE_COLS
    def test_scores_schema(self):
        self.assertTrue(self.scores)
        for rec in self.scores:
            self.assertEqual(set(rec), set(SCORE_COLS))
            self.assertIn(rec["triage"], {"A", "B", "C", "D"})

    # 2) shap_topn 계약 — items 키 4개, rank 1..n, direction ∈ {위험,완화}
    def test_shap_schema(self):
        for rec in self.shap:
            items = rec["items"]
            self.assertEqual([x["rank"] for x in items], list(range(1, len(items) + 1)))
            for x in items:
                self.assertEqual(set(x), {"feature", "shap_value", "direction", "rank"})
                self.assertIn(x["direction"], {"위험", "완화"})
                self.assertIn(x["feature"], M.FEATURE_COLS)

    # 3) 행 정합 — scores ↔ shap 동수·동일 키
    def test_scores_shap_aligned(self):
        self.assertEqual(len(self.scores), len(self.shap))
        self.assertEqual(len(self.scores), len(self.heroes))
        for s, sh in zip(self.scores, self.shap):
            self.assertEqual(s["borrower_id"], sh["borrower_id"])
            self.assertEqual(s["as_of_month"], sh["as_of_month"])

    # 4) 결정성 — 같은 입력 2회 → 같은 점수(인코더 재사용)
    def test_deterministic(self):
        scores2, _ = build_scores(self.svc, self.heroes, top_n=10)
        for a, b in zip(self.scores, scores2):
            self.assertEqual(a["score_12m"], b["score_12m"])
            self.assertEqual(a["triage"], b["triage"])
            self.assertEqual(a["crisis_type"], b["crisis_type"])

    # 5) dedup — (borrower_id, as_of_month) 중복 유일화, keep first
    def test_dedup_keep_first(self):
        s = [{"borrower_id": "X", "as_of_month": "2025-01", "v": 1},
             {"borrower_id": "X", "as_of_month": "2025-01", "v": 2},   # 중복
             {"borrower_id": "X", "as_of_month": "2025-02", "v": 3}]
        sh = [{"borrower_id": "X", "as_of_month": "2025-01"},
              {"borrower_id": "X", "as_of_month": "2025-01"},
              {"borrower_id": "X", "as_of_month": "2025-02"}]
        us, ush = dedup_by_key(s, sh)
        self.assertEqual(len(us), 2)
        self.assertEqual(us[0]["v"], 1)            # keep first
        self.assertEqual(len(ush), 2)

    # 6) 시계열 반영 — 박진철 12개월 score_12m이 상수가 아님(위기 진행 곡선의 전제)
    def test_hero_timeseries_varies(self):
        hero = [r for r in self.scores if r["borrower_id"] == "B-HERO-001"]
        self.assertEqual(len(hero), 12)            # 12개월 창 2025-07~2026-06(2026-07-04 개입·회복 구간 제거)
        vals = {round(r["score_12m"], 3) for r in hero}
        self.assertGreater(len(vals), 1)           # 월별로 변함


if __name__ == "__main__":
    unittest.main()
