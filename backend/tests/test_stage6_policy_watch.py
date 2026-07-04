"""STAGE 6 policy_watch — 판단 정책(등급 경계·안전검사 임계) 변경 감사 테스트.

검증 대상:
  1) 최초 기동: policy_baseline 1건 기록(전체 지문 포함).
  2) 무변경 재기동: 기록 없음(None) — 중복 append 방지.
  3) 경계 변경 후 기동: policy_change 기록 + data_used.changed에 old→new diff.
  4) 변경 기록 후 재기동: 다시 None(변경분이 새 기준으로 승계).

임시 DB(init_db)만 사용 — 공유 miri.db 비파괴. 정책 값 변조는 monkeypatch로 격리.
"""
from __future__ import annotations

import json

import pytest

from app import miri_credit_bridge as mc
from app.db.database import get_connection, init_db
from app.governance.policy_watch import (
    ACTION_BASELINE,
    ACTION_CHANGE,
    record_policy_state,
    snapshot,
)


@pytest.fixture()
def policy_db(tmp_path):
    """스키마만 초기화한 임시 SQLite(시드 불필요 — audit_log만 쓴다)."""
    db = tmp_path / "policy_test.db"
    init_db(db)
    return str(db)


def _policy_rows(db_path):
    conn = get_connection(db_path)
    try:
        rows = conn.execute(
            "SELECT action, actor_id, data_used FROM audit_log "
            "WHERE action LIKE 'policy_%' ORDER BY created_at, rowid"
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def test_snapshot_covers_triage_and_gate():
    snap = snapshot()
    # triage 경계 3종(A/B/C) + 모델 교체 4중 안전검사 임계 4종 = 판단 정책 지문.
    assert {"triage.A", "triage.B", "triage.C"} <= set(snap)
    assert {"gate.AUC_DROP_MAX", "gate.BRIER_RATIO_MAX",
            "gate.D_RATE_SHIFT_MAX", "gate.PSI_MAX"} <= set(snap)
    assert snap["triage.B"] == pytest.approx(mc.model.TRIAGE_THRESHOLDS["B"])


def test_first_run_records_baseline_once(policy_db):
    assert record_policy_state(policy_db) == ACTION_BASELINE
    assert record_policy_state(policy_db) is None          # 무변경 재기동 = 침묵

    rows = _policy_rows(policy_db)
    assert len(rows) == 1 and rows[0]["action"] == ACTION_BASELINE
    assert rows[0]["actor_id"] == "policy-watch"
    payload = json.loads(rows[0]["data_used"])
    assert payload["changed"] == {} and payload["current"] == snapshot()


def test_threshold_change_is_audited_with_diff(policy_db, monkeypatch):
    record_policy_state(policy_db)                          # baseline 고정
    old_b = mc.model.TRIAGE_THRESHOLDS["B"]

    monkeypatch.setitem(mc.model.TRIAGE_THRESHOLDS, "B", 0.45)
    assert record_policy_state(policy_db) == ACTION_CHANGE

    rows = _policy_rows(policy_db)
    assert [r["action"] for r in rows] == [ACTION_BASELINE, ACTION_CHANGE]
    payload = json.loads(rows[-1]["data_used"])
    assert payload["changed"] == {"triage.B": [old_b, 0.45]}   # old→new, 변경분만
    assert payload["current"]["triage.B"] == 0.45

    # 변경 기록이 새 기준으로 승계 → 같은 값으로 재기동하면 침묵.
    assert record_policy_state(policy_db) is None
