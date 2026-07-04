"""corpus — 정규화된 상품(canonical Product) → RagDocument[].

docs/ARCHITECTURE.md 코퍼스 설계:
- 상품 1건 = 문서(chunk) 1개. **검색 본문**(임베딩 대상)과 **메타데이터**(필터·grounding)를 분리.
- 임베딩 본문 = name + support_type_label + customer_summary + eligibility_text_raw + keywords.
  → `eligibility_text_raw`는 products.py:9 주석이 명시한 RAG 임베딩 대상 원문.
- 메타데이터는 임베딩하지 않고 그대로 보관 → 검색 후 룰 게이트 재확인·grounding에 사용.

정규화(§5): 입력은 반드시 products_adapter로 정규화된 canonical Product(원본 json의 오타·TODO
값이 코퍼스에 새지 않게). 이 모듈은 Product 객체만 받고 json을 직접 읽지 않는다(경계 분리).
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from typing import Any


@dataclass
class RagDocument:
    """검색 단위(상품 1건). text=임베딩 본문, metadata=필터·grounding 원천."""

    id: str                              # = product_id
    text: str                            # 임베딩 본문(검색 대상)
    metadata: dict[str, Any] = field(default_factory=dict)
    content_hash: str = ""               # 본문 변경 감지(재인덱싱 트리거, §5)


def _embed_text(p) -> str:
    """상품 → 임베딩 본문(§2-1). 빈 필드는 건너뛰고 공백 1개로 결합."""
    keywords = " ".join(p.keywords) if p.keywords else ""
    parts = [
        p.name,
        p.support_type_label,
        p.customer_summary,
        p.eligibility_text_raw,
        keywords,
    ]
    return " ".join(s.strip() for s in parts if s and s.strip())


def _metadata(p) -> dict[str, Any]:
    """상품 → 메타데이터(임베딩 안 함). 룰 게이트 재확인·grounding·출처표기에 사용.

    triage 노출/차단 정보를 함께 실어, 검색 후 거버넌스 후필터(§8 ③)가 결정값 기준으로
    걸러낼 수 있게 한다(RAG가 게이트를 우회하지 못하도록).
    """
    tp = p.triage_policy
    eli = p.eligibility
    return {
        "product_id": p.product_id,
        "name": p.name,
        "keywords": list(p.keywords),   # 이름 정확일치 pre-pass 재료(rag_service)
        "product_type": p.product_type,
        "debt_category": p.debt_category,
        "fund_purpose": list(p.fund_purpose),
        "support_type_label": p.support_type_label,
        "customer_summary": p.customer_summary,
        # triage 게이트 재확인용(결정적 룰과 동일 어휘)
        "blocked_triage": list(tp.blocked_triage),
        "customer_visible_triage": list(tp.customer_visible_triage),
        "is_new_debt": p.debt_category == "new_debt",
        # 조건 grounding — 챗봇 도구가 값 있는 항목만 골라 구체 안내(미상 None은 그대로 실어 생략).
        #   triage_policy는 여기 싣지 않는다(등급 어휘 = 고객 금지 — 정보차단벽).
        "limit_max_10k": p.limit_max_10k,
        "interest_rate_pct": p.interest_rate_pct or None,
        "guarantee_ratio": p.guarantee_ratio,
        "apply_period": p.apply_period,
        "required_documents": list(p.required_documents),
        "industry_allow": eli.industry_allow,
        "region_allow": list(eli.region_allow),
        "max_annual_sales_10k": eli.max_annual_sales_10k,
        "min_biz_age_months": eli.min_biz_age_months,
        "max_biz_age_months": eli.max_biz_age_months,
        "requires_no_current_overdue": eli.requires_no_current_overdue,
        # 출처 표기(§9) — grounding 시 함께 노출(지어낸 제도 금지)
        "source": p.source,
        "apply_url": p.apply_url,
        "last_verified_at": p.last_verified_at,
    }


def build_corpus(products: list) -> list[RagDocument]:
    """정규화된 Product 리스트 → RagDocument 리스트(검색 본문 + 메타 + content_hash)."""
    docs: list[RagDocument] = []
    for p in products:
        text = _embed_text(p)
        h = hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]
        docs.append(
            RagDocument(id=p.product_id, text=text, metadata=_metadata(p), content_hash=h)
        )
    return docs
