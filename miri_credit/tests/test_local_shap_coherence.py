"""
코히어런스 회귀 (2번) — local_shap_contribs 가 fold-0 단독이 아니라 **5-fold 평균** SHAP인지 고정.

배경: 점수·triage는 score()에서 5-fold 모델 평균. SHAP도 평균이어야 위기유형이 점수와
같은 앙상블 베이스로 정합한다(fold-0 단독은 경계차주서 13.5% 갈렸음, measure_coherence).
누가 local_shap_contribs 를 models[0] 단독으로 되돌리면 이 테스트가 깨져 노출한다.

실행: uv run python -m unittest tests.test_local_shap_coherence
"""
import sys
import unittest
from pathlib import Path

import numpy as np
import shap

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model as M


class LocalShapCoherenceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        df = M.load_dataset().sample(400, random_state=0).reset_index(drop=True)
        cls.result = M.train(df, n_folds=3)     # 다중 fold라야 평균≠fold0
        cls.sample = df.head(6).reset_index(drop=True)

    @staticmethod
    def _sv(model, X):
        sv = shap.TreeExplainer(model).shap_values(X)
        if isinstance(sv, list):
            return sv[1] if len(sv) > 1 else sv[0]
        return sv

    def test_local_shap_is_ensemble_mean(self):
        df2, _ = M.preprocess(self.sample.copy(), self.result["encoders"])
        X = df2[M.FEATURE_COLS]
        models = self.result["horizons"][M.PRIMARY_HORIZON]["models"]
        self.assertGreater(len(models), 1)

        mean_manual = np.mean([self._sv(m, X) for m in models], axis=0)
        fold0 = self._sv(models[0], X)

        got = M.local_shap_contribs(self.sample, self.result)
        got_arr = np.array([[g[f] for f in M.FEATURE_COLS] for g in got])

        # 1) local_shap_contribs == 5-fold(여기선 3-fold) 평균
        np.testing.assert_allclose(got_arr, mean_manual, atol=1e-6)
        # 2) fold-0 단독과는 달라야(평균 보강이 실제로 적용됐는지)
        self.assertFalse(np.allclose(got_arr, fold0, atol=1e-6),
                         "local_shap_contribs 가 fold-0 단독으로 회귀됨")


if __name__ == "__main__":
    unittest.main()
