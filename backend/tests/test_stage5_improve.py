"""STAGE 5(개선·★뼈대) 결정적 정합 테스트.

검증 대상(배관/seam 구조 — '개선 실증'이 아님, schemas.MVP_DISCLAIMER):
  1) 데이터소스 seam: fixed=사용가능 / real=NotImplemented(본선 stub).
  2) 재학습 wrap: model.train 호출 → AUC 산출, dry-run(상주 모델 보존), 비과장 고지 동반.
  3) 모델 카드: manifest.json(=검증뷰 kpi.auc 원천) 로드.
  4) 재학습 이력: model_runs 적재 → recent_runs 노출.
  5) t0 vs t1 메커니즘 비교(인과 아님 limitation 명시).
  6) 엔드포인트(status·retrain) 통합.

속도: 소표본(SAMPLE)·2fold로 실학습을 가볍게 돈다(점수로직 무수정 — n_folds는 학습 파라미터).
"""
from __future__ import annotations

import pytest

from app.db.database import init_db
from app.improve import get_source, run_compare, run_retrain
from app.improve.datasource import FixedSnapshotSource, RealDataConnectorSource
from app.improve.retrain import retrain
from app.improve.service import improve_status, model_card, recent_runs, seam_status

SAMPLE = 400
FOLDS = 2


@pytest.fixture(autouse=True, scope="module")
def _db():
    """model_runs 등 테이블 보장(idempotent)."""
    init_db()


# ── 1) seam ──────────────────────────────────────────────────────────
def test_fixed_source_available():
    src = get_source("fixed")
    assert isinstance(src, FixedSnapshotSource) and src.name == "fixed" and src.available()


def test_real_source_unavailable_without_store(tmp_path, monkeypatch):
    """본선 커넥터(2026-07 구현): 라벨 적재소가 비어 있으면 불가용 + 명확한 안내 에러."""
    from app import config

    monkeypatch.setattr(config, "LABEL_STORE_DIR", tmp_path / "no_store")
    src = get_source("real")
    assert isinstance(src, RealDataConnectorSource) and src.available() is False
    with pytest.raises(RuntimeError):
        src.load_training_frame()


def test_real_source_error_propagates_through_span(tmp_path, monkeypatch):
    """run_retrain(real)이 Logfire _span을 통과하며 적재소 부재 RuntimeError를 그대로 전파.

    회귀 방지: _span이 본문 예외를 삼키고 다른 RuntimeError로 가리던 이중-yield 버그를 잡는다."""
    from app import config

    monkeypatch.setattr(config, "LABEL_STORE_DIR", tmp_path / "no_store")
    with pytest.raises(RuntimeError, match="성숙|적재"):
        run_retrain(source_name="real", sample_n=10, n_folds=2)


# ── 2) 재학습 wrap (dry-run) ─────────────────────────────────────────
def test_retrain_returns_metrics_and_is_dry_run():
    res = retrain(FixedSnapshotSource(), n_folds=FOLDS, sample_n=SAMPLE, save=False)
    assert res.nSamples == SAMPLE and res.nFolds == FOLDS
    assert set(res.metrics) == {"3m", "6m", "12m"}
    assert isinstance(res.auc12m, float) and 0.0 <= res.auc12m <= 1.0
    assert res.dryRun is True and res.savedTo is None     # 상주 모델 보존
    assert res.disclaimer and "실증" in res.disclaimer     # 비과장 고지
    assert res.runId.startswith("RUN-")


# ── 3) 모델 카드(검증뷰 kpi.auc 원천) ────────────────────────────────
def test_model_card_from_manifest():
    card = model_card()
    assert card.auc12m is not None and 0.0 < card.auc12m < 1.0
    assert card.nFeatures and card.nFeatures > 20
    assert "12m" in card.metrics


def test_seam_status():
    s = seam_status()
    assert s.source == "fixed" and s.available is True


# ── 4) 재학습 이력 ───────────────────────────────────────────────────
def test_run_retrain_records_model_run():
    res = run_retrain(n_folds=FOLDS, sample_n=SAMPLE, save=False)
    runs = recent_runs(20)
    assert any(r.runId == res.runId for r in runs), "재학습 이력이 model_runs에 적재돼야"


def test_improve_status_structure():
    st = improve_status()
    assert st.modelCard.auc12m is not None
    assert st.seam.source in {"fixed", "real"}
    assert st.disclaimer


# ── 5) t0 vs t1 메커니즘 시연 ────────────────────────────────────────
def test_compare_is_mechanism_demo_not_proof():
    comp = run_compare(n_folds=FOLDS, sample_n=SAMPLE)
    assert comp.isMechanismDemo is True
    assert comp.t0.nSamples < comp.t1.nSamples            # t0=과거 절반 < t1=전체
    assert comp.limitation and ("인과" in comp.limitation or "표본" in comp.limitation)
    assert comp.disclaimer


# ── 6) 엔드포인트(통합) ──────────────────────────────────────────────
def test_endpoint_improve_status(client):
    r = client.get("/api/staff/improve/status")
    assert r.status_code == 200
    body = r.json()
    assert body["modelCard"]["auc12m"] is not None and body["seam"]["source"]


def test_endpoint_improve_retrain(client):
    r = client.post("/api/staff/improve/retrain", json={"nFolds": FOLDS, "sampleN": SAMPLE})
    assert r.status_code == 200
    body = r.json()
    assert body["dryRun"] is True and body["savedTo"] is None
    assert set(body["metrics"]) == {"3m", "6m", "12m"}
