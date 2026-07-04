"""policy_watch — 판단 정책 파라미터 변경 감사 (STAGE 6 · 거버넌스_후속검토 §4 L1).

등급은 `모델 점수 × 사람의 경계값`의 합성이고, 경계값(triage 임계·모델 교체 4중 안전검사
임계)은 학습값이 아닌 **정책 파라미터**다. 값이 코드 상수(모델 동결 원칙)라 '바뀌는 순간'을
잡을 수 없으므로, 기동 시마다 현재 값의 지문을 감사로그의 마지막 policy 기록과 대조해
다르면 `policy_change` 1건을 append한다(최초 기동은 `policy_baseline`). 경계를 바꿔
배포하면 반드시 감사 흔적이 남는다 — "판단 규칙은 사람이 소유하고, 변경은 기록된다".

기록 형식(data_used, JSON):
  {"current": {전체 지문}, "changed": {"triage.B": [0.40, 0.45], ...}}   # baseline은 changed={}
  current를 매번 통째로 넣어 마지막 1행만 읽어도 직전 상태가 복원된다(diff 체인 추적 불필요).

best-effort: 실패해도 기동을 막지 않는다(audit.write_audit와 동일한 degrade 철학).
"""
from __future__ import annotations

import json
import logging
import sqlite3

from app import miri_credit_bridge as mc
from app.governance.audit import write_audit
from app.governance.schemas import AuditEntry

logger = logging.getLogger("miri.governance.policy")

ACTION_BASELINE = "policy_baseline"
ACTION_CHANGE = "policy_change"

# 모델 교체 4중 안전검사 임계(model_gate 정책 상수) — 이름만 나열, 값은 읽기 전용.
_GATE_PARAMS = ("AUC_DROP_MAX", "BRIER_RATIO_MAX", "D_RATE_SHIFT_MAX", "PSI_MAX")


def snapshot() -> dict[str, float]:
    """현재 판단 정책 지문 — triage 경계 3종 + 4중 안전검사 임계 4종 (읽기만, 모델 코드 불변)."""
    snap = {f"triage.{k}": float(v) for k, v in mc.model.TRIAGE_THRESHOLDS.items()}
    for name in _GATE_PARAMS:
        v = getattr(mc.model_gate, name, None)
        if v is not None:
            snap[f"gate.{name}"] = float(v)
    return snap


def _last_recorded(conn: sqlite3.Connection) -> dict | None:
    """감사로그의 마지막 policy 기록에서 당시 전체 지문(current)을 복원. 없으면 None."""
    # created_at은 초 단위라 같은 초 내 다건이 동률 → rowid(삽입 순서)로 최신을 확정.
    row = conn.execute(
        "SELECT data_used FROM audit_log WHERE action IN (?, ?) "
        "ORDER BY created_at DESC, rowid DESC LIMIT 1",
        (ACTION_BASELINE, ACTION_CHANGE),
    ).fetchone()
    if row is None or not row[0]:
        return None
    try:
        return json.loads(row[0]).get("current")
    except (json.JSONDecodeError, AttributeError):
        return None  # 손상 기록은 무시 → baseline 재기록으로 복구


def record_policy_state(db_path=None) -> str | None:
    """기동 훅: 정책 지문 대조 → 변경 시 감사 1건 append. 반환: 기록한 action(무변경 None).

    자기 연결을 열고 닫는다(GovernanceService와 동일 — app.state 상주와 무관하게 호출 가능).
    """
    from app import config
    from app.db.database import get_connection

    try:
        conn = get_connection(db_path or config.DB_PATH)
    except Exception as e:  # noqa: BLE001 — 감사 실패는 비치명(기동 계속)
        logger.warning("policy watch DB 연결 실패(기동 계속): %s", e)
        return None
    try:
        current = snapshot()
        last = _last_recorded(conn)

        if last is None:
            action, changed = ACTION_BASELINE, {}
        else:
            changed = {k: [last.get(k), v] for k, v in current.items() if last.get(k) != v}
            changed |= {k: [v, None] for k, v in last.items() if k not in current}
            if not changed:
                return None
            action = ACTION_CHANGE

        write_audit(conn, AuditEntry(
            actor_role="system", actor_id="policy-watch",
            action=action, purpose="판단 정책(등급 경계·모델 교체 안전검사 임계) 감사",
            validation_result=("baseline" if action == ACTION_BASELINE else "changed"),
            data_used=json.dumps({"current": current, "changed": changed}, ensure_ascii=False),
        ))
        if changed:
            logger.info("판단 정책 변경 감지 → 감사 기록: %s", sorted(changed))
        return action
    except Exception as e:  # noqa: BLE001
        logger.warning("policy watch 실패(기동 계속): %s", e)
        return None
    finally:
        conn.close()
