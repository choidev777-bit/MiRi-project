"""화면 스키마(Pydantic) — 안치수 프론트 `employee/src/api/types.ts` 미러(직원 트랙).

이게 **어댑터의 확정 타깃 계약**이다(docs/ARCHITECTURE.md). 백엔드는 코드값(enum)만 보내고 표시 라벨은
프론트 상수(`@/lib/labels`)가 매핑한다. score = 위험점수 0~100(높을수록 위험).
"""
from __future__ import annotations

from pydantic import BaseModel, Field

# EvidenceRow = [지표, 값, 출처] 3원소(프론트 tuple). JSON 직렬화는 배열.
EvidenceRow = list[str]


class PrimaryAction(BaseModel):
    key: str
    label: str


class BorrowerSummary(BaseModel):
    id: str
    name: str
    owner: str
    store: str
    biz: str
    region: str
    rm: str
    score: int                      # 위험점수 0~100
    delta: int                      # 최근 1개월 변화(+면 악화)
    grade: str                      # A/B/C/D
    arche: str                      # arche 8종
    status: str                     # new|confirmed|preparing|done|reopen
    reasonLead: str
    action: PrimaryAction


class BorrowerListResponse(BaseModel):
    total: int
    items: list[BorrowerSummary] = Field(default_factory=list)


class Forecast(BaseModel):
    m3: int
    m6: int
    m12: int


class ShapFactor(BaseModel):
    name: str
    impact: int                     # 0~100
    dir: str                        # up=위험↑ / down=보호


class Evidence(BaseModel):
    sales: list[EvidenceRow] = Field(default_factory=list)
    market: list[EvidenceRow] = Field(default_factory=list)
    finance: list[EvidenceRow] = Field(default_factory=list)


class FinanceRec(BaseModel):
    key: str                        # 카탈로그 조인 키(8종) 또는 product_id 폴백
    type: str                       # loan|gov|extend|restart
    title: str
    tag: str
    reason: str
    lead: bool = False              # AI 우선추천


class CareActionOut(BaseModel):
    key: str
    title: str
    desc: str
    basis: str
    on: bool = True


class ChecklistItem(BaseModel):
    key: str
    text: str


class BorrowerDetail(BorrowerSummary):
    forecast: Forecast
    trend: list[int] = Field(default_factory=list)     # 최근 12개월(길이 12)
    horizon: str
    shap: list[ShapFactor] = Field(default_factory=list)
    reasons: list[str] = Field(default_factory=list)
    evidence: Evidence
    ai: str                                            # LLM 케어 톤 요약
    finance: list[FinanceRec] = Field(default_factory=list)
    careActions: list[CareActionOut] = Field(default_factory=list)
    draft: str                                         # 고객 안내 초안
    checklist: list[ChecklistItem] = Field(default_factory=list)
    # ⚠️ 직원 투명성: fail-closed 차단분(프론트 types에는 없으나 잉여키로 노출, 데모 차단 시연).
    blocked: list[dict] = Field(default_factory=list)


# ── 상담신청(③) ──────────────────────────────────────────────────────
class AppRequest(BaseModel):
    borrowerId: str
    at: str
    topic: str
    msg: str


class AppRequestsResponse(BaseModel):
    items: list[AppRequest] = Field(default_factory=list)


# ── 상태변경(④) ──────────────────────────────────────────────────────
class StatusChangeResponse(BaseModel):
    id: str
    status: str


# ── MiRi 분석 트리거(⑧ POST /analyze) ────────────────────────────────
class AnalyzeLive(BaseModel):
    """분석 트리거에서 LLM 에이전트를 라이브로 태운 차주 1명의 실행 증거."""
    id: str
    name: str = ""
    grade: str = ""
    score: int = 0
    headline: str = ""              # 에이전트가 생성한 진단 헤드라인
    llmLive: bool = False           # 이번 호출에서 LLM이 assess_borrower 도구를 호출해 생성했는가


class AnalyzeBrief(BaseModel):
    """포트폴리오 에이전트 총평. fallback=true면 LLM 없이 결정적으로 생성."""
    headline: str = ""
    summary: str = ""
    fallback: bool = True


class AnalyzeResponse(BaseModel):
    analyzed: int                   # ML 배치로 평가된 차주 수
    llmEnabled: bool                # 키 없으면 False — live는 결정적 폴백 서술
    agentToolCalled: bool = False   # LLM 에이전트가 assess_portfolio 도구로 배치를 실행했는가
    brief: AnalyzeBrief | None = None
    live: list[AnalyzeLive] = Field(default_factory=list)
    elapsedMs: int = 0


# ── 검증뷰 모델성능(⑦ model{}) ────────────────────────────────────────
class ModelStats(BaseModel):
    auc: float
    recall: float
    precision: float
    updatedAt: str
    version: str


# ── 상담기록(⑥) ──────────────────────────────────────────────────────
class PrepFinance(BaseModel):
    title: str
    type: str
    org: str = ""
    limit: str = ""
    rate: str = ""
    term: str = ""
    reason: str = ""
    lead: bool = False


class PrepRecord(BaseModel):
    id: str
    caseId: str
    name: str = ""
    owner: str = ""
    region: str = ""
    biz: str = ""
    rm: str = ""
    grade: str = ""
    score: int = 0
    horizon: str = ""
    reasons: list[str] = Field(default_factory=list)
    actions: list[str] = Field(default_factory=list)
    finance: list[PrepFinance] = Field(default_factory=list)
    script: str = ""
    draft: str = ""
    memo: str = ""
    status: str = "ready"           # ready|done
    completedAt: int = 0            # epoch ms


class PrepRecordsResponse(BaseModel):
    items: list[PrepRecord] = Field(default_factory=list)
