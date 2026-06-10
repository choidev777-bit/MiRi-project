"""
synthetic_data (합성데이터 생성기) 인과구조·결정성 회귀 테스트.

배경: synthetic_data.py(592줄)는 부실 인과관계를 _default_probability()의 가중치로
심어둔다. 모델·SHAP·위기유형·데모가 전부 이 인과를 토대로 동작하므로, 부호가 뒤집히거나
가중치가 0이 되는 'silent breakage'(데이터는 정상 생성·라벨도 정상이라 기존 2테스트는 통과)를
잡아낼 불변식 회귀가 필요하다.

설계(2계층):
  (A) 정밀 단위테스트 — _default_probability()를 직접 호출. 다른 조건 전부 고정 + 한 변수만
      변경 → 표본 노이즈 0으로 인과 '방향'을 정확히 검증(약한 신호 loan_count>=5도 깔끔히 잡힘).
  (B) 분포 통합테스트 — generate() 산출에 대한 집계 불변식. 잠재변수→피처 배선, 라벨 단조성,
      default_month 정합, 결정성처럼 함수 단위론 못 잡는 것만.

표본수 메모: (A)는 표본추출이 없어 N과 무관(노이즈 0). (B)는 N=2000 — 강신호(프랜차이즈·연체)
격차(~0.14)가 분포 노이즈를 압도하는 크기. setUpClass에서 rng 재시드 후 1회 생성해 공유하므로
실행마다 동일(결정적) + 빠름. (모듈레벨 rng라 재시드 없으면 호출마다 다름 — 아래 명시 테스트로 문서화.)

실행: uv run python -m unittest tests.test_synthetic_data
      uv run python -m pytest tests/test_synthetic_data.py
"""
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import synthetic_data as S


# ── 중립(neutral) 베이스라인 — 모든 계단/임계 항이 발동 안 하는 값(score≈0) ──
#   여기서 한 변수만 바꿔 그 변수의 인과 방향을 격리 검증한다.
#   biz_age=5(>2 & <7), monthly_sales=1500(>1000 & <2500), growth=0(-10~10),
#   loan_balance=18000 → DSR≈1.0(<1.5), loan_count=2(<5), 나머지 0, closure=3.5(기준점).
BASELINE = dict(
    biz_age=5.0, monthly_sales=1500.0, sales_growth=0.0,
    loan_balance=18000.0, loan_count=2, overdue_hist=0,
    fixed_cost_arrears=0, is_franchise=0,
    same_density=0, diff_density=0,
    popularity=0.0, sales_quality=0.0,
    bal_health=0.0, transfer_health=0.0, ops_health=0.0,
    closure_rate=3.5, population_trend=0.0,
)


def p(**overrides) -> float:
    """베이스라인에서 overrides만 바꿔 _default_probability 호출(표본 노이즈 0)."""
    return S._default_probability(**{**BASELINE, **overrides})


class CausalDirectionUnitTest(unittest.TestCase):
    """(A) _default_probability 직접 호출 — 한 변수만 바꿔 인과 '방향' 격리 검증."""

    def setUp(self):
        self.base = p()  # ≈0.18 (score 0 기준)

    # ── 보호 요인(부실확률 ↓) ──
    def test_franchise_protects(self):
        # 단일 최강 보호변수(가중 0.85). 가맹이면 반드시 낮아져야 함.
        self.assertLess(p(is_franchise=1), self.base)

    def test_account_balance_health_protects(self):
        self.assertLess(p(bal_health=2.0), self.base)

    def test_cashflow_health_protects(self):
        self.assertLess(p(transfer_health=2.0), self.base)

    def test_sales_quality_protects(self):
        self.assertLess(p(sales_quality=2.0), self.base)

    def test_popularity_protects(self):
        self.assertLess(p(popularity=2.0), self.base)

    def test_ops_health_protects(self):
        self.assertLess(p(ops_health=2.0), self.base)

    def test_veteran_business_safer(self):
        self.assertLess(p(biz_age=10.0), self.base)   # 7년 초과 -0.2

    # ── 위험 요인(부실확률 ↑) ──
    def test_overdue_raises(self):
        self.assertGreater(p(overdue_hist=2), self.base)   # 건당 +0.5

    def test_fixed_cost_arrears_raises(self):
        self.assertGreater(p(fixed_cost_arrears=2), self.base)  # 건당 +0.4

    def test_new_business_riskier(self):
        self.assertGreater(p(biz_age=0.5), self.base)   # 1년 미만 +0.6

    def test_sales_drop_riskier(self):
        self.assertGreater(p(sales_growth=-20.0), self.base)  # -10% 이하 +0.4

    def test_high_dsr_riskier(self):
        # loan_balance만 ↑ → DSR>3 (+0.6). DSR은 loan_balance/매출에만 의존(격리됨).
        self.assertGreater(p(loan_balance=60000.0), self.base)

    def test_low_sales_riskier_dsr_held_constant(self):
        # 매출 효과만 격리: DSR을 양쪽 동일(=1.0)로 두고 매출수준 항만 비교.
        low = p(monthly_sales=400.0, loan_balance=400.0 * 12)    # <500 → +0.5
        high = p(monthly_sales=3000.0, loan_balance=3000.0 * 12)  # >2500 → -0.3
        self.assertGreater(low, high)

    # ── 다중채무: 계단형(>=5에서만 점프) — 약한 신호라 분포론 flaky, 함수론 정확 ──
    def test_multidebt_no_effect_below_threshold(self):
        # 2,3,4건은 동일(임계 미만 무영향). 동일성으로 '계단형' 보장.
        self.assertEqual(p(loan_count=2), p(loan_count=4))

    def test_multidebt_step_jump_at_five(self):
        self.assertGreater(p(loan_count=5), p(loan_count=4))   # 5건+ → +0.6 점프

    # ── 출력 경계 ──
    def test_probability_clipped_to_bounds(self):
        all_safe = p(is_franchise=1, bal_health=3, transfer_health=3,
                     sales_quality=3, popularity=3, ops_health=3,
                     biz_age=12, monthly_sales=3000, loan_balance=0)
        all_risky = p(overdue_hist=10, fixed_cost_arrears=8, loan_count=8,
                      biz_age=0.3, monthly_sales=100, loan_balance=100000,
                      sales_growth=-50)
        for prob in (all_safe, all_risky):
            self.assertGreaterEqual(prob, 0.02)
            self.assertLessEqual(prob, 0.98)
        self.assertLess(all_safe, all_risky)   # 방향 sanity


class GenerationDistributionTest(unittest.TestCase):
    """(B) generate() 산출 — 잠재변수 배선·라벨 단조성·집계 인과·결정성."""

    N = 2000

    @classmethod
    def setUpClass(cls):
        # 모듈레벨 rng 재시드 → 실행마다 동일 데이터(결정적). 1회 생성 공유(빠름).
        S.rng = np.random.default_rng(20260609)
        cls.df = S.generate(cls.N)

    # ── 라벨 무결성(생성기만 만드는 것) ──
    def test_nested_labels_monotonic(self):
        """누적 라벨: default_3m <= default_6m <= default_12m (전 행)."""
        df = self.df
        self.assertTrue((df["default_3m"] <= df["default_6m"]).all())
        self.assertTrue((df["default_6m"] <= df["default_12m"]).all())

    def test_default_month_matches_12m_label(self):
        """부실월>0  ⟺  default_12m==1 (라벨-시점 정합)."""
        df = self.df
        self.assertTrue(((df["default_month"] > 0) == (df["default_12m"] == 1)).all())

    def test_default_month_window_consistency(self):
        """부실월이 1~3 안이면 default_3m==1 이어야 함."""
        in3 = self.df[(self.df["default_month"] >= 1) & (self.df["default_month"] <= 3)]
        self.assertTrue((in3["default_3m"] == 1).all())

    # ── 집계 인과(잠재변수→피처→부실 배선이 살아있는지) ──
    def test_franchise_lowers_default_rate_in_sample(self):
        df = self.df
        fr = df[df["is_franchise"] == 1]["default_12m"].mean()
        ind = df[df["is_franchise"] == 0]["default_12m"].mean()
        self.assertLess(fr, ind)

    def test_overdue_raises_default_rate_in_sample(self):
        df = self.df
        self.assertGreater(
            df[df["overdue_history_count"] > 0]["default_12m"].mean(),
            df[df["overdue_history_count"] == 0]["default_12m"].mean(),
        )

    def test_fixed_cost_arrears_raises_default_rate_in_sample(self):
        df = self.df
        self.assertGreater(
            df[df["fixed_cost_arrears_count"] > 0]["default_12m"].mean(),
            df[df["fixed_cost_arrears_count"] == 0]["default_12m"].mean(),
        )

    def test_sales_vs_area_pct_present_and_finite(self):
        """상권대비 상대매출(핵심 차별피처)이 생성되고 유한값인지."""
        col = self.df["sales_vs_area_pct"]
        self.assertEqual(len(col), self.N)
        self.assertTrue(np.isfinite(col.to_numpy()).all())


class GenerationDeterminismTest(unittest.TestCase):
    """결정성 계약 — 재시드하면 동일, 재시드 없이 연속 호출하면 다름(문서화)."""

    def test_reproducible_with_fixed_seed(self):
        S.rng = np.random.default_rng(123)
        a = S.generate(300)
        S.rng = np.random.default_rng(123)
        b = S.generate(300)
        self.assertTrue(a.equals(b))

    def test_consecutive_calls_differ_without_reseed(self):
        # 의도된 동작 명시: 모듈레벨 rng라 같은 프로세스 연속 호출은 상태가 advance.
        # 재현성은 'generate 1회→CSV 고정' 또는 재시드로 확보(model.load_dataset 구조).
        S.rng = np.random.default_rng(7)
        a = S.generate(300)
        b = S.generate(300)
        self.assertFalse(a.equals(b))


if __name__ == "__main__":
    unittest.main()
