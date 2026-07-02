"""
model_gate 테스트 — 검증 게이트 4과목 판정 + promote 교체/백업(개선루프 1).

검증:
- 동일 모델 후보(기준 복사본) → 4과목 전부 통과(drop=0·ratio=1·shift=0·psi=0).
- 라벨 셔플로 학습한 열화 후보 → AUC 과목 탈락 → passed=False.
- promote: model_latest 교체 + 기존 *_prev 백업. manifest 없는 후보 거부.
- 평가셋 단일 클래스 → 명시적 ValueError(조용한 오판정 금지).

실행: uv run python -m unittest tests.test_model_gate
"""
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model as M
import persist
from model_gate import evaluate_gate, promote
from synthetic_data import generate


class ModelGateTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._tmp = tempfile.TemporaryDirectory()
        tmp = Path(cls._tmp.name)
        df = generate(600)
        cls.train_df = df.iloc[:400].reset_index(drop=True)
        cls.eval_df = df.iloc[400:].reset_index(drop=True)

        # 기준 모델 + 동일 후보(복사) + 열화 후보(12m 라벨 셔플 → 노이즈 학습)
        cls.base_dir = tmp / "base"
        persist.save_artifacts(M.train(cls.train_df, n_folds=2), cls.base_dir)
        cls.good_dir = tmp / "good"
        shutil.copytree(cls.base_dir, cls.good_dir)

        bad_df = cls.train_df.copy()
        rng = np.random.RandomState(0)
        for t in M.HORIZONS.values():
            bad_df[t] = rng.permutation(bad_df[t].to_numpy())
        cls.bad_dir = tmp / "bad"
        persist.save_artifacts(M.train(bad_df, n_folds=2), cls.bad_dir)

    @classmethod
    def tearDownClass(cls):
        cls._tmp.cleanup()

    def test_identical_candidate_passes(self):
        r = evaluate_gate(self.good_dir, self.base_dir, self.eval_df)
        self.assertTrue(r.passed)
        self.assertEqual(len(r.checks), 4)
        by = {c.name: c for c in r.checks}
        self.assertAlmostEqual(by["auc_12m"].value, 0.0)        # 동일 모델 → 하락 0
        self.assertAlmostEqual(by["score_psi"].value, 0.0)

    def test_degraded_candidate_fails_auc(self):
        r = evaluate_gate(self.bad_dir, self.base_dir, self.eval_df)
        self.assertFalse(r.passed)
        by = {c.name: c for c in r.checks}
        self.assertFalse(by["auc_12m"].ok)                      # 변별력 붕괴 검출

    def test_single_class_eval_raises(self):
        df = self.eval_df.copy()
        df["default_12m"] = 0
        with self.assertRaises(ValueError):
            evaluate_gate(self.good_dir, self.base_dir, df)

    def test_promote_swaps_and_backs_up(self):
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            latest, cand = t / "model_latest", t / "cand"
            shutil.copytree(self.base_dir, latest)
            shutil.copytree(self.good_dir, cand)
            out = promote(cand, latest)
            self.assertEqual(out, latest)
            self.assertTrue((latest / persist.MANIFEST_FILE).exists())
            self.assertTrue((t / "model_latest_prev").exists())  # 롤백 백업
            self.assertFalse(cand.exists())

    def test_promote_rejects_incomplete_candidate(self):
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            (t / "empty").mkdir()
            with self.assertRaises(ValueError):
                promote(t / "empty", t / "model_latest")


if __name__ == "__main__":
    unittest.main()
