"""행동(Act) 입출력 스키마.

직원앱 명세 ②finance[]·careActions[] / 고객앱 명세 ④cards[] / 직원앱 ⑤script:generate에
대응. **모델·상품 어휘**(product_type 한글·product_id)를 유지한다 — 화면 enum(type loan|gov…,
catalog key 8종)으로의 최종 매핑은 STAGE 4 스키마 어댑터 책임(여기서 과결합하지 않음).
"""
from __future__ import annotations

from pydantic import BaseModel, Field


class FinanceCard(BaseModel):
    """직원앱 finance[] 카드(추천 금융지원 1건). 한도/금리/기간 상세는 프론트 카탈로그 조인."""

    product_id: str
    product_type: str                    # 모델 어휘(정책융자·부담완화 …). 화면 type 매핑은 STAGE 4
    title: str
    tag: str                             # support_type_label(고객앱 카테고리 라벨)
    reason: str                          # 추천 사유(결정적 템플릿 또는 LLM grounding)
    fund_purpose: list[str] = Field(default_factory=list)
    lead: bool = False                   # AI 우선추천(정렬 1위)
    source: str | None = None            # 출처(거버넌스 §9 표기)
    apply_url: str | None = None


class BlockedItem(BaseModel):
    """fail-closed로 **차단된** 상품(직원만 노출). 차단 사유를 투명하게 보여준다."""

    product_id: str
    title: str
    product_type: str
    reason: str                          # 차단 사유(D 신규대출 차단 / 등급 비권유 …)


class CareAction(BaseModel):
    """관계·관리 행동(상담예약·서류안내·비용점검 등). on=기본 선택 여부."""

    key: str
    title: str
    desc: str
    basis: str                           # 근거(위기유형·SHAP 사유에서 도출)
    on: bool = True


class CustomerCard(BaseModel):
    """고객앱 '부담 줄이는 방법' 카드. 숫자·등급·차단 사유 없음(코칭 톤)."""

    purpose: str                         # 상환조정·정책자금·비용점검 …
    title: str
    desc: str


class Recommendation(BaseModel):
    """행동 산출물(직원·고객 공통 코어). 라우터가 트랙별로 투영한다."""

    borrower_id: str
    available: bool
    audience: str
    llm_enabled: bool
    triage: str | None = None            # 고객 트랙 투영 시 라우터가 제거
    crisis_type: list[str] = Field(default_factory=list)
    fund_purpose: list[str] = Field(default_factory=list)
    is_fallback: bool = False
    finance: list[FinanceCard] = Field(default_factory=list)       # 추천(Top2~3 압축)
    blocked: list[BlockedItem] = Field(default_factory=list)       # 차단(직원만)
    care_actions: list[CareAction] = Field(default_factory=list)
    follow_ups: list[str] = Field(default_factory=list)            # 후속 액션 분기
    summary: str = ""                                              # 추천 요약(케어 톤)
    reason: str | None = None            # available=False 사유


class CustomerSupport(BaseModel):
    """고객앱 ④ 응답."""

    lead: str
    cards: list[CustomerCard] = Field(default_factory=list)
    note: str


class ScriptResult(BaseModel):
    """직원앱 ⑤ AI 상담 대본."""

    script: str
    draft: str
    llm_enabled: bool = False
