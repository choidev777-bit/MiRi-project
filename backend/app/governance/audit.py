"""감사로그 writer/reader (STAGE 6) — append-only, 누가·언제·왜·무엇을.

방침(docs/ARCHITECTURE.md):
  · 모든 데이터 접근/도구 호출은 감사로그를 남긴다(audit_log 테이블, append-only).
  · **best-effort**: 감사 기록 실패가 본 흐름(판단·추천)을 막지 않는다(degrade 철학 — Logfire와 동일).
  · 시각은 KST(데이터 CSV가 +09:00). log_id는 uuid로 충돌 없이 생성(seed의 LOG-0001 순번과 무관).
"""
from __future__ import annotations

import logging
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone

from app.governance.schemas import AuditEntry

logger = logging.getLogger("miri.governance.audit")

KST = timezone(timedelta(hours=9))


def now_kst_iso() -> str:
    """KST ISO8601(초 단위). 감사로그·동의 updated_at 공통 시각원."""
    return datetime.now(KST).isoformat(timespec="seconds")


def write_audit(conn: sqlite3.Connection, entry: AuditEntry) -> str | None:
    """감사로그 1건 append. 성공 시 log_id, 실패 시 None(흐름 비차단)."""
    log_id = entry.log_id or f"LOG-{uuid.uuid4().hex[:12]}"
    created_at = entry.created_at or now_kst_iso()
    try:
        conn.execute(
            """INSERT INTO audit_log
                 (log_id, created_at, actor_role, actor_id, actor_name, borrower_id,
                  action, purpose, related_screen, validation_result, case_status, data_used)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                log_id, created_at, entry.actor_role, entry.actor_id, entry.actor_name,
                entry.borrower_id, entry.action, entry.purpose, entry.related_screen,
                entry.validation_result, entry.case_status, entry.data_used,
            ),
        )
        conn.commit()
        return log_id
    except Exception as e:  # noqa: BLE001 — 감사 실패는 비치명(경고만, 본 흐름 유지)
        logger.warning("감사로그 기록 실패(흐름은 계속): %s", e)
        return None


def read_audit(
    conn: sqlite3.Connection, borrower_id: str | None = None, *, limit: int = 50
) -> list[AuditEntry]:
    """감사로그 조회(최신순). borrower_id 지정 시 해당 차주분만."""
    if borrower_id:
        cur = conn.execute(
            """SELECT * FROM audit_log WHERE borrower_id = ?
                ORDER BY created_at DESC LIMIT ?""",
            (borrower_id, limit),
        )
    else:
        cur = conn.execute(
            "SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?", (limit,)
        )
    return [AuditEntry(**dict(r)) for r in cur.fetchall()]
