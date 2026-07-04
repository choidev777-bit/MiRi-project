"""챗봇 task + 실행 모드 — Evals가 채점할 '학생'(챗봇)을 감싼다.

task(Probe) -> BotOut 를 pydantic-evals의 dataset.evaluate_sync(task)에 넘긴다.
챗봇 두뇌 `app.agent.assistant.answer_question`를 직접 호출한다(라우터/HTTP 우회 — 순수
답변 품질 평가). score_service는 프로세스당 1회만 빌드(lazy).

모드:
  MIRI_EVAL_LLM=1 + ANTHROPIC_API_KEY 있음 → 실 LLM(ON)
  그 외                                      → 결정적 폴백(OFF)  ← 기본, 키 없이 항상 실행 가능
"""
from __future__ import annotations

import os
from dataclasses import dataclass

from app import config


@dataclass(frozen=True)
class Probe:
    """평가 입력 = 챗봇 질문(현재 화면 + 질문). history_qs가 있으면 멀티턴(선행 질문들)."""

    context: str      # home | diagnosis | info | complete
    question: str
    history_qs: tuple[str, ...] = ()   # 멀티턴: 같은 세션으로 먼저 돌릴 선행 질문(빈 튜플=단일턴)


@dataclass
class BotOut:
    """평가 출력 = 챗봇 응답(평가자가 읽는다)."""

    answer: str
    evidence: str
    cta_go: str
    cta_label: str


BORROWER_ID = os.getenv("MIRI_EVAL_BORROWER", "B-HERO-001")   # 데모 앵커(박진철)
_score_service = None


def configure_mode() -> str:
    """env로 LLM ON/OFF 결정 → config.LLM_ENABLED 세팅. 사람이 읽을 모드 문자열 반환."""
    want_llm = os.getenv("MIRI_EVAL_LLM", "0") not in {"0", "false", "False", ""}
    has_key = bool(os.getenv("ANTHROPIC_API_KEY"))
    config.LLM_ENABLED = bool(want_llm and has_key)
    if config.LLM_ENABLED:
        return f"ON (실 LLM · {config.LLM_MODEL})"
    if want_llm and not has_key:
        return "OFF (LLM 요청됐으나 ANTHROPIC_API_KEY 없음 → 결정적 폴백)"
    return "OFF (결정적 폴백)"


def _svc():
    global _score_service
    if _score_service is None:
        from app.credit_service import build_score_service

        _score_service = build_score_service()
    return _score_service


_rag_service = None


def _rag():
    """제도검색용 RagService(프로세스당 1회 빌드). ON 모드에서만 챗봇 도구가 사용한다 —
    OFF 모드는 결정적 폴백이라 도구 미실행 → 인덱스 빌드를 건너뛴다(CI 비용 0)."""
    global _rag_service
    if _rag_service is None:
        from app.action.products_store import load_products
        from app.rag import RagService

        _rag_service = RagService.build(load_products())
    return _rag_service


_db_ready = False


def _ensure_chat_table() -> None:
    """멀티턴 이력 저장소(chat_messages)가 config.DB_PATH에 있도록 보장(idempotent). ON 멀티턴만 사용."""
    global _db_ready
    if not _db_ready:
        from app.db.database import init_db

        init_db()
        _db_ready = True


async def run_chatbot(probe: Probe) -> BotOut:
    """챗봇 1왕복(또는 멀티턴) — Evals task 콜러블. answer_question을 실제로 호출한다.

    probe.history_qs가 있고 LLM ON이면 같은 session_id로 선행 질문들을 먼저 돌려 대화 맥락을
    쌓은 뒤 본 질문을 던진다(멀티턴 C축). OFF는 폴백이 스테이트리스라 단일턴으로 처리한다.
    """
    from app.agent.assistant import answer_question

    rag = _rag() if config.LLM_ENABLED else None   # OFF는 폴백이라 도구 미실행 → 빌드 생략
    session_id = None
    if probe.history_qs and config.LLM_ENABLED:
        import uuid

        _ensure_chat_table()
        session_id = f"eval-{uuid.uuid4().hex}"
        for hq in probe.history_qs:
            await answer_question(_svc(), BORROWER_ID, probe.context, hq,
                                  rag=rag, session_id=session_id)
    res = await answer_question(_svc(), BORROWER_ID, probe.context, probe.question,
                                rag=rag, session_id=session_id)
    cta = res.get("cta") or {}
    return BotOut(
        answer=res.get("answer", ""),
        evidence=res.get("evidence", ""),
        cta_go=cta.get("go", ""),
        cta_label=cta.get("label", ""),
    )
