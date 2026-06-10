"""
금융지원 옵션 DB(`products.json`) 스키마 계약 + 검증 로더.

근거: 데이터설계_정책자금대출추천_미리.md §3(스키마)·§5(자격필터)·§7(상품목록).
역할 분담: 스키마=이재용(본 파일), 내용=김설빈(products.json 채우기).

- `eligibility`(구조화) → 결정적 자격필터(§5)가 사용
- `triage_policy`     → 등급별 노출/차단 게이트(§5-1)가 사용
- `eligibility_text_raw`(원문) → RAG 의미검색이 사용

로직을 타는 필드만 enum으로 고정(확정), 출처·지역·키워드 등 서술 필드는 자유 문자열.
extra="forbid": 정의되지 않은 키는 거부 → 계약 강제(김설빈 오타·필드 누락 즉시 검출).
"""
import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PRODUCTS_PATH = ROOT / "data" / "products.json"

# ── 통제 어휘(로직 필드) ──────────────────────────────────────────────
Triage = Literal["A", "B", "C", "D"]
ProductType = Literal[
    "비부채지원", "정책지원금", "정책융자", "보증부대출",
    "부담완화", "채무조정", "재기지원", "은행대출",
]
DebtCategory = Literal["non_debt", "relief", "conditional_debt", "new_debt"]
# fund_purpose 표기 통일: §3 예시("운전자금")가 아닌 §6·§7 단형으로 canonical 고정
FundPurpose = Literal["운전", "시설", "창업", "대환", "고용", "사업전환", "비금융"]
CreditTarget = Literal["일반", "저신용전용", "무관"]


class Eligibility(BaseModel):
    """구조화 자격요건 — 결정적 자격필터(§5)가 차주 19피처와 조인."""
    model_config = ConfigDict(extra="forbid")

    industry_allow: str                          # 전체|요식업포함|제조업전용 … (자유)
    region_allow: list[str]                      # 전국|전북|전남|정읍시 … (자유)
    max_annual_sales_10k: int | None = None      # 연매출 상한(만원). null=무관
    min_biz_age_months: int = 0
    max_biz_age_months: int | None = None
    requires_no_current_overdue: bool = False
    credit_target: CreditTarget = "무관"
    requires_affordability_check: bool = False
    requires_rm_review: bool = False


class TriagePolicy(BaseModel):
    """등급별 노출/차단 게이트(§5-1). D등급 일반 신규대출 자동권유 차단의 근거."""
    model_config = ConfigDict(extra="forbid")

    recommended_triage: list[Triage]
    blocked_triage: list[Triage] = []
    customer_visible_triage: list[Triage]
    employee_only_triage: list[Triage] = []
    d_grade_rule: str | None = None


class Product(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_id: str
    name: str
    source: str                                  # 소진공|기업마당|전북은행 … (자유: 복합출처 허용)
    product_type: ProductType
    debt_category: DebtCategory
    fund_purpose: list[FundPurpose]
    target_business: list[str]
    eligibility: Eligibility
    triage_policy: TriagePolicy
    limit_max_10k: int | None = None             # 한도(만원)
    interest_rate_pct: str = ""                  # 숫자 또는 설명문(변동/정책금리 등)
    guarantee_ratio: float | None = None         # 보증부 상품의 보증비율(%)
    keywords: list[str] = []
    eligibility_text_raw: str = ""               # RAG 임베딩 대상(원문)
    apply_url: str | None = None
    apply_period: str | None = None

    # ── 김설빈 확장 필드(2026-06-07) — 화면 표시·출처/검증 메타. 필터/게이트 로직엔 미사용. ──
    #   스키마 owner=이재용. 설빈이 추가한 필드를 known으로 흡수(extra="forbid" 유지 → 오타는 여전히 차단).
    support_type_label: str = ""                                   # 고객앱 카테고리 라벨
    customer_summary: str = ""                                     # 고객 대면 요약(소프트 톤)
    customer_reason_templates: list[str] = Field(default_factory=list)
    customer_display_policy: dict = Field(default_factory=dict)    # 노출 가드(soft language 등)
    expected_help: list[str] = Field(default_factory=list)
    process_steps: list[str] = Field(default_factory=list)
    required_documents: list[str] = Field(default_factory=list)
    recommendation_guardrail: str = ""                            # 추천 가드레일 문구
    # 출처/검증(거버넌스·감사) — 값 미상이면 None/"" (지어내기 금지)
    source_url: str | None = None
    secondary_source_url: str | None = None
    source_checked_at: str | None = None
    collected_at: str | None = None
    last_verified_at: str | None = None
    verification_status: str = ""
    quality_flags: list[str] = Field(default_factory=list)


def validate_products(raw: list) -> list[Product]:
    """파싱된 상품 배열(list[dict]) → 검증된 Product 리스트.

    load_products(파일 경로)와 products_adapter(정규화 후 dict)가 공유하는 검증 코어.
    스키마는 canonical-strict 유지 — 비canonical fund_purpose·미정의 키는 여기서 거부된다.
    """
    if not isinstance(raw, list):
        raise ValueError(f"최상위는 상품 배열이어야 함 (현재 {type(raw).__name__})")

    products: list[Product] = []
    for i, item in enumerate(raw):
        try:
            products.append(Product.model_validate(item))
        except ValidationError as e:
            pid = item.get("product_id", f"index={i}") if isinstance(item, dict) else f"index={i}"
            raise ValueError(f"products 검증 실패 (상품 {pid}):\n{e}") from e

    # product_id 무결성 — 중복은 큐레이션/수집 실수(런타임 차주 플로우와 무관).
    #   다운스트림이 {product_id: product} dict로 묶을 때 조용히 유실되므로 적재 시점에 차단.
    ids = [p.product_id for p in products]
    dups = sorted({pid for pid in ids if ids.count(pid) > 1})
    if dups:
        raise ValueError(f"products: product_id 중복 — {dups}")
    return products


def load_products(path: str | Path = DEFAULT_PRODUCTS_PATH) -> list[Product]:
    """products.json을 읽어 검증된 Product 리스트로 반환. 불량 항목은 위치와 함께 에러."""
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    return validate_products(raw)
