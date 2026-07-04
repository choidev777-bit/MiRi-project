"""챗봇 멀티턴 대화 이력 저장소 (STAGE 3 · 멀티턴).

pydantic-ai `message_history` 왕복을 SQLite로 영속화한다(공식 chat-app 패턴). 한 턴 = 한 행
(`result.new_messages_json()` 원본 bytes). 로드 시 최근 N턴만 잘라 비용·PII를 바운드한다.

정보차단벽 정합: 저장 대상은 answer_question이 누수검증을 통과시킨 '클린 턴'만이다(누수·예외 턴은
호출부가 저장을 건너뛴다). 저장소 오류는 대화를 막지 않는다 — 실패 시 빈 이력으로 강등하고 로깅만.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone

from pydantic_ai.messages import ModelMessagesTypeAdapter

from app.db.database import get_connection

logger = logging.getLogger("miri.agent.chat_store")

_KEEP_LAST_TURNS = 6   # 최근 N턴(한 턴=한 행)만 message_history로 주입 — 비용·PII 바운드.


def load_chat_history(session_id: str | None, borrower_id: str | None = None,
                      *, keep_last_turns: int = _KEEP_LAST_TURNS) -> list:
    """session_id의 직전 대화를 ModelMessage 리스트로 복원(최근 keep_last_turns 턴).

    borrower_id를 주면 그 차주 행만 로드(교차 차주 이력 혼입 차단). keep_last_turns=0이면 전체.
    저장소·역직렬화 오류는 빈 이력으로 강등한다(대화는 계속돼야 함). 손상 행은 건너뛴다.
    """
    if not session_id:
        return []
    try:
        conn = get_connection()
        try:
            if borrower_id is None:
                rows = conn.execute(
                    "SELECT messages_json FROM chat_messages "
                    "WHERE session_id = ? ORDER BY id", (session_id,)).fetchall()
            else:
                rows = conn.execute(
                    "SELECT messages_json FROM chat_messages "
                    "WHERE session_id = ? AND borrower_id = ? ORDER BY id",
                    (session_id, borrower_id)).fetchall()
        finally:
            conn.close()
    except Exception:  # noqa: BLE001 — 저장소 오류는 이력 없이 진행(대화 비차단)
        logger.exception("chat_history 로드 실패 → 빈 이력으로 진행(session=%s)", session_id)
        return []

    if keep_last_turns and len(rows) > keep_last_turns:
        rows = rows[-keep_last_turns:]
    messages: list = []
    for r in rows:
        try:
            messages.extend(ModelMessagesTypeAdapter.validate_json(r["messages_json"]))
        except Exception:  # noqa: BLE001 — 손상 엔트리는 건너뜀(비치명)
            logger.warning("chat_history 손상 엔트리 건너뜀(session=%s)", session_id)
    return messages


def append_chat_history(session_id: str | None, borrower_id: str | None,
                        messages_json) -> None:
    """한 턴 메시지(new_messages_json 원본 bytes/str)를 저장. 실패는 로깅만(응답은 이미 나감)."""
    if not session_id or not messages_json:
        return
    blob = (messages_json.decode("utf-8")
            if isinstance(messages_json, (bytes, bytearray)) else str(messages_json))
    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        conn = get_connection()
        try:
            conn.execute(
                "INSERT INTO chat_messages(session_id, borrower_id, messages_json, created_at) "
                "VALUES (?, ?, ?, ?)", (session_id, borrower_id, blob, now_iso))
            conn.commit()
        finally:
            conn.close()
    except Exception:  # noqa: BLE001 — 저장 실패해도 대화는 계속(응답 이미 반환)
        logger.exception("chat_history 저장 실패(session=%s)", session_id)
