"""검증뷰 응답 스키마 (직원 API ⑦ `GET /api/staff/verification` 정합).

직원앱 명세 §2-⑦의 kpi+rows 계약을 그대로 옮기고, 인과분리(causal)·메타(meta)를
**추가 키**로 얹는다(프론트는 미지의 키를 무시 → 하위호환). 점수는 전부 0~100 위험축
(높을수록 위험), 등급은 모델 triage A/B/C/D 패스스루.
"""
from __future__ import annotations

from pydantic import BaseModel, Field


class VerificationKpi(BaseModel):
    """검증뷰 상단 KPI 카드. avgChange 음수=평균 개선."""

    intervened: int = Field(description="개입 케이스 수")
    better: int = Field(description="개선 건수")
    progress: int = Field(description="진행중/유지 건수")
    worse: int = Field(description="미개선/악화 건수")
    avgChange: float = Field(description="개입 전 대비 평균 위험점수 변화(0~100축, −면 개선)")
    auc: float | None = Field(default=None, description="모델 12개월 조기경보 판별력(0~1)")


class VerificationRow(BaseModel):
    """개입 케이스 1건의 전후 비교 행."""

    borrowerId: str
    name: str
    grade: str = Field(description="현재(after) 등급 — 모델 triage A/B/C/D 패스스루")
    before: int = Field(description="개입 전 위험점수 0~100")
    after: int = Field(description="현재 위험점수 0~100")
    result: str = Field(description="better|progress|worse (upstream outcome_status 그룹핑)")
    next: str = Field(description="권장 다음 조치")


class CausalCase(BaseModel):
    """개입 1건의 추세단절(ITS) 진단 — 개입 시점 전후 기울기 비교."""

    borrowerId: str
    interventionId: str
    interventionMonth: str
    preSlope: float = Field(description="개입 전 월평균 위험변화(점/월, +면 악화 추세)")
    postSlope: float = Field(description="개입 후 월평균 위험변화(점/월, −면 개선 추세)")
    breakStrength: float = Field(description="추세단절 강도 = preSlope − postSlope(클수록 하향 반전)")
    reversed: bool = Field(description="개입 전 상승→개입 후 하락 반전 여부")


class CausalAnalysis(BaseModel):
    """인과분리 보강(STAGE 4 ⚠️). 대조군 패널 부재 → 추세단절(ITS)로 식별.

    개입군이 '개입 시점에' 추세를 꺾었는지를 본다. 동시기 미개입 대조군과의 비교
    (경기·계절 완전분리)는 포트폴리오가 단일 스냅샷이라 불가 → 본선 패널 과제로 명시.
    """

    method: str
    cases: list[CausalCase]
    reversedCount: int = Field(description="추세 하향 반전이 확인된 개입 수")
    avgPreSlope: float
    avgPostSlope: float
    limitation: str


class VerificationMeta(BaseModel):
    asOfMonth: str = Field(description="검증뷰 기준월 = 추적 최신월(라이브 단건추론 앵커와 별개)")
    generatedFrom: list[str] = Field(description="산출 근거 배치 파일")


class ModelStats(BaseModel):
    """검증뷰 ModelCard(⑦ model{}). auc는 kpi.auc와 동일 원천(manifest 12m).

    recall·precision은 manifest metrics에 없어(auc/ap만) → manifest에 있으면 사용,
    없으면 데모 상수(over-claim 금지: 이 값은 합성데이터 기준 시연치).
    """

    auc: float
    recall: float
    precision: float
    updatedAt: str
    version: str


class VerificationResponse(BaseModel):
    kpi: VerificationKpi
    rows: list[VerificationRow]
    model: ModelStats                          # ⑦ 화면 ModelCard 공급(손질 추가)
    causal: CausalAnalysis
    meta: VerificationMeta

    model_config = {"protected_namespaces": ()}   # 'model_' 경고 회피(필드명 model 허용)


# ── 개입 1건 분기추적 (curve B→D→C) — verification/tracking 엔드포인트 ──────────
class TrackingPoint(BaseModel):
    asOfMonth: str
    monthsSince: int
    quarter: int
    score: int = Field(description="위험점수 0~100")
    deltaFromBaseline: int = Field(description="baseline 대비 변화(0~100축, −면 개선)")


class CaseTracking(BaseModel):
    interventionId: str
    borrowerId: str
    name: str
    interventionAt: str
    baselineMonth: str
    baselineScore: int = Field(description="개입 직전달 위험점수 0~100")
    points: list[TrackingPoint]
