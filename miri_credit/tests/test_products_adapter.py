"""
products_adapter (설빈 products.json → canonical 정규화) 테스트.

- fund_purpose 어휘 정규화(설빈 서술형 → canonical), dedup, 미지값 통과.
- TODO sentinel·잘못된 credit_target·§5 밖 eligibility 필드 흡수 + report 수집.
- 설빈 21개 통합: 정규화 후 전부 로드 & fund_purpose canonical.
- 스키마는 여전히 strict(정규화 안 거친 '운전자금' 직접 입력은 거부) — test_products가 담당.

실행: uv run python -m unittest tests.test_products_adapter
"""
import sys
import unittest
from pathlib import Path
from typing import get_args

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import products as P
import products_adapter as PA

SB_PRODUCTS = ROOT.parent / "data" / "products.json"   # 설빈 21개(2026-06-07/data)


class FundPurposeNormTest(unittest.TestCase):
    def test_long_form_to_canonical(self):
        self.assertEqual(["운전"], PA.normalize_fund_purpose(["운전자금"]))

    def test_relief_cluster_to_canonical(self):
        # 상환부담완화·채무조정 → 대환 (dedup)
        self.assertEqual(["대환"], PA.normalize_fund_purpose(["상환부담완화", "채무조정"]))

    def test_dedup_preserves_order(self):
        self.assertEqual(["사업전환"], PA.normalize_fund_purpose(["재기", "폐업", "사업전환"]))

    def test_unknown_passes_through(self):
        # 미지 값은 그대로 통과 → 이후 검증에서 비canonical로 드러남(은닉 금지)
        self.assertEqual(["없는용도"], PA.normalize_fund_purpose(["없는용도"]))

    def test_all_canonical_targets_valid(self):
        valid = set(get_args(P.FundPurpose))
        self.assertTrue(set(PA.FUND_PURPOSE_ALIAS.values()).issubset(valid))


class RawCoercionTest(unittest.TestCase):
    def _raw(self, **over):
        d = {
            "product_id": "t", "name": "t", "source": "소진공",
            "product_type": "정책융자", "debt_category": "conditional_debt",
            "fund_purpose": ["운전자금"], "target_business": ["소상공인(개인)"],
            "eligibility": {"industry_allow": "요식업포함", "region_allow": ["전국"]},
            "triage_policy": {"recommended_triage": ["A"], "customer_visible_triage": ["A"]},
        }
        d.update(over)
        return d

    def test_todo_numeric_dropped(self):
        rep = []
        out = PA.normalize_product_raw(self._raw(limit_max_10k="TODO: 확인 필요"), rep)
        self.assertNotIn("limit_max_10k", out)             # 키 제거 → 기본값 None
        self.assertTrue(any("limit_max_10k" in m for _, m in rep))
        P.Product.model_validate(out)                      # 검증 통과

    def test_todo_eligibility_dropped(self):
        raw = self._raw()
        raw["eligibility"]["max_annual_sales_10k"] = "TODO: 확인 필요"
        out = PA.normalize_product_raw(raw)
        self.assertNotIn("max_annual_sales_10k", out["eligibility"])
        self.assertIsNone(P.Product.model_validate(out).eligibility.max_annual_sales_10k)

    def test_bad_credit_target_to_muanan(self):
        raw = self._raw()
        raw["eligibility"]["credit_target"] = "위기대응"
        rep = []
        out = PA.normalize_product_raw(raw, rep)
        self.assertEqual("무관", out["eligibility"]["credit_target"])
        self.assertTrue(any("credit_target" in m for _, m in rep))

    def test_extra_eligibility_field_dropped(self):
        raw = self._raw()
        raw["eligibility"]["min_credit_score"] = 595
        rep = []
        out = PA.normalize_product_raw(raw, rep)
        self.assertNotIn("min_credit_score", out["eligibility"])
        self.assertTrue(any("min_credit_score" in m for _, m in rep))
        P.Product.model_validate(out)                      # 검증 통과

    def test_interest_none_dropped(self):
        out = PA.normalize_product_raw(self._raw(interest_rate_pct=None))
        self.assertEqual("", P.Product.model_validate(out).interest_rate_pct)


@unittest.skipUnless(SB_PRODUCTS.exists(), "설빈 products.json(../data) 없음")
class SeolbinIntegrationTest(unittest.TestCase):
    def test_all_load_and_canonical(self):
        rep = []
        ps = PA.load_normalized(SB_PRODUCTS, rep)
        self.assertGreaterEqual(len(ps), 20)               # 목표 20+
        valid = set(get_args(P.FundPurpose))
        for p in ps:
            self.assertTrue(set(p.fund_purpose).issubset(valid), f"{p.product_id}:{p.fund_purpose}")
            self.assertTrue(p.fund_purpose, f"{p.product_id} fund_purpose 비어있음")
        self.assertTrue(rep)                               # 흡수 이슈 수집됨(설빈 피드백)

    def test_new_debt_products_block_d(self):
        ps = PA.load_normalized(SB_PRODUCTS)
        for p in ps:
            if p.debt_category == "new_debt":
                self.assertIn("D", p.triage_policy.blocked_triage, f"{p.product_id} D미차단")


if __name__ == "__main__":
    unittest.main()
