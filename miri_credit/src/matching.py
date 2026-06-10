"""
matching — 금융지원 결정적 매칭 엔진 (Phase 2-c · 룰, LLM 아님)

`데이터설계_정책자금대출추천_미리.md` §5(자격필터)·§5-1(triage 게이트)·§6(자금용도 정렬) 구현.
crisis_type/funding 출력 + 차주 19피처 + products(eligibility/triage_policy)를 결합해
**고객/직원에게 노출할 후보 상품을 결정적으로** 산출한다. (LLM Top2~3 압축은 ⑥ 최연준)

파이프라인(§5 순서 고정):
    eligibility_filter(차주 ⋈ eligibility)  →  triage_gate(triage 노출/차단)  →  rank(§6 fund_purpose 정렬)
                                                     └ D등급 일반 신규대출 자동권유 차단(핵심)

설계 원칙:
- 전부 결정적 코드. LLM·확률 없음(같은 입력→같은 후보).
- 데이터가 없으면 과도 배제하지 않는다(미상=통과) — 단 안전규칙(D 신규대출 차단)은 fail-closed.
- 한도/금리/자격 값은 products(설빈)에서만 읽고 지어내지 않는다.
"""
from __future__ import annotations

import math

import funding as F
from products import Product

# 차주 province 표기('전라북도') ↔ 상품 region_allow 표기('전북') 정합
_PROV_ALIAS = {
    "전북": "전라북도", "전라북도": "전라북도",
    "전남": "전라남도", "전라남도": "전라남도",
}


def _bf(borrower, key, default=None):
    """dict/pandas Series 공용 차주 필드 접근."""
    try:
        v = borrower.get(key, default) if hasattr(borrower, "get") else borrower[key]
    except (KeyError, IndexError, TypeError):
        return default
    return v


def _num(v):
    """숫자 변환(실패·NaN → None)."""
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) else f


def _industry_ok(industry_allow: str) -> bool:
    # 히어로/포트폴리오는 전부 요식업 → '전체'/'요식' 포함 표기면 통과, '제조업전용' 등은 배제.
    s = industry_allow or ""
    return ("전체" in s) or ("요식" in s)


def _region_ok(region_allow: list[str], province, city) -> bool:
    if not region_allow or "전국" in region_allow:
        return True
    prov = _PROV_ALIAS.get(province, province)
    for r in region_allow:
        if r == city or _PROV_ALIAS.get(r, r) == prov:
            return True
    return False


def eligibility_filter(borrower, products: list[Product]) -> list[Product]:
    """차주 프로필 ⋈ product.eligibility (§5). 모든 룰 충족 = 후보.

    적용 룰(데이터 있는 것만, 미상은 통과):
      industry_allow · region_allow · max_annual_sales_10k(월매출×12) ·
      min/max_biz_age_months(업력×12) · requires_no_current_overdue · credit_target(저신용전용).
    미적용(데이터/계약 미비, TODO): target_business(사업자구분 피처 없음).
    """
    sales = _num(_bf(borrower, "monthly_sales_10k"))
    age = _num(_bf(borrower, "biz_age_years"))
    age_m = age * 12 if age is not None else None
    overdue = _num(_bf(borrower, "overdue_history_count")) or 0.0
    province = _bf(borrower, "province")
    city = _bf(borrower, "city")
    low_credit = overdue > 0  # 저신용 프록시(현재연체 피처 부재 → 연체이력으로 대용, TODO 실데이터)

    out: list[Product] = []
    for p in products:
        e = p.eligibility
        if not _industry_ok(e.industry_allow):
            continue
        if not _region_ok(e.region_allow, province, city):
            continue
        if e.max_annual_sales_10k is not None and sales is not None:
            if sales * 12 > e.max_annual_sales_10k:
                continue
        if age_m is not None:
            if age_m < e.min_biz_age_months:
                continue
            if e.max_biz_age_months is not None and age_m > e.max_biz_age_months:
                continue
        if e.requires_no_current_overdue and overdue > 0:
            continue
        if e.credit_target == "저신용전용" and not low_credit:
            continue
        out.append(p)
    return out


def triage_gate(triage: str, products: list[Product], *, audience: str = "customer") -> list[Product]:
    """triage 정책 게이트 (§5-1). 자격 충족 후보 중 노출/차단 결정.

    규칙:
      1) triage ∈ blocked_triage → 차단.
      2) **안전규칙(fail-closed): D등급 + debt_category=='new_debt' → 차단**
         (설빈이 blocked_triage를 빠뜨려도 D 일반 신규대출 자동권유 금지 — 담당업무 §3-3).
      3) audience='customer': triage ∈ customer_visible_triage 여야 노출.
         audience='employee': 차단 안 된 것 전부(직원은 검토 위해 더 봄).
    """
    t = str(triage).strip().upper()
    out: list[Product] = []
    for p in products:
        tp = p.triage_policy
        if t in tp.blocked_triage:
            continue
        if t == "D" and p.debt_category == "new_debt":
            continue
        if audience == "customer" and t not in tp.customer_visible_triage:
            continue
        out.append(p)
    return out


def rank_candidates(products: list[Product], crisis_types: list[str]) -> list[Product]:
    """§6 자금용도 우선순위 정렬. crisis_type→fund_purpose 일치 상품을 상위로.

    1순위: fund_purpose가 타깃 자금용도(funding.fund_purposes_for)에 일치(타깃 순서대로).
    2순위: product_type이 우선 상품유형(funding.product_types_for)에 일치.
    3순위: product_id(안정 정렬, 결정성).
    crisis_type가 []면 타깃 공백 → product_id 안정 정렬(호출부 폴백 대상).
    """
    target_fp = F.fund_purposes_for(crisis_types)
    target_pt = F.product_types_for(crisis_types)

    def keyfn(p: Product):
        fp_rank = min((target_fp.index(fp) for fp in p.fund_purpose if fp in target_fp),
                      default=len(target_fp))
        pt_rank = target_pt.index(p.product_type) if p.product_type in target_pt else len(target_pt)
        return (fp_rank, pt_rank, p.product_id)

    return sorted(products, key=keyfn)


def match_for_borrower(borrower, triage: str, crisis_types: list[str],
                       products: list[Product], *, audience: str = "customer") -> list[Product]:
    """차주 1명 → 노출 후보 상품(정렬). eligibility → triage_gate → §6 rank 순서 고정."""
    eligible = eligibility_filter(borrower, products)
    gated = triage_gate(triage, eligible, audience=audience)
    return rank_candidates(gated, crisis_types)
