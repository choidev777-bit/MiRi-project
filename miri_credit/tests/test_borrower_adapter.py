"""
borrower_adapter 회귀 테스트.

핵심 검증:
- 어댑트 전(김설빈 표기): area_type/food_subtype 미지 → 점수 실패(DataUnavailable).
- 어댑트 후: 컬럼·범주값이 학습어휘에 들어가 정상 점수(RiskScore).
외부 CSV 의존 없이, 합성데이터 행을 김설빈 표기로 역변환한 fixture로 검증.
"""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import pandas as pd
import model as M
import borrower_adapter as BA
from score_service import ScoreService, RiskScore, DataUnavailable

# 학습어휘 → 김설빈 표기 (역매핑, fixture 생성용)
_AREA_INV = {v: k for k, v in BA.AREA_TYPE_MAP.items()}
_FOOD_INV = {v: k for k, v in BA.FOOD_SUBTYPE_MAP.items()}


class BorrowerAdapterTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        df = M.load_dataset().sample(300, random_state=7).reset_index(drop=True)
        df["borrower_id"] = ["B%04d" % i for i in range(len(df))]
        cls.result = M.train(df, n_folds=2)

        # 합성 행 5개를 김설빈 표기로 역변환 → '김설빈 원본'처럼 만든 fixture
        raw = df.head(5).copy()
        raw = raw.rename(columns={"area_closure_rate_pct": "closure_rate_pct"})
        raw["area_type"] = raw["area_type"].map(lambda v: _AREA_INV.get(v, v))
        raw["food_subtype"] = raw["food_subtype"].map(lambda v: _FOOD_INV.get(v, v))
        cls.raw = raw

    def test_raw_fails_without_adapt(self):
        """어댑트 안 한 김설빈 표기 → 컬럼 누락으로 DataUnavailable(회귀 고정)."""
        svc = ScoreService(self.result, feature_store=self.raw, id_col="borrower_id")
        out = svc.score_borrower("B0000")
        self.assertIsInstance(out, DataUnavailable)
        self.assertIn("area_closure_rate_pct", out.reason)

    def test_adapt_makes_scorable(self):
        """어댑트 후 전원 정상 점수."""
        adapted = BA.adapt_frame(self.raw)
        svc = ScoreService(self.result, feature_store=adapted, id_col="borrower_id")
        for bid in adapted["borrower_id"].unique():
            out = svc.score_borrower(bid)
            self.assertIsInstance(out, RiskScore)
            self.assertTrue(0.0 <= out.score_12m <= 1.0)
            self.assertIn(out.triage, list("ABCD"))

    def test_no_unseen_categories_after_adapt(self):
        """어댑트 후 범주값이 학습어휘 부분집합(→ -1 소실 없음)."""
        adapted = BA.adapt_frame(self.raw)
        for col in ("area_type", "food_subtype"):
            known = set(self.result["encoders"][col].classes_)
            self.assertTrue(set(adapted[col].astype(str)).issubset(known),
                            f"{col} 미지 잔존: {set(adapted[col]) - known}")

    def test_adapt_is_idempotent(self):
        """이미 학습어휘인 값은 재적용해도 불변(중복 적용 안전)."""
        once = BA.adapt_frame(self.raw)
        twice = BA.adapt_frame(once)
        pd.testing.assert_frame_equal(once, twice)

    def test_original_unmodified(self):
        """adapt_frame은 원본 DataFrame을 변형하지 않는다."""
        before = self.raw["area_type"].tolist()
        BA.adapt_frame(self.raw)
        self.assertEqual(self.raw["area_type"].tolist(), before)


if __name__ == "__main__":
    unittest.main()
