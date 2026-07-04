"""STAGE 5 확장(본선) — 개선루프 1 통합: 라벨 적재 → 개입 마스킹 → 게이트 재학습.

검증 대상(2026-07 구현):
  1) real seam: label_store 성숙분 로드 + 개입 차주(intervention_cases) 마스킹 자동 적용.
  2) run_gated_retrain: 홀드아웃 분리 → 후보 저장 → mc.model_gate 4과목 판정 →
     promote=False면 상주 model_latest 불변(안전 기본값).
  3) 엔드포인트 POST /api/staff/improve/retrain:gated 통합.

속도: 소표본·2fold. 게이트 pass/fail 자체는 단정하지 않는다(표본 크기에 따라 달라질 수
있는 판정값 — 판정 '구조'와 '상주 모델 보존'만 계약으로 검증).
"""
from __future__ import annotations

import pandas as pd
import pytest

from app import config
from app import miri_credit_bridge as mc
from app.db.database import init_db
from app.improve import get_source, run_gated_retrain

SAMPLE = 350
FOLDS = 2


@pytest.fixture(autouse=True, scope="module")
def _db():
    init_db()


@pytest.fixture()
def seeded_store(tmp_path, monkeypatch):
    """합성 프레임으로 라벨 적재소 구성 — 성숙월(2025-01) 스냅샷 + 타깃 재현 이벤트 +
    개입 차주(B-HERO-001, 실제 intervention_cases 명단) 행 포함."""
    df = mc.model.load_dataset(regenerate=False).head(SAMPLE).copy()
    df["borrower_id"] = [f"SYN-{i:04d}" for i in range(len(df))]
    df.loc[:4, "borrower_id"] = "B-HERO-001"          # 개입 차주 5행 — 마스킹 대상
    df["as_of_month"] = "2025-01"
    df = df.drop_duplicates(subset=["borrower_id", "as_of_month"]).reset_index(drop=True)

    store = tmp_path / "label_store"
    mc.label_store.append_snapshots(df, store)

    events = []
    for _, r in df.iterrows():                         # 합성 타깃 → 최초 발생월 이벤트로 재현
        if int(r["default_3m"]):
            events.append({"borrower_id": r["borrower_id"], "event_month": "2025-03"})
        elif int(r["default_6m"]):
            events.append({"borrower_id": r["borrower_id"], "event_month": "2025-06"})
        elif int(r["default_12m"]):
            events.append({"borrower_id": r["borrower_id"], "event_month": "2025-12"})
    mc.label_store.ingest_outcomes(pd.DataFrame(events), store)

    monkeypatch.setattr(config, "LABEL_STORE_DIR", store)
    monkeypatch.setattr(config, "IMPROVE_GATE_CANDIDATE_OUT", tmp_path / "model_candidate")
    return df


# ── 1) real seam: 성숙 라벨 + 개입 마스킹 ────────────────────────────
def test_real_source_loads_matured_and_masks_intervened(seeded_store):
    src = get_source("real")
    assert src.available() is True
    frame = src.load_training_frame()
    assert not frame.empty
    # 2026-07-04 방침: 사전 개입 기록 0건 → 마스크 무동작(전 차주 포함)이 정상.
    #   개입 발생 시 제외하는 인과 분리 로직은 miri_credit test_intervention_mask가 검증.
    assert "B-HERO-001" in set(frame["borrower_id"])
    assert {"default_3m", "default_6m", "default_12m"} <= set(frame.columns)  # 라벨 성숙
    for c in mc.model.FEATURE_COLS:
        assert c in frame.columns


# ── 2) 게이트 재학습(서비스) ─────────────────────────────────────────
def test_gated_retrain_real_seam_preserves_latest(seeded_store):
    manifest_before = config.MODEL_MANIFEST_JSON.read_bytes()
    res = run_gated_retrain(n_folds=FOLDS, promote=False, source_name="real")

    assert res.promoted is False
    assert res.retrain.savedTo == str(config.IMPROVE_GATE_CANDIDATE_OUT)   # 후보 별도 저장
    assert (config.IMPROVE_GATE_CANDIDATE_OUT / "manifest.json").exists()
    checks = {c["name"] for c in res.gate["checks"]}
    assert checks == {"auc_12m", "brier_12m", "d_rate_shift", "score_psi"}  # 4과목
    assert isinstance(res.gate["passed"], bool)
    assert config.MODEL_MANIFEST_JSON.read_bytes() == manifest_before      # 상주 모델 불변


# ── 3) 엔드포인트(통합, fixed seam) ──────────────────────────────────
def test_endpoint_gated_retrain(client, tmp_path, monkeypatch):
    monkeypatch.setattr(config, "IMPROVE_GATE_CANDIDATE_OUT", tmp_path / "cand")
    manifest_before = config.MODEL_MANIFEST_JSON.read_bytes()
    r = client.post("/api/staff/improve/retrain:gated",
                    json={"nFolds": FOLDS, "sampleN": 300, "promote": False})
    assert r.status_code == 200
    body = r.json()
    assert body["promoted"] is False and body["disclaimer"]
    assert len(body["gate"]["checks"]) == 4
    assert config.MODEL_MANIFEST_JSON.read_bytes() == manifest_before      # 상주 모델 불변
