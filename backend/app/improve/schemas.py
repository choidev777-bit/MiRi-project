"""개선/재학습 입출력 스키마 (STAGE 5 · ★뼈대).

⚠️ 비과장 원칙(2026-06-11 결정): 예선은 **재학습 배관(구조) 시연**까지다. 합성 스냅샷이라
   AUC 변화는 메커니즘 예시이며 '개입에 의한 개선 실증'이 아니다. 모든 결과에 disclaimer를
   동반해 화면/데모가 과장 주장을 못 하게 못박는다(docs/ARCHITECTURE.md MVP 범위).
"""
from __future__ import annotations

from pydantic import BaseModel, Field

# 모든 산출물에 박는 비과장 고지(SSOT).
MVP_DISCLAIMER = (
    "예선 범위: 재학습 배관(구조) 시연. 합성 스냅샷이라 AUC 변화는 메커니즘 예시이며 "
    "'개입에 의한 부실 개선 실증'이 아니다. 실데이터 연결 시 같은 배관으로 자동 동작한다."
)


class HorizonMetric(BaseModel):
    auc: float | None = None
    ap: float | None = None


class ModelCard(BaseModel):
    """현재 상주 모델 카드(검증뷰 ⑦ kpi.auc와 동일 원천=manifest.json)."""

    version: str = Field(description="아티팩트 생성 시각(manifest created_at) 또는 디렉터리명")
    trainedAt: str | None = None
    dataSource: str = Field(description="현재 데이터소스 seam(fixed|real)")
    nFeatures: int | None = None
    metrics: dict[str, HorizonMetric] = Field(default_factory=dict)
    auc12m: float | None = Field(default=None, description="대표 AUC = 검증뷰 kpi.auc")
    lightgbmVersion: str | None = None


class SeamStatus(BaseModel):
    """데이터소스 seam 상태(RAG VectorStore Protocol과 동일 추상화)."""

    source: str                                # fixed | real
    available: bool
    description: str


class RetrainResult(BaseModel):
    """재학습 1회 결과. dryRun=true면 아티팩트 미저장(model_latest 보존)."""

    runId: str
    createdAt: str
    dataSource: str
    nSamples: int
    nFolds: int
    metrics: dict[str, HorizonMetric] = Field(default_factory=dict)
    auc12m: float | None = None
    savedTo: str | None = Field(default=None, description="저장 경로(미저장=null=dry-run)")
    dryRun: bool = True
    disclaimer: str = MVP_DISCLAIMER


class SnapshotSlice(BaseModel):
    label: str
    nSamples: int
    auc12m: float | None = None


class SnapshotComparison(BaseModel):
    """t0(과거 누적분) vs t1(전체 누적분) AUC 비교 — 메커니즘 시연(실증 아님)."""

    method: str
    t0: SnapshotSlice
    t1: SnapshotSlice
    deltaAuc12m: float | None = Field(default=None, description="t1−t0 (양수=데이터 누적분 판별력↑)")
    isMechanismDemo: bool = True
    limitation: str
    disclaimer: str = MVP_DISCLAIMER


class GatedRetrainResult(BaseModel):
    """게이트 재학습 1회 결과 — 홀드아웃 분리 → 재학습 → 4과목 판정 → (통과+요청 시) 승격.

    gate는 miri_credit model_gate.GateReport의 dump(스키마 소유권 = 이재용 — dict 투과).
    promoted=True는 model_latest가 교체됐다는 뜻(기존은 *_prev 백업, 서비스 재기동 시 반영).
    """

    retrain: RetrainResult
    gate: dict
    promoted: bool = False
    disclaimer: str = MVP_DISCLAIMER


class ModelRun(BaseModel):
    """재학습 이력 1건(model_runs 테이블). 배관의 '배관' 증거(언제·소스·표본·AUC)."""

    runId: str
    createdAt: str
    dataSource: str
    nSamples: int | None = None
    nFolds: int | None = None
    auc12m: float | None = None
    savedTo: str | None = None
    note: str | None = None


class ImproveStatus(BaseModel):
    """개선 탭 종합 — 모델 카드 + seam 상태 + 최근 재학습 이력."""

    modelCard: ModelCard
    seam: SeamStatus
    recentRuns: list[ModelRun] = Field(default_factory=list)
    disclaimer: str = MVP_DISCLAIMER
