"""
funding (위기유형 → 자금용도 §6) 테스트.

- 어휘 정합 가드: 6종 전부 매핑 / 값이 products 통제어휘(FundPurpose·ProductType) 부분집합인지.
- 매핑 정확성: §6 표 그대로(현금경색=운전, 매출위기=운전+비금융, 부채과다=대환 …).
- 복합 위기 dedup·순서 보존, 빈 입력/미지유형 처리, 폴백, 결정성.
- products.json 실데이터 정합: 매핑된 fund_purpose가 실제 상품 어휘에 존재하는지.

실행: uv run python -m unittest tests.test_funding
"""
import sys
import unittest
from pathlib import Path
from typing import get_args

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import crisis_type as CT
import funding as F
import products as P


class VocabIntegrityTest(unittest.TestCase):
    """매핑 어휘가 위기유형·상품 통제어휘와 정합(리네임 가드)."""

    def test_all_six_crisis_types_mapped(self):
        self.assertEqual(set(CT.CRISIS_TYPES), set(F.CRISIS_TO_FUND_PURPOSE))
        self.assertEqual(set(CT.CRISIS_TYPES), set(F.CRISIS_TO_PRODUCT_TYPES))

    def test_fund_purpose_values_are_canonical(self):
        valid = set(get_args(P.FundPurpose))
        for vals in F.CRISIS_TO_FUND_PURPOSE.values():
            self.assertTrue(set(vals).issubset(valid), f"{vals} ⊄ {valid}")

    def test_product_type_values_are_canonical(self):
        valid = set(get_args(P.ProductType))
        for vals in F.CRISIS_TO_PRODUCT_TYPES.values():
            self.assertTrue(set(vals).issubset(valid), f"{vals} ⊄ {valid}")

    def test_fallback_is_canonical(self):
        self.assertTrue(set(F.FALLBACK_FUND_PURPOSE).issubset(set(get_args(P.FundPurpose))))


class MappingTest(unittest.TestCase):
    """§6 표 그대로 매핑되는지(199~206행)."""

    def test_each_crisis_type_exact(self):
        self.assertEqual(["운전"], F.fund_purposes_for(["현금경색"]))
        self.assertEqual(["운전", "비금융"], F.fund_purposes_for(["매출위기"]))
        self.assertEqual(["대환"], F.fund_purposes_for(["부채과다"]))
        self.assertEqual(["창업", "시설"], F.fund_purposes_for(["창업초기"]))
        self.assertEqual(["고용"], F.fund_purposes_for(["운영불안"]))
        self.assertEqual(["사업전환", "시설"], F.fund_purposes_for(["입지위기"]))

    def test_composite_dedup_preserves_order(self):
        # 현금경색(운전) + 매출위기(운전,비금융) → 운전 중복 제거, 순서 보존
        self.assertEqual(["운전", "비금융"],
                         F.fund_purposes_for(["현금경색", "매출위기"]))
        # 창업초기(창업,시설) + 입지위기(사업전환,시설) → 시설 중복 제거
        self.assertEqual(["창업", "시설", "사업전환"],
                         F.fund_purposes_for(["창업초기", "입지위기"]))

    def test_empty_returns_empty(self):
        self.assertEqual([], F.fund_purposes_for([]))
        self.assertEqual([], F.product_types_for([]))

    def test_unknown_crisis_type_ignored(self):
        self.assertEqual([], F.fund_purposes_for(["없는유형"]))
        self.assertEqual(["운전"], F.fund_purposes_for(["없는유형", "현금경색"]))

    def test_product_types_mapping(self):
        self.assertEqual(["정책융자", "보증부대출"], F.product_types_for(["현금경색"]))
        self.assertEqual(["채무조정", "부담완화"], F.product_types_for(["부채과다"]))

    def test_determinism(self):
        a = F.fund_purposes_for(["매출위기", "현금경색"])
        b = F.fund_purposes_for(["매출위기", "현금경색"])
        self.assertEqual(a, b)


class FundingPlanTest(unittest.TestCase):

    def test_plan_normal(self):
        plan = F.funding_plan(["부채과다"])
        self.assertEqual(["대환"], plan.fund_purpose)
        self.assertEqual(["채무조정", "부담완화"], plan.preferred_product_types)
        self.assertFalse(plan.is_fallback)
        self.assertEqual(["부채과다"], plan.crisis_type)

    def test_plan_empty_uses_fallback(self):
        plan = F.funding_plan([])
        self.assertTrue(plan.is_fallback)
        self.assertEqual(F.FALLBACK_FUND_PURPOSE, plan.fund_purpose)
        self.assertEqual([], plan.preferred_product_types)

    def test_plan_unknown_only_uses_fallback(self):
        plan = F.funding_plan(["없는유형"])
        self.assertTrue(plan.is_fallback)
        self.assertEqual(F.FALLBACK_FUND_PURPOSE, plan.fund_purpose)


class ProductsIntegrationTest(unittest.TestCase):
    """매핑된 자금용도가 실제 products.json 어휘와 연결되는지(끊긴 매핑 가드)."""

    @classmethod
    def setUpClass(cls):
        cls.products = P.load_products()

    def test_mapped_fund_purposes_have_real_products(self):
        # products.json에 존재하는 fund_purpose 집합
        available = {fp for p in self.products for fp in p.fund_purpose}
        # 매핑이 산출하는 모든 자금용도 중 최소 하나는 실제 상품과 연결되어야(완전 단절 방지)
        mapped = {fp for vals in F.CRISIS_TO_FUND_PURPOSE.values() for fp in vals}
        self.assertTrue(mapped & available,
                        f"매핑 자금용도 {mapped}가 상품 {available}과 전혀 연결 안 됨")

    def test_cashcrunch_maps_to_existing_product(self):
        # 현금경색→운전: 운전 fund_purpose 상품이 실제로 존재
        avail = {fp for p in self.products for fp in p.fund_purpose}
        self.assertTrue(set(F.fund_purposes_for(["현금경색"])) & avail)


if __name__ == "__main__":
    unittest.main()
