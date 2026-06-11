"""상품 어휘 → 화면 금융지원 카탈로그 매핑.

직원앱 `FinanceRec.key`는 프론트 8키 카탈로그(`mock/careData.PRODUCT`)와 조인해 한도/금리/기간을
보여준다(`Prep.tsx`: `PRODUCT[rec.key]`, 없으면 우아하게 degrade). `FinanceRec.type`은 4종
FinanceType(loan/gov/extend/restart)으로 점 색·라벨을 그린다.

모델 product_type(8종) → 화면 카탈로그 key(8종) → 그 key의 FinanceType을 단일표에서 도출.
1:1 정확매칭이 아니라 **성격 기반 흡수**다(예: 부담완화 구제성 → extend). 매핑 미상은
key=product_id 폴백(카탈로그 조인 미스 → 한도/금리는 안 보이지만 title/사유로 카드 정상).
"""
from __future__ import annotations

# 화면 카탈로그 key → FinanceType (careData.PRODUCT 정의와 일치).
KEY_TO_FINANCE_TYPE: dict[str, str] = {
    "sangsaeng": "loan",
    "bridge": "loan",
    "extend": "extend",
    "policy": "gov",
    "interest": "gov",
    "guarantee": "gov",
    "restart": "restart",
    "consult": "restart",
}

# 모델 product_type(products.py ProductType) → 대표 카탈로그 key.
_PRODUCT_TYPE_TO_KEY: dict[str, str] = {
    "정책융자": "policy",        # 소진공·서금원 경영안정·정책자금
    "정책지원금": "interest",    # 이자비용·마케팅·사회보험·고용안정(지자체 non_debt)
    "비부채지원": "consult",     # 재기 패키지·비금융 컨설팅
    "보증부대출": "guarantee",   # 신보재단·햇살론 보증연계
    "부담완화": "extend",        # 119 구제성(만기연장·상환부담 완화 성격)
    "채무조정": "restart",       # 캠코 새출발기금
    "재기지원": "restart",       # 재기지원 연계
    "은행대출": "sangsaeng",     # JB 운영자금 대출
}

# product_id 키워드 → 카탈로그 key 미세조정(product_type만으론 모호한 단기/브릿지 분리).
_ID_HINT_TO_KEY: list[tuple[str, str]] = [
    ("bridge", "bridge"),
    ("working_capital", "sangsaeng"),
    ("guarantee", "guarantee"),
    ("interest_support", "interest"),
    ("new_start", "restart"),
    ("retry", "consult"),
    ("hope_return", "consult"),
]


def catalog_key(product_id: str, product_type: str) -> str:
    """상품 → 화면 카탈로그 key(8종 중 1). 미상이면 product_id 폴백."""
    pid = (product_id or "").lower()
    for hint, key in _ID_HINT_TO_KEY:
        if hint in pid:
            return key
    return _PRODUCT_TYPE_TO_KEY.get(product_type or "", product_id)


def finance_type_of(key: str, product_type: str = "") -> str:
    """카탈로그 key → FinanceType(4종). key가 카탈로그 밖이면 product_type으로 추론."""
    if key in KEY_TO_FINANCE_TYPE:
        return KEY_TO_FINANCE_TYPE[key]
    # 폴백: product_type 성격으로 4종 추론.
    if product_type in ("부담완화",):
        return "extend"
    if product_type in ("채무조정", "재기지원", "비부채지원"):
        return "restart"
    if product_type in ("정책지원금", "정책융자", "보증부대출"):
        return "gov"
    return "loan"
