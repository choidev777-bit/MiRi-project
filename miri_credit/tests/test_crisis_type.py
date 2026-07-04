"""
crisis_type (SHAP→위기유형 결정규칙) 테스트.

- 단위테스트: 가짜 SHAP dict 주입 → 규칙 정확성·결정성(외부 의존 0, 빠름).
- 통합테스트: proxy 5000건 학습 → D등급 분포 검증(학습 포함, 수 초).
- 박진철(D)→매출위기/현금경색 합격기준은 김설빈 히어로 더미 도착 시 추가(현재 @skip).

실행: uv run python -m pytest tests/test_crisis_type.py
      uv run python -m unittest tests.test_crisis_type
"""
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import crisis_type
import model

# 히어로 통합테스트용 — 라이브 파이프라인 부품(build_scores와 동일 경계)
import pandas as pd
from score_service import ScoreService
from assessment import assess_dataframe
from borrower_adapter import adapt_frame
from build_scores import DEFAULT_IN

HERO_TS = DEFAULT_IN / "heroes_timeseries.csv"


class LookupIntegrityTest(unittest.TestCase):
    """lookup이 실제 모델 피처·위기유형과 정합하는지(피처 리네임 가드)."""

    def test_mapped_features_exist_in_model(self):
        self.assertTrue(set(crisis_type.FEATURE_TO_CRISIS).issubset(set(model.FEATURE_COLS)))

    def test_mapped_targets_are_valid_crisis_types(self):
        self.assertTrue(set(crisis_type.FEATURE_TO_CRISIS.values()).issubset(set(crisis_type.CRISIS_TYPES)))

    def test_unmapped_features_are_exactly_as_designed(self):
        unmapped = set(model.FEATURE_COLS) - set(crisis_type.FEATURE_TO_CRISIS)
        self.assertEqual(
            {
                "is_franchise", "floor_area_sqm", "employee_count",
                "same_category_density_500m", "diff_category_density_500m",
                "province", "city", "area_type", "food_subtype",
                "rv_positive_revisit",  # 완화 요인이라 의도적 미매핑(crisis_type.py:60 주석)
            },
            unmapped,
        )


class ShapToCrisisTypeUnitTest(unittest.TestCase):

    def test_single_dominant_type(self):
        # 현금경색 0.8(=0.5+0.3) vs 매출위기 0.1 → 0.1 < 0.8*0.85 → 현금경색만
        contribs = {
            "fixed_cost_arrears_count": 0.5,
            "avg_account_balance_10k": 0.3,
            "sales_vs_area_pct": 0.1,
        }
        self.assertEqual(["현금경색"], crisis_type.shap_to_crisis_type(contribs, "D"))

    def test_complex_two_types_when_close(self):
        # 현금경색 0.40 vs 매출위기 0.38 → 0.38 >= 0.40*0.85(0.34) → 둘 다(합산 내림차순)
        contribs = {"fixed_cost_arrears_count": 0.40, "monthly_sales_10k": 0.38}
        self.assertEqual(["현금경색", "매출위기"], crisis_type.shap_to_crisis_type(contribs, "C"))

    def test_margin_boundary_excludes_far_second(self):
        # 2위 0.33 < cutoff 0.34 → 1위만
        contribs = {"fixed_cost_arrears_count": 0.40, "loan_count": 0.33}
        self.assertEqual(["현금경색"], crisis_type.shap_to_crisis_type(contribs, "C"))

    def test_margin_boundary_includes_exact_cutoff(self):
        # 2위 0.34 == cutoff(0.40*0.85) → 포함(>=)
        contribs = {"fixed_cost_arrears_count": 0.40, "loan_count": 0.34}
        self.assertEqual(["현금경색", "부채과다"], crisis_type.shap_to_crisis_type(contribs, "D"))

    def test_triage_a_always_empty(self):
        contribs = {"fixed_cost_arrears_count": 0.9}
        self.assertEqual([], crisis_type.shap_to_crisis_type(contribs, "A"))

    def test_floor_excludes_tiny_buckets(self):
        # 최대 버킷 0.015 < floor 0.02 → []
        contribs = {"fixed_cost_arrears_count": 0.015, "monthly_sales_10k": 0.005}
        self.assertEqual([], crisis_type.shap_to_crisis_type(contribs, "C"))

    def test_unmapped_only_returns_empty(self):
        # B/C/D인데 +기여가 전부 미매핑(city·프랜차이즈)이면 [] (호출부 폴백)
        contribs = {"city": 0.5, "is_franchise": 0.3, "area_type": 0.2}
        self.assertEqual([], crisis_type.shap_to_crisis_type(contribs, "C"))

    def test_negative_contributions_ignored(self):
        # 음(위험↓) 기여는 위기유형 산정 제외 → 양인 부채과다만
        contribs = {"loan_count": 0.3, "fixed_cost_arrears_count": -0.5, "avg_account_balance_10k": -0.4}
        self.assertEqual(["부채과다"], crisis_type.shap_to_crisis_type(contribs, "C"))

    def test_top_k_caps_at_two(self):
        # 세 유형이 모두 근소차여도 최대 2개
        contribs = {
            "fixed_cost_arrears_count": 0.40,   # 현금경색
            "monthly_sales_10k": 0.39,          # 매출위기
            "loan_count": 0.38,                 # 부채과다
        }
        self.assertEqual(2, len(crisis_type.shap_to_crisis_type(contribs, "D")))

    def test_determinism(self):
        contribs = {"fixed_cost_arrears_count": 0.40, "monthly_sales_10k": 0.38, "loan_count": 0.10}
        a = crisis_type.shap_to_crisis_type(contribs, "D")
        b = crisis_type.shap_to_crisis_type(contribs, "D")
        self.assertEqual(a, b)

    def test_bucket_scores_aggregate_same_type(self):
        contribs = {"fixed_cost_arrears_count": 0.5, "avg_account_balance_10k": 0.3, "loan_count": -0.2}
        scores = crisis_type.crisis_bucket_scores(contribs)
        self.assertAlmostEqual(0.8, scores["현금경색"])
        self.assertNotIn("부채과다", scores)  # 음기여 제외


class ProxyDistributionIntegrationTest(unittest.TestCase):
    """proxy 5000건 학습 → 실제 로컬 SHAP로 규칙이 정상 동작하는지(분포)."""

    @classmethod
    def setUpClass(cls):
        df = model.load_dataset()
        result = model.train(df, n_folds=2)   # 분포 검증용 — 폴드 축소로 단축
        cls.scored = model.score(df, result).reset_index(drop=True)
        cls.contribs = model.local_shap_contribs(df, result)
        cls.types = [
            crisis_type.shap_to_crisis_type(cls.contribs[i], cls.scored.loc[i, "triage"])
            for i in range(len(cls.scored))
        ]

    def test_all_returned_types_are_valid(self):
        valid = set(crisis_type.CRISIS_TYPES)
        for ts in self.types:
            self.assertTrue(set(ts).issubset(valid))
            self.assertLessEqual(len(ts), 2)

    def test_triage_a_never_assigned(self):
        for i, ts in enumerate(self.types):
            if self.scored.loc[i, "triage"] == "A":
                self.assertEqual([], ts)

    def test_most_d_grade_have_a_crisis_type(self):
        d_idx = [i for i in range(len(self.scored)) if self.scored.loc[i, "triage"] == "D"]
        self.assertGreater(len(d_idx), 0, "D등급 표본이 없음(데이터 확인 필요)")
        non_empty = sum(1 for i in d_idx if self.types[i])
        self.assertGreaterEqual(non_empty / len(d_idx), 0.7)

    def test_cashcrunch_or_sales_dominant_among_d(self):
        # 설계상 D등급 주 위기유형은 현금경색·매출위기 계열이 다수여야 함
        d_idx = [i for i in range(len(self.scored)) if self.scored.loc[i, "triage"] == "D"]
        from collections import Counter
        c = Counter(t for i in d_idx for t in self.types[i])
        self.assertTrue(c, "D등급 위기유형이 전혀 산출되지 않음")
        top_type = c.most_common(1)[0][0]
        self.assertIn(top_type, {"현금경색", "매출위기"})


@unittest.skipUnless(HERO_TS.exists(), "heroes_timeseries.csv(김설빈 히어로 더미) 없음")
class HeroCaseIntegrationTest(unittest.TestCase):
    """§3-3 합격기준 통합테스트 — 히어로 더미 도착(2026-06)으로 활성화.

    박진철(B-HERO-001)은 데모 간판 D등급 '위기→개입→회복' 차주다. 모델+위기유형 규칙이
    그의 위기월에 실제로 현금경색/매출위기를 산출해야 데모 서사와 정합한다(riskscore §0).
    라이브 파이프라인(adapt_frame→score→crisis_type)에 통과시켜 검증하며, gitignore된
    artifacts에 비의존하도록 테스트 내부에서 모델을 직접 학습(n_folds=2)한다.
    위기유형 규칙·합성 인과·SHAP 집계 회귀 시 박진철이 다른 유형으로 빠지면 이 테스트가 노출한다.
    """

    PASS_TYPES = {"현금경색", "매출위기"}

    @classmethod
    def setUpClass(cls):
        result = model.train(model.load_dataset(), n_folds=2)
        svc = ScoreService(result)
        adf = adapt_frame(pd.read_csv(HERO_TS))
        recs = assess_dataframe(svc, adf)
        cls.park = sorted((r for r in recs if r["borrower_id"] == "B-HERO-001"),
                          key=lambda r: r["as_of_month"])

    def test_parkjincheol_timeseries_present(self):
        self.assertTrue(self.park, "박진철(B-HERO-001) 시계열이 없음")
        self.assertGreaterEqual(len(self.park), 6, "히어로 시계열이 너무 짧음")

    def test_parkjincheol_peak_is_cash_or_sales_crisis(self):
        """피크 위험월(최고 score_12m)이 D등급이며 현금경색/매출위기 — §0 헤드라인 합격기준."""
        peak = max(self.park, key=lambda r: r["score_12m"])
        self.assertEqual(peak["triage"], "D", f"피크월 등급이 D가 아님: {peak}")
        self.assertTrue(self.PASS_TYPES & set(peak["crisis_type"]),
                        f"피크월({peak['as_of_month']}) 위기유형={peak['crisis_type']} "
                        f"— 현금경색/매출위기 아님")

    def test_all_d_months_are_cash_or_sales_crisis(self):
        """위기(D) 전 구간에서 현금경색/매출위기 — 데모 서사 일관성."""
        d_months = [r for r in self.park if r["triage"] == "D"]
        self.assertTrue(d_months, "박진철 D월이 없음(위기 시나리오 미재현)")
        for r in d_months:
            self.assertTrue(self.PASS_TYPES & set(r["crisis_type"]),
                            f"{r['as_of_month']} 위기유형={r['crisis_type']}")

    def test_crisis_peak_at_anchor(self):
        """위기 진행(개입 전): 피크가 최신월(앵커 2026-06)이어야 — 2026-07-04 개입·회복 구간 제거.

        데모 서사 = '지금 막 위기 피크인 차주를 RM이 발견'. 개입·회복은 데모 중
        상담신청으로만 발생하므로 사전 데이터에 회복 꼬리가 있으면 안 된다."""
        peak = max(self.park, key=lambda r: r["score_12m"])
        latest = self.park[-1]
        self.assertEqual(latest["as_of_month"], peak["as_of_month"],
                         "피크가 앵커월이 아님 — 회복 꼬리 잔존(위기 진행 곡선 미재현)")


if __name__ == "__main__":
    unittest.main()
