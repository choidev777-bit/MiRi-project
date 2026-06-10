"""
products.json 스키마 계약 검증.

- 샘플 products.json이 계약을 통과(김설빈 템플릿 = 자격필터 fixture).
- 통제 어휘 위반·미정의 키·필수 누락은 거부(계약 강제).
"""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import products as P


class ProductsSchemaTest(unittest.TestCase):
    def test_sample_products_load(self):
        items = P.load_products()
        self.assertGreaterEqual(len(items), 3)
        ids = {p.product_id for p in items}
        self.assertIn("kamco_saessulbal_2026", ids)

    def test_d_grade_product_blocks_new_loan_but_relief_visible(self):
        """D등급: 일반 신규대출 차단 / 채무조정은 D에 노출 (§5-1 핵심)."""
        items = {p.product_id: p for p in P.load_products()}
        bank = items["jbbank_operating_2026"]
        relief = items["kamco_saessulbal_2026"]
        self.assertIn("D", bank.triage_policy.blocked_triage)
        self.assertEqual(bank.debt_category, "new_debt")
        self.assertIn("D", relief.triage_policy.recommended_triage)
        self.assertEqual(relief.debt_category, "relief")

    def test_rejects_unknown_debt_category(self):
        bad = self._base()
        bad["debt_category"] = "mystery"
        with self.assertRaises(Exception):
            P.Product.model_validate(bad)

    def test_rejects_unknown_triage(self):
        bad = self._base()
        bad["triage_policy"]["recommended_triage"] = ["E"]
        with self.assertRaises(Exception):
            P.Product.model_validate(bad)

    def test_rejects_extra_field(self):
        bad = self._base()
        bad["unexpected_field"] = 1
        with self.assertRaises(Exception):
            P.Product.model_validate(bad)

    def test_rejects_duplicate_product_id(self):
        """중복 product_id는 적재 시점에 차단(다운스트림 dict 유실 방지)."""
        import json
        import tempfile
        a = self._base()
        b = self._base()  # 동일 product_id "t"
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False,
                                         encoding="utf-8") as fp:
            json.dump([a, b], fp)
            path = fp.name
        with self.assertRaises(ValueError) as ctx:
            P.load_products(path)
        self.assertIn("중복", str(ctx.exception))

    def test_rejects_noncanonical_fund_purpose(self):
        """§3 예시의 '운전자금'은 비canonical → 단형 '운전'만 허용."""
        bad = self._base()
        bad["fund_purpose"] = ["운전자금"]
        with self.assertRaises(Exception):
            P.Product.model_validate(bad)

    @staticmethod
    def _base() -> dict:
        return {
            "product_id": "t",
            "name": "테스트",
            "source": "소진공",
            "product_type": "정책융자",
            "debt_category": "conditional_debt",
            "fund_purpose": ["운전"],
            "target_business": ["소상공인(개인)"],
            "eligibility": {"industry_allow": "요식업포함", "region_allow": ["전국"]},
            "triage_policy": {
                "recommended_triage": ["A"],
                "customer_visible_triage": ["A"],
            },
        }


if __name__ == "__main__":
    unittest.main()
