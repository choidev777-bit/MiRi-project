"""개선(Improve) 레이어 (STAGE 5 · ★MVP=뼈대만).

결정(2026-06-11): 예선=재학습 배관(seam)+AUC 로깅 골격만. 합성 더미로는 '실제 개선'을
입증할 수 없으므로(시간경과·실 부실라벨 부재) **"개선을 실증했다" 주장 금지**(비과장 원칙).
본선=실데이터 연결 후 본구축. (STAGE 4 L2 검증과 구분 — 검증은 더미 시계열로 시연 가능.)

구성:
  · datasource.py: DataSource Protocol(seam) — fixed(예선)/real(본선 stub). RAG VectorStore와 동일 추상화.
  · retrain.py   : retrain(snapshot)→model+AUC. 이재용 model.train/persist wrap(점수로직 무수정).
  · compare.py   : t0 vs t1 메커니즘 시연(인과 아님).
  · service.py   : 모델 카드(=검증뷰 kpi.auc 원천) + model_runs 이력 + Logfire 계측.
"""
from __future__ import annotations

from app.improve.datasource import DataSource, FixedSnapshotSource, get_source
from app.improve.schemas import (
    GatedRetrainResult,
    ImproveStatus,
    ModelCard,
    RetrainResult,
    SnapshotComparison,
)
from app.improve.service import (
    improve_status,
    model_card,
    run_compare,
    run_gated_retrain,
    run_retrain,
    seam_status,
)

__all__ = [
    "DataSource",
    "FixedSnapshotSource",
    "get_source",
    "GatedRetrainResult",
    "ImproveStatus",
    "ModelCard",
    "RetrainResult",
    "SnapshotComparison",
    "improve_status",
    "model_card",
    "seam_status",
    "run_retrain",
    "run_gated_retrain",
    "run_compare",
]
