"""
ScoreService / 영속화 회귀 테스트.

핵심 검증:
- 단일 차주 추론 == 배치 추론(같은 행) → 인코더 재사용 보장(추론 시 fit 드리프트 없음).
- 저장→로드 후 예측 동일 → save_model()+joblib 라운드트립.
- 미지 차주 → DataUnavailable.
- 미지 카테고리(-1 정책)에서도 추론이 깨지지 않음.
"""
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model as M
import persist
from score_service import ScoreService, RiskScore, ShapTopN, DataUnavailable


class ScoreServiceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # 작은 표본·2-fold로 빠르게 학습(성능이 아니라 일관성·영속화 검증이 목적)
        df = M.load_dataset().sample(400, random_state=42).reset_index(drop=True)
        df["borrower_id"] = ["B%04d" % i for i in range(len(df))]
        cls.store = df
        cls.result = M.train(df, n_folds=2)
        cls.svc = ScoreService(cls.result, feature_store=df, id_col="borrower_id")
        cls.sample_id = "B0001"

    def test_single_equals_batch(self):
        """단일 차주 점수 == 배치에서 같은 행 점수 (인코더 재사용 회귀)."""
        batch = self.svc.score_dataframe(self.store)
        brow = batch[batch["borrower_id"] == self.sample_id].iloc[0]
        single = self.svc.score_borrower(self.sample_id)

        self.assertIsInstance(single, RiskScore)
        for h in ("score_3m", "score_6m", "score_12m"):
            self.assertAlmostEqual(getattr(single, h), float(brow[h]), places=6)
        self.assertEqual(single.triage, brow["triage"])
        self.assertEqual(single.expected_default_time, brow["expected_default_time"])

    def test_persistence_roundtrip(self):
        """저장→로드 후 예측이 메모리 모델과 동일."""
        with tempfile.TemporaryDirectory() as tmp:
            persist.save_artifacts(self.result, tmp)
            loaded = ScoreService.load_model(tmp, feature_store=self.store,
                                             id_col="borrower_id")
            a = self.svc.score_borrower(self.sample_id)
            b = loaded.score_borrower(self.sample_id)
            self.assertIsInstance(b, RiskScore)
            for h in ("score_3m", "score_6m", "score_12m"):
                self.assertAlmostEqual(getattr(a, h), getattr(b, h), places=6)

    def test_unknown_borrower(self):
        out = self.svc.score_borrower("NOPE")
        self.assertIsInstance(out, DataUnavailable)
        self.assertEqual(out.borrower_id, "NOPE")

    def test_unknown_category_does_not_break(self):
        """학습 때 못 본 카테고리(city)도 -1 정책으로 추론이 깨지지 않음."""
        store2 = self.store.copy()
        store2.loc[store2["borrower_id"] == self.sample_id, "city"] = "없는시군"
        svc2 = ScoreService(self.result, feature_store=store2, id_col="borrower_id")
        out = svc2.score_borrower(self.sample_id)
        self.assertIsInstance(out, RiskScore)
        self.assertTrue(0.0 <= out.score_12m <= 1.0)

    def test_explain_borrower(self):
        out = self.svc.explain_borrower(self.sample_id, top_n=5)
        self.assertIsInstance(out, ShapTopN)
        self.assertEqual(out.horizon, M.PRIMARY_HORIZON)
        self.assertEqual(len(out.items), 5)
        self.assertEqual([it.rank for it in out.items], [1, 2, 3, 4, 5])
        self.assertTrue(all(it.direction in ("위험", "완화") for it in out.items))

    def test_missing_feature_column_returns_unavailable(self):
        """필수 피처 컬럼 누락 → KeyError 아닌 DataUnavailable."""
        store2 = self.store.drop(columns=["monthly_sales_10k"])
        svc2 = ScoreService(self.result, feature_store=store2, id_col="borrower_id")
        out = svc2.score_borrower(self.sample_id)
        self.assertIsInstance(out, DataUnavailable)
        self.assertIn("monthly_sales_10k", out.reason)

    def test_nan_feature_returns_unavailable(self):
        """피처 결측 → DataUnavailable."""
        store2 = self.store.copy()
        store2.loc[store2["borrower_id"] == self.sample_id, "loan_count"] = float("nan")
        svc2 = ScoreService(self.result, feature_store=store2, id_col="borrower_id")
        out = svc2.score_borrower(self.sample_id)
        self.assertIsInstance(out, DataUnavailable)
        self.assertIn("loan_count", out.reason)

    def test_nonnumeric_feature_returns_unavailable(self):
        """수치 피처에 비수치 값 → 타입 불일치 DataUnavailable."""
        store2 = self.store.copy()
        store2["monthly_sales_10k"] = store2["monthly_sales_10k"].astype(object)
        store2.loc[store2["borrower_id"] == self.sample_id, "monthly_sales_10k"] = "없음"
        svc2 = ScoreService(self.result, feature_store=store2, id_col="borrower_id")
        out = svc2.score_borrower(self.sample_id)
        self.assertIsInstance(out, DataUnavailable)
        self.assertIn("타입", out.reason)

    def test_invalid_horizon_raises(self):
        """잘못된 horizon은 호출자 버그 → ValueError로 즉시 실패."""
        with self.assertRaises(ValueError):
            self.svc.explain_borrower(self.sample_id, horizon="9m")

    def test_as_of_month_unpadded_picks_latest(self):
        """#4: 0패딩 안 된 시계열에서도 최신 달을 정확히 선택(문자열 정렬이면 2월 오선택)."""
        import pandas as pd
        row = self.store[self.store["borrower_id"] == self.sample_id].iloc[0]
        two = pd.DataFrame([row, row]).reset_index(drop=True)
        two["as_of_month"] = ["2026-12", "2026-2"]   # 12월이 최신
        svc = ScoreService(self.result, feature_store=two, id_col="borrower_id")
        picked = svc._lookup(self.sample_id)
        self.assertEqual(str(picked.iloc[0]["as_of_month"]), "2026-12")

    def test_unseen_category_warns(self):
        """#5: 미지 city는 -1 처리하되 경고 로그를 남긴다(조용한 왜곡 방지)."""
        store2 = self.store.copy()
        store2.loc[store2["borrower_id"] == self.sample_id, "city"] = "없는시군"
        with self.assertLogs("miri.score_service", level="WARNING") as cm:
            ScoreService(self.result, feature_store=store2, id_col="borrower_id")
        self.assertTrue(any("city" in m for m in cm.output))

    def test_loaded_metrics_from_manifest(self):
        """#7: 로드본은 result['metrics'](=manifest)에서 성능지표 제공, horizons엔 auc 없음."""
        with tempfile.TemporaryDirectory() as tmp:
            persist.save_artifacts(self.result, tmp)
            loaded = persist.load_artifacts(tmp)
        self.assertIn("metrics", loaded)
        self.assertIn("auc", loaded["metrics"][M.PRIMARY_HORIZON])
        # 로드본 horizons[h]에는 models만 — auc 접근 시 KeyError 함정 회귀 고정
        self.assertNotIn("auc", loaded["horizons"][M.PRIMARY_HORIZON])


if __name__ == "__main__":
    unittest.main()
