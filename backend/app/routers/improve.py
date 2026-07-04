"""개선(Improve) 엔드포인트 — STAGE 5 (★뼈대). 직원 '케어 성과' 탭의 모델 개선 영역.

  GET  /api/staff/improve/status     모델 카드(=kpi.auc 원천) + seam 상태 + 최근 재학습 이력
  POST /api/staff/improve/retrain    seam 재학습 → AUC (기본 dry-run, 상주 모델 보존)
  POST /api/staff/improve/compare    t0 vs t1 메커니즘 시연(인과 아님 · on-demand)

⚠️ retrain/compare는 LightGBM 멀티호라이즌을 실학습하므로 수초~수십초 소요(on-demand 버튼).
   모든 응답에 disclaimer 동반 — '개선 실증'이 아니라 '재학습 배관 시연'임을 화면이 못박게 한다.
"""
from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.improve import run_compare, run_gated_retrain, run_retrain
from app.improve.schemas import (
    GatedRetrainResult,
    ImproveStatus,
    RetrainResult,
    SnapshotComparison,
)
from app.improve.service import improve_status

router = APIRouter(prefix="/api/staff/improve", tags=["improve"])


@router.get("/status", response_model=ImproveStatus)
def get_status():
    """현재 모델 카드 + 데이터소스 seam 상태 + 최근 재학습 이력."""
    return improve_status()


class RetrainRequest(BaseModel):
    nFolds: int | None = Field(default=None, description="CV fold 수(미지정=config 기본). 빠른 데모는 2~3.")
    sampleN: int | None = Field(default=None, description="학습 표본 축소(빠른 시연). 미지정=전체.")
    save: bool = Field(default=False, description="아티팩트 저장 여부. 기본 false=dry-run(상주 모델 보존).")
    source: str | None = Field(default=None, description="데이터소스 seam(fixed|real). 미지정=config.")


@router.post("/retrain", response_model=RetrainResult)
def post_retrain(body: RetrainRequest | None = None):
    """seam 재학습 1회 → AUC + 이력 적재. 기본 dry-run(model_latest 미변경)."""
    body = body or RetrainRequest()
    return run_retrain(n_folds=body.nFolds, sample_n=body.sampleN, save=body.save,
                       source_name=body.source)


class GatedRetrainRequest(BaseModel):
    nFolds: int | None = Field(default=None, description="CV fold 수(미지정=config). 빠른 데모는 2~3.")
    sampleN: int | None = Field(default=None, description="학습 표본 축소(빠른 시연). 미지정=전체.")
    promote: bool = Field(default=False,
                          description="게이트 통과 시 model_latest 교체 여부(기존은 *_prev 백업). "
                                      "기본 false=판정만(상주 모델 보존).")
    source: str | None = Field(default=None, description="데이터소스 seam(fixed|real). 미지정=config.")


@router.post("/retrain:gated", response_model=GatedRetrainResult)
def post_gated_retrain(body: GatedRetrainRequest | None = None):
    """검증 게이트 재학습(개선루프 1) — 홀드아웃 분리 → 재학습 → 4과목 판정 → (옵션) 승격.

    real seam이면 label_store 성숙 라벨 + 개입 마스킹(인과 분리)이 자동 적용된다.
    """
    body = body or GatedRetrainRequest()
    return run_gated_retrain(n_folds=body.nFolds, sample_n=body.sampleN,
                             promote=body.promote, source_name=body.source)


class CompareRequest(BaseModel):
    nFolds: int = Field(default=3, description="비교용 CV fold 수(기본 3, 속도/정확도 절충).")
    sampleN: int | None = Field(default=None, description="표본 축소(빠른 시연). 미지정=전체.")
    source: str | None = None


@router.post("/compare", response_model=SnapshotComparison)
def post_compare(body: CompareRequest | None = None):
    """t0(과거 절반) vs t1(전체) 재학습 AUC 비교 — 메커니즘 시연(실증 아님)."""
    body = body or CompareRequest()
    return run_compare(n_folds=body.nFolds, sample_n=body.sampleN, source_name=body.source)
