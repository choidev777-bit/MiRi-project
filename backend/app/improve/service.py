"""개선 서비스 (STAGE 5) — 모델 카드·재학습·비교를 묶고 이력(model_runs)·관측(Logfire)에 연결.

연결점(로드맵 STAGE 5):
  · 모델 카드 = manifest.json(검증뷰 ⑦ kpi.auc와 **동일 원천**) → AUC 전후 비교의 기준선.
  · 재학습 1회 = model_runs 1행(배관의 '배관' 증거) + Logfire span(AUC 자동 계측).
  · 저장(save=True) 시 별도 디렉터리 → 검증뷰가 읽는 manifest를 깨지 않음(데모 안전).

⚠️ 비과장: 결과엔 항상 disclaimer. 합성 스냅샷 재학습은 '구조 시연'이지 개선 실증이 아니다.
"""
from __future__ import annotations

import contextlib
import json
import logging
import sqlite3

from app import config
from app import miri_credit_bridge as mc
from app.db.database import get_connection
from app.improve.compare import compare_accumulation
from app.improve.datasource import FrameSource, get_source
from app.improve.retrain import retrain
from app.improve.schemas import (
    GatedRetrainResult,
    HorizonMetric,
    ImproveStatus,
    ModelCard,
    ModelRun,
    RetrainResult,
    SeamStatus,
    SnapshotComparison,
)

logger = logging.getLogger("miri.improve.service")


@contextlib.contextmanager
def _span(name: str, **attrs):
    """Logfire span(있으면) / nullcontext(없으면). 관측 부재가 흐름을 막지 않음(degrade).

    ★ 가드는 'logfire 진입'에만 건다. 본문(yield 이후) 예외는 절대 삼키지 않는다 — 컨텍스트는
    정확히 1개만 진입하고 1회만 yield해야 한다(이중 yield 시 본문 예외가 RuntimeError로 가려짐).
    """
    cm = contextlib.nullcontext()
    try:
        import logfire

        cm = logfire.span(name, **attrs)
    except Exception:  # noqa: BLE001 — logfire 부재/셋업 오류만 degrade(본문 예외는 그대로 전파)
        cm = contextlib.nullcontext()
    with cm as s:
        yield s


# ── 모델 카드(현재 상주 모델) ─────────────────────────────────────────
def model_card() -> ModelCard:
    """manifest.json → 모델 카드. 검증뷰 kpi.auc와 동일 원천(12m AUC)."""
    try:
        m = json.loads(config.MODEL_MANIFEST_JSON.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001 — manifest 부재도 비치명
        logger.warning("manifest 로드 실패: %s", e)
        return ModelCard(version="unknown", dataSource=config.IMPROVE_DATA_SOURCE)

    metrics = {
        h: HorizonMetric(auc=_round(v.get("auc")), ap=_round(v.get("ap")))
        for h, v in (m.get("metrics") or {}).items()
    }
    return ModelCard(
        version=m.get("created_at", "unknown"),
        trainedAt=m.get("created_at"),
        dataSource=config.IMPROVE_DATA_SOURCE,
        nFeatures=len(m.get("feature_cols", [])) or None,
        metrics=metrics,
        auc12m=metrics["12m"].auc if "12m" in metrics else None,
        lightgbmVersion=m.get("lightgbm_version"),
    )


def _round(v):
    try:
        return round(float(v), 6)
    except (TypeError, ValueError):
        return None


def seam_status() -> SeamStatus:
    src = get_source()
    desc = (
        "예선 고정 스냅샷(이재용 학습 CSV). 본선엔 RealDataConnector로 교체 — retrain/compare 무수정."
        if src.name == "fixed"
        else "본선 실데이터 커넥터(미구현 stub). 동일 스키마 구현 시 배관 자동 동작."
    )
    return SeamStatus(source=src.name, available=src.available(), description=desc)


# ── 재학습 이력(model_runs) ───────────────────────────────────────────
def _record_run(result: RetrainResult, note: str | None = None) -> None:
    conn = get_connection()
    try:
        conn.execute(
            """INSERT OR REPLACE INTO model_runs
                 (run_id, created_at, data_source, n_samples, n_folds,
                  auc_3m, auc_6m, auc_12m, saved_to, note)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (
                result.runId, result.createdAt, result.dataSource, result.nSamples,
                result.nFolds,
                result.metrics.get("3m").auc if "3m" in result.metrics else None,
                result.metrics.get("6m").auc if "6m" in result.metrics else None,
                result.auc12m, result.savedTo, note,
            ),
        )
        conn.commit()
    except Exception as e:  # noqa: BLE001 — 이력 기록 실패 비치명
        logger.warning("model_runs 기록 실패(흐름은 계속): %s", e)
    finally:
        conn.close()


def recent_runs(limit: int = 10) -> list[ModelRun]:
    conn = get_connection()
    try:
        cur = conn.execute(
            """SELECT run_id, created_at, data_source, n_samples, n_folds, auc_12m, saved_to, note
                 FROM model_runs ORDER BY created_at DESC LIMIT ?""",
            (limit,),
        )
        rows = cur.fetchall()
    except sqlite3.Error:
        rows = []
    finally:
        conn.close()
    return [
        ModelRun(
            runId=r["run_id"], createdAt=r["created_at"], dataSource=r["data_source"],
            nSamples=r["n_samples"], nFolds=r["n_folds"], auc12m=r["auc_12m"],
            savedTo=r["saved_to"], note=r["note"],
        )
        for r in rows
    ]


# ── 오케스트레이션 ────────────────────────────────────────────────────
def run_retrain(
    *, n_folds: int | None = None, sample_n: int | None = None,
    save: bool = False, source_name: str | None = None,
) -> RetrainResult:
    """seam 재학습 + 이력 기록 + Logfire 계측. 기본 dry-run(상주 모델 보존)."""
    source = get_source(source_name)
    with _span("miri.improve.retrain", data_source=source.name, save=save):
        result = retrain(source, n_folds=n_folds, sample_n=sample_n, save=save)
    _record_run(result, note="dry-run" if result.dryRun else "saved")
    logger.info("재학습 완료: run=%s · 12m AUC=%s · saved=%s",
                result.runId, result.auc12m, result.savedTo)
    return result


def run_gated_retrain(
    *, n_folds: int | None = None, sample_n: int | None = None,
    promote: bool = False, source_name: str | None = None,
) -> GatedRetrainResult:
    """검증 게이트 재학습(개선루프 1 ②): 홀드아웃 분리 → 재학습 → 4과목 판정 → 승격.

    흐름(전부 이재용 모듈 wrap — 점수·게이트 로직 재구현 0):
      1) seam에서 프레임 로드(real이면 label_store 성숙분 + 개입 마스킹이 이미 적용됨)
      2) 홀드아웃(IMPROVE_GATE_EVAL_FRAC, seed 42) 분리 — 학습에 안 쓴 데이터로 판정
      3) 나머지로 재학습 → 후보 아티팩트 저장(IMPROVE_GATE_CANDIDATE_OUT)
      4) mc.model_gate.evaluate_gate(후보 vs 상주 model_latest) 4과목 판정
      5) 통과 + promote=True 일 때만 mc.model_gate.promote(원자 교체 + *_prev 백업)
    ⚠️ 승격 시 상주 ScoreService는 재기동/리로드 후 새 모델을 읽는다(메모리 상주 1회 로드 설계).
    이력은 model_runs에 gate 판정 note와 함께 기록(감사 추적).
    """
    source = get_source(source_name)
    with _span("miri.improve.gated_retrain", data_source=source.name, promote=promote):
        frame = source.load_training_frame(sample_n=sample_n)
        eval_df = frame.sample(frac=config.IMPROVE_GATE_EVAL_FRAC, random_state=42)
        train_df = frame.drop(eval_df.index).reset_index(drop=True)
        eval_df = eval_df.reset_index(drop=True)

        result = retrain(
            FrameSource(train_df, name=source.name),
            n_folds=n_folds, save=True, out_dir=config.IMPROVE_GATE_CANDIDATE_OUT,
        )
        report = mc.model_gate.evaluate_gate(
            config.IMPROVE_GATE_CANDIDATE_OUT, config.ARTIFACTS_DIR, eval_df,
        )
        promoted = False
        if report.passed and promote:
            mc.model_gate.promote(config.IMPROVE_GATE_CANDIDATE_OUT, config.ARTIFACTS_DIR)
            promoted = True

    note = f"gate={'pass' if report.passed else 'fail'}" + (" · promoted" if promoted else "")
    _record_run(result, note=note)
    logger.info("게이트 재학습: run=%s · 판정=%s · promoted=%s",
                result.runId, report.passed, promoted)
    return GatedRetrainResult(retrain=result, gate=report.model_dump(), promoted=promoted)


def run_compare(*, n_folds: int = 3, sample_n: int | None = None,
                source_name: str | None = None) -> SnapshotComparison:
    """t0 vs t1 메커니즘 시연(인과 아님). 무거우니 on-demand 버튼용."""
    source = get_source(source_name)
    with _span("miri.improve.compare", data_source=source.name, n_folds=n_folds):
        return compare_accumulation(source, n_folds=n_folds, sample_n=sample_n)


def improve_status() -> ImproveStatus:
    """개선 탭 종합(모델 카드 + seam + 최근 이력)."""
    return ImproveStatus(modelCard=model_card(), seam=seam_status(), recentRuns=recent_runs())
