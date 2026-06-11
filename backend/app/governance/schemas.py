"""거버넌스 입출력 스키마 (STAGE 6).

동의(consent)·감사로그(audit)·데이터 사용내역(data-usage)의 Pydantic 계약.
- 고객 동의 화면(⑧)은 ConsentStatus(groups) 그대로 사용.
- 감사로그는 audit_log 테이블 스키마와 1:1(누가·언제·왜·무엇을).
- 정보차단벽은 masking.py(순수함수)가 담당 — 여기선 결정/상태값만 정의.
"""
from __future__ import annotations

from pydantic import BaseModel, Field


# ── 동의(consent) ─────────────────────────────────────────────────────
class ConsentItem(BaseModel):
    """동의 1건(스코프 단위)."""

    scope: str = Field(description="consent_scope (terms·privacy·credit_loan_info …)")
    name: str = Field(description="표시명(서비스 이용약관 …)")
    required: bool
    granted: bool
    updated_at: str | None = None


class ConsentGroup(BaseModel):
    """고객앱 ⑧ 동의 그룹(req·data·opt). agreed=그룹 내 전 항목 동의 여부."""

    id: str                                   # req | data | opt
    label: str
    required: bool
    agreed: bool
    items: list[ConsentItem] = Field(default_factory=list)


class ConsentStatus(BaseModel):
    """차주 1명의 동의 현황 + 서비스 활성 여부(fail-closed 판정의 SSOT)."""

    borrower_id: str
    consent_known: bool = Field(description="동의 기록 존재 여부(미온보딩이면 false)")
    service_active: bool = Field(description="필수 동의 전건 granted=1 → 서비스 가능")
    required_total: int
    required_granted: int
    withdrawn_required: list[str] = Field(
        default_factory=list, description="명시적으로 철회된(granted=0) 필수 스코프"
    )
    groups: list[ConsentGroup] = Field(default_factory=list)


class ConsentDecision(BaseModel):
    """특정 목적(purpose) 데이터 접근 허용 판정. 게이트가 이 값으로 차단/통과를 정한다."""

    borrower_id: str
    purpose: str
    allowed: bool
    mode: str = Field(
        description="allow | service_stop(필수동의 철회) | purpose_unavailable(목적별 미동의) | unverified(기록부재)"
    )
    reason: str
    withdrawn_scopes: list[str] = Field(default_factory=list)
    missing_scopes: list[str] = Field(default_factory=list)
    consent_known: bool = True


# ── 감사로그(audit) ───────────────────────────────────────────────────
class AuditEntry(BaseModel):
    """감사로그 1건(audit_log 테이블 정합). append-only — 누가·언제·왜·무엇을."""

    log_id: str | None = None                 # None이면 write 시 자동 생성
    created_at: str | None = None             # None이면 write 시 KST now
    actor_role: str = "system"                # rm | customer | system
    actor_id: str | None = None
    actor_name: str | None = None
    borrower_id: str | None = None
    action: str = ""                          # judge | recommend | view_consent | withdraw_consent …
    purpose: str | None = None
    related_screen: str | None = None
    validation_result: str | None = None      # passed | consent_unverified | service_stop …
    case_status: str | None = None
    data_used: str | None = None              # "차주 프로필, 시계열 피처" 등


# ── 고객 데이터 사용내역(C4) ──────────────────────────────────────────
class DataUsageItem(BaseModel):
    """고객이 보는 '내 데이터 사용내역' 1건(감사로그의 고객 투영·마스킹분)."""

    usedAt: str
    purpose: str
    actor: str
    usedData: str | None = None
    relatedScreen: str | None = None


class DataUsageResponse(BaseModel):
    borrowerId: str
    items: list[DataUsageItem] = Field(default_factory=list)
