"""
RiskAssessment 결합 테스트 — ② 점수 + 위기유형(결정적 SHAP 룰) 결합점 검증.

riskscore.md 결합 갭("score_service가 crisis_type 미참조") 해소를 검증한다:
- assess_borrower가 contribs_borrower(**전체 기여**) → shap_to_crisis_type 경로로 위기유형을 끼우는가.
- top-N(ShapTopN)이 아니라 전체 기여를 입력하는가(합산 왜곡 방지).
- 점수·triage가 score_borrower와 동일(재유도 드리프트 없음), A→[], DataUnavailable 전파, 결정성.
- 분포(D 우세·A 공백)는 test_crisis_type이 담당 → 여기선 wiring에 집중.

실행: uv run python -m unittest tests.test_assessment
"""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import crisis_type as CT
import model as M
from assessment import RiskAssessment, assess_borrower, assess_dataframe
from score_service import DataUnavailable, ScoreService


class AssessmentTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # wiring 검증이 목적 → 작은 표본·2-fold로 빠르게 학습
        df = M.load_dataset().sample(600, random_state=42).reset_index(drop=True)
        df["borrower_id"] = ["B%04d" % i for i in range(len(df))]
        cls.store = df
        cls.result = M.train(df, n_folds=2)
        cls.svc = ScoreService(cls.result, feature_store=df, id_col="borrower_id")
        cls.ids = list(df["borrower_id"])

    # 1) 결합점 정합 — 어댑터 출력 == 직접 계산(전체 기여 → 룰). 핵심 검증.
    def test_crisis_type_matches_direct_rule(self):
        for bid in self.ids[:80]:
            ra = assess_borrower(self.svc, bid)
            self.assertIsInstance(ra, RiskAssessment)
            contribs = self.svc.contribs_borrower(bid)
            rs = self.svc.score_borrower(bid)
            expected = CT.shap_to_crisis_type(contribs, rs.triage)
            self.assertEqual(ra.crisis_type, expected)

    # 2) contribs_borrower는 전체 기여(top-N 아님) — 합산 왜곡 방지 가드
    def test_contribs_are_full_not_topn(self):
        contribs = self.svc.contribs_borrower(self.ids[0])
        self.assertIsInstance(contribs, dict)
        self.assertEqual(set(contribs), set(M.FEATURE_COLS))

    # 3) 점수·triage가 score_borrower와 동일(재유도 드리프트 없음)
    def test_scores_consistent_with_score_borrower(self):
        bid = self.ids[0]
        ra = assess_borrower(self.svc, bid)
        rs = self.svc.score_borrower(bid)
        for h in ("score_3m", "score_6m", "score_12m", "default_score"):
            self.assertAlmostEqual(getattr(ra, h), getattr(rs, h), places=6)
        self.assertEqual(ra.triage, rs.triage)
        self.assertEqual(ra.expected_default_time, rs.expected_default_time)

    # 4) 구조 불변식 — 위기유형 ⊆ 6종, 최대 2개, shap_top_n 채워짐
    def test_structural_invariants(self):
        valid = set(CT.CRISIS_TYPES)
        for bid in self.ids[:80]:
            ra = assess_borrower(self.svc, bid)
            self.assertTrue(set(ra.crisis_type).issubset(valid))
            self.assertLessEqual(len(ra.crisis_type), 2)
            self.assertEqual(len(ra.shap_top_n), 10)

    # 5) A등급 → 위기유형 미부여([])
    def test_triage_a_empty(self):
        a_ids = [b for b in self.ids
                 if getattr(self.svc.score_borrower(b), "triage", None) == "A"]
        self.assertTrue(a_ids, "A등급 표본 없음(데이터 확인)")
        for bid in a_ids[:30]:
            self.assertEqual([], assess_borrower(self.svc, bid).crisis_type)

    # 6) 파이프라인이 실제 위기유형을 산출(전부 [] 아님)
    def test_pipeline_yields_some_crisis_types(self):
        any_non_empty = any(assess_borrower(self.svc, b).crisis_type
                            for b in self.ids[:200])
        self.assertTrue(any_non_empty, "위기유형이 전혀 산출되지 않음(결합 실패 의심)")

    # 7) 미지 차주 → DataUnavailable 전파(위기유형 계산 안 함)
    def test_unknown_borrower_propagates(self):
        out = assess_borrower(self.svc, "NOPE")
        self.assertIsInstance(out, DataUnavailable)
        self.assertEqual(out.borrower_id, "NOPE")

    # 8) 결측 차주 → DataUnavailable 전파
    def test_missing_feature_propagates(self):
        store2 = self.store.copy()
        store2.loc[store2["borrower_id"] == self.ids[3], "loan_count"] = float("nan")
        svc2 = ScoreService(self.result, feature_store=store2, id_col="borrower_id")
        out = assess_borrower(svc2, self.ids[3])
        self.assertIsInstance(out, DataUnavailable)
        self.assertIn("loan_count", out.reason)

    # 9) 결정성 — 같은 입력 같은 출력
    def test_determinism(self):
        bid = self.ids[5]
        a = assess_borrower(self.svc, bid)
        b = assess_borrower(self.svc, bid)
        self.assertEqual(a.crisis_type, b.crisis_type)
        self.assertEqual(a.default_score, b.default_score)

    # 10) 배치 경로가 단건 경로와 동일한 위기유형 산출
    def test_batch_matches_single(self):
        recs = assess_dataframe(self.svc, self.store)
        by_id = {r["borrower_id"]: r for r in recs}
        for bid in self.ids[:40]:
            single = assess_borrower(self.svc, bid)
            self.assertEqual(by_id[bid]["crisis_type"], single.crisis_type)
            self.assertAlmostEqual(by_id[bid]["default_score"], single.default_score, places=6)


if __name__ == "__main__":
    unittest.main()
