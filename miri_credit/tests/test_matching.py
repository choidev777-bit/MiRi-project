"""
matching (자격필터 + triage 게이트 + §6 정렬) 테스트.

핵심 합격기준(담당업무 §3-3·§5-1):
- **D등급 일반 신규대출 자동권유 차단** — blocked_triage 명시 + 안전규칙(new_debt fail-closed) 둘 다.
- D등급에 채무조정·재기 상품은 노출.
- 자격필터: 지역(전북 alias)·연매출·업력 룰.
- §6 정렬: crisis_type→fund_purpose 일치 상품 우선.

실행: uv run python -m unittest tests.test_matching
"""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import matching as Mt
import products as P
import products_adapter as PA

SB_PRODUCTS = ROOT.parent / "data" / "products.json"


def mkprod(pid, *, ptype="정책융자", dcat="conditional_debt", fp=("운전",),
           region=("전국",), industry="요식업포함", max_sales=None,
           min_age=0, max_age=None, no_overdue=False, credit="무관",
           rec=("A", "B", "C"), blocked=("D",), visible=("A", "B", "C")):
    return P.Product.model_validate({
        "product_id": pid, "name": pid, "source": "테스트",
        "product_type": ptype, "debt_category": dcat,
        "fund_purpose": list(fp), "target_business": ["소상공인(개인)"],
        "eligibility": {
            "industry_allow": industry, "region_allow": list(region),
            "max_annual_sales_10k": max_sales, "min_biz_age_months": min_age,
            "max_biz_age_months": max_age, "requires_no_current_overdue": no_overdue,
            "credit_target": credit,
        },
        "triage_policy": {
            "recommended_triage": list(rec), "blocked_triage": list(blocked),
            "customer_visible_triage": list(visible),
        },
    })


# 박진철 류: 정읍시(전라북도), 월매출 800, 업력 5.1년, 무연체
PARK = {"province": "전라북도", "city": "정읍시", "monthly_sales_10k": 800,
        "biz_age_years": 5.1, "overdue_history_count": 0}


class EligibilityTest(unittest.TestCase):
    def test_region_alias_and_match(self):
        prods = [mkprod("nation", region=["전국"]),
                 mkprod("jb", region=["전북"]),         # alias → 전라북도
                 mkprod("jeonnam", region=["전남"]),
                 mkprod("seoul", region=["서울"])]
        ids = {p.product_id for p in Mt.eligibility_filter(PARK, prods)}
        self.assertEqual({"nation", "jb"}, ids)

    def test_annual_sales_cap(self):
        # 월800×12=9600. cap 5000 → 탈락, cap 12000 → 통과
        prods = [mkprod("low_cap", max_sales=5000), mkprod("high_cap", max_sales=12000)]
        ids = {p.product_id for p in Mt.eligibility_filter(PARK, prods)}
        self.assertEqual({"high_cap"}, ids)

    def test_biz_age_window(self):
        # 업력 5.1년=61.2개월. 창업(max 12개월) 탈락, 일반(min 0) 통과
        prods = [mkprod("startup_only", max_age=12), mkprod("any_age", min_age=0)]
        ids = {p.product_id for p in Mt.eligibility_filter(PARK, prods)}
        self.assertEqual({"any_age"}, ids)

    def test_credit_target_low_credit_only(self):
        prods = [mkprod("low_only", credit="저신용전용")]
        self.assertEqual([], Mt.eligibility_filter(PARK, prods))           # 무연체 → 제외
        delinquent = dict(PARK, overdue_history_count=2)
        self.assertEqual(1, len(Mt.eligibility_filter(delinquent, prods)))  # 연체 → 포함

    def test_industry_exclude(self):
        prods = [mkprod("mfg", industry="제조업전용"), mkprod("food", industry="요식업포함")]
        ids = {p.product_id for p in Mt.eligibility_filter(PARK, prods)}
        self.assertEqual({"food"}, ids)


class TriageGateTest(unittest.TestCase):
    def test_d_blocks_new_debt_via_policy(self):
        prods = [mkprod("loan", dcat="new_debt", blocked=["D"], visible=["A", "B"])]
        self.assertEqual([], Mt.triage_gate("D", prods))

    def test_d_blocks_new_debt_failclosed(self):
        # blocked_triage에 D 누락돼도 new_debt면 안전규칙으로 차단
        prods = [mkprod("loan", dcat="new_debt", blocked=[], visible=["A", "B", "C", "D"])]
        self.assertEqual([], Mt.triage_gate("D", prods))

    def test_d_shows_relief(self):
        relief = mkprod("relief", dcat="relief", ptype="채무조정",
                        rec=["D"], blocked=[], visible=["C", "D"])
        out = Mt.triage_gate("D", [relief])
        self.assertEqual(["relief"], [p.product_id for p in out])

    def test_customer_vs_employee_visibility(self):
        # 고객엔 비노출(visible=A only)이지만 직원은 검토 가능
        p = mkprod("emp_only", blocked=[], visible=["A"])
        self.assertEqual([], Mt.triage_gate("C", [p], audience="customer"))
        self.assertEqual(["emp_only"], [x.product_id for x in Mt.triage_gate("C", [p], audience="employee")])

    def test_employee_still_respects_block_and_failclosed(self):
        loan = mkprod("loan", dcat="new_debt", blocked=[], visible=["D"])
        self.assertEqual([], Mt.triage_gate("D", [loan], audience="employee"))


class RankTest(unittest.TestCase):
    def test_fund_purpose_priority(self):
        prods = [mkprod("daehwan", fp=["대환"]), mkprod("unjeon", fp=["운전"])]
        ranked = Mt.rank_candidates(prods, ["현금경색"])   # 현금경색→운전
        self.assertEqual("unjeon", ranked[0].product_id)

    def test_empty_crisis_stable_by_id(self):
        prods = [mkprod("b", fp=["대환"]), mkprod("a", fp=["운전"])]
        ranked = Mt.rank_candidates(prods, [])
        self.assertEqual(["a", "b"], [p.product_id for p in ranked])


@unittest.skipUnless(SB_PRODUCTS.exists(), "설빈 products.json(../data) 없음")
class SeolbinE2ETest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.products = PA.load_normalized(SB_PRODUCTS)

    def test_park_d_no_new_debt_relief_present(self):
        """박진철(D): 일반 신규대출 0건 + 채무조정/재기 노출(헤드라인 합격기준)."""
        out = Mt.match_for_borrower(PARK, "D", ["현금경색"], self.products, audience="customer")
        self.assertTrue(out, "D 후보가 비어있음")
        self.assertEqual([], [p.product_id for p in out if p.debt_category == "new_debt"])
        self.assertTrue(any(p.debt_category in ("relief", "non_debt") or p.product_type in ("채무조정", "재기지원", "부담완화")
                            for p in out), "D에 구제/재기 상품이 없음")

    def test_park_a_would_see_new_loans_but_not_relief(self):
        """대비: A등급이면 일반 상품 노출, D전용 구제는 비노출(게이트 동작 확인)."""
        out_a = Mt.match_for_borrower(PARK, "A", [], self.products, audience="customer")
        ids_a = {p.product_id for p in out_a}
        self.assertTrue(ids_a)
        # 새출발기금(D전용)은 A 고객에 비노출
        self.assertNotIn("kamco_new_start_fund_2026", ids_a)

    def test_deterministic(self):
        a = Mt.match_for_borrower(PARK, "D", ["현금경색"], self.products)
        b = Mt.match_for_borrower(PARK, "D", ["현금경색"], self.products)
        self.assertEqual([p.product_id for p in a], [p.product_id for p in b])


if __name__ == "__main__":
    unittest.main()
