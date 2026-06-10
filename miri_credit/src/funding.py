"""
미리(Miri) — 위기유형 → 자금용도(fund_purpose) 매핑 (Phase 2-b · 결정적 룰, LLM 아님)

`데이터설계_정책자금대출추천_미리.md` §6 구현. crisis_type.shap_to_crisis_type의 출력(위기유형
1~2개)만 소비해, 추천 정렬에 쓸 **자금용도**와 **우선 상품유형**을 산출한다(매칭엔진 ⑥의 정렬 입력).

설계 위치(약결합):
- 입력 = 위기유형 6종 문자열(crisis_type.CRISIS_TYPES)뿐. model/score_service/assessment에 의존 안 함.
- 출력 = products.json의 `fund_purpose`/`product_type`과 **같은 통제 어휘**(products.FundPurpose/ProductType).
  → 매칭엔진이 "후보 상품의 fund_purpose ∈ 이 자금용도"로 상위 정렬. **자격필터·triage 게이트(§5)는
  항상 먼저 적용**되고(본 모듈 책임 아님), 본 매핑은 그 후 우선순위 정렬에만 쓴다.

규칙(§6):
- 위기유형 → fund_purpose는 1:N(예: 매출위기=운전+비금융). 복합 위기는 유형별로 합치되 순서 보존 dedup.
- 위기유형 미부여([] — triage A 또는 +기여 전부 미매핑)면 fund_purpose도 [] →
  호출부가 FALLBACK_FUND_PURPOSE('일반 경영안정')로 폴백(지어낸 용도 금지, 환각 방지).

표기: 매핑 값은 전부 §6 표(199~206행) + §7 상품목록 근거 [설계]. 한도/금리/자격은 본 모듈 범위 아님.
"""
from __future__ import annotations

from pydantic import BaseModel, Field

# 위기유형 → 자금용도(canonical, §6 2열). products.FundPurpose 어휘와 일치.
#   현금경색=운전 / 매출위기=운전+비금융 / 부채과다=대환 / 창업초기=창업+시설 /
#   운영불안=고용 / 입지위기=사업전환+시설
CRISIS_TO_FUND_PURPOSE: dict[str, list[str]] = {
    "현금경색": ["운전"],
    "매출위기": ["운전", "비금융"],
    "부채과다": ["대환"],
    "창업초기": ["창업", "시설"],
    "운영불안": ["고용"],
    "입지위기": ["사업전환", "시설"],
}

# 위기유형 → 우선 상품유형(advisory, §6 3열·§7 예시). products.ProductType 어휘와 일치.
#   정렬 가중치 힌트일 뿐 — 자격필터에는 쓰지 않는다(필터는 fund_purpose/eligibility 기준).
#   부채과다: 대환은 fund_purpose로 이미 필터되므로, 상품유형은 신규부채보다 채무조정·부담완화 우선
#   (§5-1 C/D 신규대출 억제 정책과 정합).
CRISIS_TO_PRODUCT_TYPES: dict[str, list[str]] = {
    "현금경색": ["정책융자", "보증부대출"],
    "매출위기": ["정책융자", "비부채지원"],
    "부채과다": ["채무조정", "부담완화"],
    "창업초기": ["정책융자"],
    "운영불안": ["정책지원금", "비부채지원"],
    "입지위기": ["재기지원", "정책융자"],
}

# 위기유형 미부여 시 호출부 폴백(§5-1 A·'일반 경영안정자금'). 자동 적용 안 함 — 명시 호출 전용.
FALLBACK_FUND_PURPOSE: list[str] = ["운전"]


class FundingPlan(BaseModel):
    """위기유형 → 추천 정렬 입력(매칭엔진 ⑥). crisis_type가 []면 is_fallback=True."""

    crisis_type: list[str] = Field(default_factory=list)
    fund_purpose: list[str] = Field(default_factory=list)        # 정렬 우선 자금용도
    preferred_product_types: list[str] = Field(default_factory=list)  # 정렬 가중치 힌트
    is_fallback: bool = False                                    # 폴백 적용 여부


def _dedup_concat(crisis_types: list[str], table: dict[str, list[str]]) -> list[str]:
    """위기유형 순서대로 매핑값을 이어붙이되 첫 등장 순서 보존 dedup."""
    out: list[str] = []
    for ct in crisis_types:
        for v in table.get(ct, []):
            if v not in out:
                out.append(v)
    return out


def fund_purposes_for(crisis_types: list[str]) -> list[str]:
    """위기유형 리스트 → 우선 자금용도(canonical, 순서 보존 dedup).

    빈 입력(triage A·매핑 공백) → [] 반환(호출부가 FALLBACK_FUND_PURPOSE 적용).
    미지 위기유형 문자열은 무시(환각 금지).
    """
    return _dedup_concat(crisis_types, CRISIS_TO_FUND_PURPOSE)


def product_types_for(crisis_types: list[str]) -> list[str]:
    """위기유형 리스트 → 우선 상품유형(정렬 가중치 힌트, 순서 보존 dedup). 빈 입력 → []."""
    return _dedup_concat(crisis_types, CRISIS_TO_PRODUCT_TYPES)


def funding_plan(crisis_types: list[str]) -> FundingPlan:
    """위기유형 → FundingPlan(자금용도 + 우선 상품유형 + 폴백여부).

    crisis_type가 []이거나 전부 미지유형이라 자금용도가 비면 FALLBACK_FUND_PURPOSE로 채우고
    is_fallback=True로 표시(호출부가 '일반 경영안정 + 직원검토'로 처리).
    """
    fp = fund_purposes_for(crisis_types)
    if not fp:
        return FundingPlan(
            crisis_type=list(crisis_types),
            fund_purpose=list(FALLBACK_FUND_PURPOSE),
            preferred_product_types=[],
            is_fallback=True,
        )
    return FundingPlan(
        crisis_type=list(crisis_types),
        fund_purpose=fp,
        preferred_product_types=product_types_for(crisis_types),
        is_fallback=False,
    )
