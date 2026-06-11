"""재학습 인터페이스 (STAGE 5) — `retrain(snapshot) → model + AUC`.

이재용 `model.train()`을 **wrap만** 한다(점수로직·피처셋 0줄 수정). 데이터는 seam(datasource)이
공급하고, 산출 AUC를 RetrainResult로 정규화한다. 저장(save=True)은 별도 디렉터리로 — 기본은
**dry-run**(model_latest 보존)이라 데모가 상주 모델을 깨지 않는다.

⚠️ 합성 스냅샷 재학습이므로 AUC는 메커니즘 시연값(비과장 — schemas.MVP_DISCLAIMER).
"""
from __future__ import annotations

import logging
import math
import uuid
from pathlib import Path

from app import config
from app import miri_credit_bridge as mc
from app.governance.audit import now_kst_iso
from app.improve.datasource import DataSource
from app.improve.schemas import HorizonMetric, RetrainResult

logger = logging.getLogger("miri.improve.retrain")


def _clean(v) -> float | None:
    """NaN/None → None, 그 외 round(6). train()은 단일클래스 fold에서 nan AUC를 낼 수 있음."""
    if v is None:
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) else round(f, 6)


def _metrics(result: dict) -> dict[str, HorizonMetric]:
    return {
        h: HorizonMetric(auc=_clean(hres.get("auc")), ap=_clean(hres.get("ap")))
        for h, hres in result["horizons"].items()
    }


def new_run_id() -> str:
    return f"RUN-{uuid.uuid4().hex[:10]}"


def retrain(
    source: DataSource, *, n_folds: int | None = None, sample_n: int | None = None,
    save: bool = False, out_dir=None, run_id: str | None = None,
) -> RetrainResult:
    """seam에서 스냅샷을 받아 멀티호라이즌 재학습 → AUC. save 시에만 아티팩트 저장."""
    folds = n_folds or config.IMPROVE_RETRAIN_FOLDS
    df = source.load_training_frame(sample_n=sample_n)
    logger.info("재학습 시작: source=%s · n=%d · folds=%d", source.name, len(df), folds)

    result = mc.model.train(df, n_folds=folds)        # ← wrap (점수로직 무수정)
    metrics = _metrics(result)

    saved_to = None
    if save:
        out = Path(out_dir or config.IMPROVE_ARTIFACTS_OUT)
        mc.persist.save_artifacts(result, out)         # ← wrap (저장도 이재용 persist 재사용)
        saved_to = str(out)
        logger.info("재학습 아티팩트 저장: %s", saved_to)

    return RetrainResult(
        runId=run_id or new_run_id(),
        createdAt=now_kst_iso(),
        dataSource=source.name,
        nSamples=len(df),
        nFolds=folds,
        metrics=metrics,
        auc12m=metrics["12m"].auc if "12m" in metrics else None,
        savedTo=saved_to,
        dryRun=not save,
    )
