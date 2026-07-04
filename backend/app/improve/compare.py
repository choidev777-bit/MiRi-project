"""스냅샷 t0 vs t1 비교 (STAGE 5 데모 연출) — 재학습 메커니즘 1회 시연.

docs/ARCHITECTURE.md "스냅샷 시점 분할(t0 vs t1) 1회 비교 — 메커니즘 시연용, 실증 아님".
t0(과거 누적분 절반) vs t1(전체 누적분)을 **같은 파이프라인**으로 학습해 12개월 AUC를 비교한다.
데이터가 쌓일수록 재학습이 도는 '배관'을 보일 뿐, **개입 효과(인과)는 아니다**(limitation 명시).

⚠️ AUC 차이는 주로 표본 수 차이를 반영한다 → 과장 금지(schemas.MVP_DISCLAIMER).
"""
from __future__ import annotations

import logging

from app import miri_credit_bridge as mc
from app.improve.datasource import DataSource
from app.improve.retrain import _clean
from app.improve.schemas import SnapshotComparison, SnapshotSlice

logger = logging.getLogger("miri.improve.compare")


def _auc12(result: dict) -> float | None:
    return _clean(result["horizons"]["12m"].get("auc"))


def compare_accumulation(
    source: DataSource, *, n_folds: int = 3, sample_n: int | None = None
) -> SnapshotComparison:
    """t0=과거 절반 / t1=전체로 각각 재학습 → 12m AUC 비교(메커니즘 시연)."""
    df = source.load_training_frame(sample_n=sample_n)
    n = len(df)
    half = max(1, n // 2)
    df_t0 = df.iloc[:half].reset_index(drop=True)     # 과거 누적분(데이터 적음)
    logger.info("스냅샷 비교: t0=%d행 / t1=%d행 · folds=%d", half, n, n_folds)

    res0 = mc.model.train(df_t0, n_folds=n_folds)
    res1 = mc.model.train(df, n_folds=n_folds)
    auc0, auc1 = _auc12(res0), _auc12(res1)
    delta = round(auc1 - auc0, 6) if (auc0 is not None and auc1 is not None) else None

    return SnapshotComparison(
        method=(
            "데이터 누적 시뮬레이션: t0(과거 누적분 절반)과 t1(전체 누적분)을 동일 파이프라인으로 "
            "학습해 12개월 AUC를 비교한다. 데이터가 쌓이며 재학습이 도는 메커니즘을 시연한다."
        ),
        t0=SnapshotSlice(label="t0 · 과거 누적분(절반)", nSamples=half, auc12m=auc0),
        t1=SnapshotSlice(label="t1 · 전체 누적분", nSamples=n, auc12m=auc1),
        deltaAuc12m=delta,
        limitation=(
            "이 AUC 차이는 주로 표본 수 차이를 반영한다 — 개입 효과(인과)나 시간경과·실 부실라벨 "
            "누적과는 무관하다. 인과 개선 실증은 본선 실데이터 과제이며, 개입 전후 추적(검증)은 "
            "STAGE 4 인과분리(ITS)가 별도로 담당한다."
        ),
    )
