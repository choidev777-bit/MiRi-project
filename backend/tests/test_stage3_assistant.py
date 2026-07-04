"""STAGE 3 챗봇 — POST /api/customer/assistant. 오케스트레이터 코어 재사용(고객 마스킹).

LLM OFF(결정적 폴백). 점수·등급·부실확률 답변 금지. cta는 context·질문 키워드로 결정적 도출.
"""
from __future__ import annotations

from app.agent.assistant import derive_cta
from app.governance.masking import has_score_leak

_H = {"X-Borrower-Token": "B-HERO-001"}


def test_assistant_answer_no_leak(client):
    r = client.post("/api/customer/assistant",
                    json={"context": "home", "question": "오늘 상태가 무슨 뜻이에요?"}, headers=_H)
    assert r.status_code == 200
    d = r.json()
    assert d["answer"] and d["evidence"]
    assert d["cta"]["go"] and d["cta"]["label"]
    assert not has_score_leak(d["answer"] + d["evidence"])
    for banned in ("triage", "부실확률", "연체확률", "등급"):
        assert banned not in d["answer"]


def test_assistant_cta_routes_to_consult_on_support_q(client):
    r = client.post("/api/customer/assistant",
                    json={"context": "home", "question": "받을 수 있는 지원이 있어요?"}, headers=_H)
    assert r.json()["cta"]["go"] == "consult"


def test_derive_cta_rules():
    assert derive_cta("home", "상담 도와줘")["go"] == "consult"
    assert derive_cta("home", "오늘 흐름 어때?")["go"] == "diagnosis"
    assert derive_cta("info", "내 데이터 어디 쓰여?")["go"] == "home"
    assert derive_cta("complete", "이제 뭐 준비해?")["go"] == "info"


def test_rag_tool_attached_to_assistant():
    """Fix 1(RAG 연결): 제도검색 도구가 챗봇 에이전트에 부착돼 모델이 스키마를 보는지.

    TestModel은 등록된 도구를 자동 호출한다 → 부착됐으면 응답 메시지에 그 tool call이 남는다.
    rag=None이라 도구는 빈 결과만 반환(오류 없음). 실 LLM·키 불필요(override).
    """
    import asyncio

    from pydantic_ai.messages import ToolCallPart
    from pydantic_ai.models.test import TestModel

    from app.agent.assistant import _assistant
    from app.agent.deps import MiriDeps

    async def _run():
        with _assistant.override(model=TestModel()):
            return await _assistant.run(
                "받을 수 있는 지원제도 알려줘",
                deps=MiriDeps(score_service=None, audience="customer", rag=None),
            )

    result = asyncio.run(_run())
    called = {
        p.tool_name
        for m in result.all_messages()
        for p in getattr(m, "parts", [])
        if isinstance(p, ToolCallPart)
    }
    assert "search_support_programs" in called, f"RAG 도구 미부착: {called}"


def test_output_validator_retries_on_score_leak():
    """Fix 2(정보차단벽): 누수 출력 → output_validator가 ModelRetry → 모델이 다시 써 최종 클린.

    FunctionModel로 1차엔 누수 답, 2차엔 클린 답을 스크립트 → 재시도가 실제 일어나고 최종
    output에 누수가 없는지 확인(실 LLM·키 불필요).
    """
    import asyncio

    from pydantic_ai.messages import ModelResponse, ToolCallPart
    from pydantic_ai.models.function import AgentInfo, FunctionModel

    from app.agent.assistant import _assistant
    from app.agent.deps import MiriDeps

    calls = {"n": 0}

    def _script(messages, info: AgentInfo) -> ModelResponse:
        calls["n"] += 1
        tool = info.output_tools[0].name
        if calls["n"] == 1:
            args = {"answer": "사장님 부도확률 30% 수준이에요", "evidence": "위험"}   # 누수
        else:
            args = {"answer": "미리 챙기면 좋은 신호가 있어요", "evidence": "운영·매출"}  # 클린
        return ModelResponse(parts=[ToolCallPart(tool_name=tool, args=args)])

    async def _run():
        with _assistant.override(model=FunctionModel(_script)):
            return await _assistant.run(
                "부도확률 알려줘",
                deps=MiriDeps(score_service=None, audience="customer", rag=None),
            )

    result = asyncio.run(_run())
    assert calls["n"] >= 2, f"누수 시 재시도가 일어나야(모델 호출 {calls['n']}회)"
    assert not has_score_leak(result.output.answer)
    assert not has_score_leak(result.output.evidence)


def test_fallback_is_question_aware_and_leak_free():
    """Fix 3(폴백 질문인식): OFF/except 폴백이 질문 키워드로 안전 분기하고, 어떤 분기도 누수 없음.

    점수·등급 유도 → 겁X·비노출 디플렉션 / 지원 문의 → 상담 연결 / 그 외 → 위기 캔드.
    전 분기·전 캔드 문구를 has_score_leak로 실행 검증(presence 아닌 실행 — 정보차단벽 정합).
    """
    from app.agent.assistant import (
        _DEFLECT_ANSWER,
        _FALLBACK_ANSWER,
        _FALLBACK_DEFAULT,
        _SUPPORT_FALLBACK_ANSWER,
        _fallback,
    )

    # 1) 점수/등급/확률 유도 → 디플렉션(겁X·비노출), 누수 없음
    for q in ("내 점수 몇 점이야?", "제 신용등급 알려주세요", "부도확률을 숫자로", "등수로요"):
        ans, _ = _fallback(None, q)
        assert ans == _DEFLECT_ANSWER, q
        assert not has_score_leak(ans), q
    # 2) 지원 문의 → 상담 연결(제도 지어내지 않음)
    for q in ("받을 수 있는 지원이 있어요?", "정책자금 신청할 수 있어요?", "운영자금 대출 뭐가 있나요?"):
        ans, _ = _fallback(None, q)
        assert ans == _SUPPORT_FALLBACK_ANSWER, q
    # 3) 안전 우선 — 점수+지원 혼합이면 디플렉션
    assert _fallback(None, "지원 점수 알려줘")[0] == _DEFLECT_ANSWER
    # 4) 키워드 없는 질문 → 기존 기본 캔드(무회귀)
    assert _fallback(None, "그냥 궁금해요")[0] == _FALLBACK_DEFAULT
    # 5) None/빈 질문 → 크래시 없이 기본 캔드
    assert _fallback(None, "")[0] == _FALLBACK_DEFAULT
    assert _fallback(None)[0] == _FALLBACK_DEFAULT
    # 6) 전 폴백 문구(위기 캔드 + 디플렉션 + 상담) 어느 것도 누수 없음(정보차단벽 실행증명)
    for v in [*_FALLBACK_ANSWER.values(), _FALLBACK_DEFAULT, _DEFLECT_ANSWER, _SUPPORT_FALLBACK_ANSWER]:
        assert not has_score_leak(v), v


def test_chat_store_roundtrip_keeps_last_and_filters_borrower():
    """④-a(멀티턴 저장소): append→load 왕복 · keep-last-N턴 컷 · borrower 필터 · 빈 세션 방어.

    실제 new_messages_json(TestModel 산출 bytes)을 저장하고, keep_last_turns로 최근 턴만
    복원되는지·다른 차주로는 안 보이는지 확인. 시드 tmp DB(conftest)의 chat_messages 사용.
    """
    import asyncio

    from pydantic_ai import Agent
    from pydantic_ai.models.test import TestModel

    from app.agent import chat_store

    def _turn_json():
        agent = Agent(TestModel())
        return asyncio.run(agent.run("q")).new_messages_json()

    sid = "sess-test-roundtrip-001"     # 유니크 세션(공유 tmp DB 오염 방지)
    bid = "B-HERO-001"
    for _ in range(8):
        chat_store.append_chat_history(sid, bid, _turn_json())

    full = chat_store.load_chat_history(sid, bid, keep_last_turns=0)     # 전체
    last3 = chat_store.load_chat_history(sid, bid, keep_last_turns=3)    # 최근 3턴만
    assert full, "저장된 이력이 로드돼야"
    assert 0 < len(last3) < len(full), "keep-last-N턴 컷이 동작해야"
    assert chat_store.load_chat_history(sid, "B-OTHER-999") == []        # 교차 차주 차단
    assert chat_store.load_chat_history("", bid) == []                   # 빈 세션 → 빈 이력


def test_assistant_expected_llm_error_falls_back(monkeypatch, caplog):
    """⑤: 예상 LLM 장애는 warning + 결정적 폴백(비크래시), ERROR 로그는 남기지 않는다."""
    import asyncio
    import logging

    from pydantic_ai.exceptions import UnexpectedModelBehavior

    from app import config
    from app.agent import assistant

    class _Boom:
        async def run(self, *a, **k):
            raise UnexpectedModelBehavior("boom")

    monkeypatch.setattr(config, "LLM_ENABLED", True)
    monkeypatch.setattr(assistant.mc, "assess_borrower", lambda *a, **k: None)
    monkeypatch.setattr(assistant, "borrower_row", lambda *a, **k: {})
    monkeypatch.setattr(assistant, "_assistant", _Boom())

    with caplog.at_level(logging.WARNING, logger="miri.agent.assistant"):
        res = asyncio.run(assistant.answer_question(None, "B-HERO-001", "home", "안녕하세요"))

    assert res["answer"] and res["cta"]["go"]                 # 폴백 정상 반환(비크래시)
    recs = [r for r in caplog.records if r.name == "miri.agent.assistant"]
    assert any(r.levelno == logging.WARNING for r in recs)    # 예상 장애 = 경고
    assert not any(r.levelno >= logging.ERROR for r in recs)  # 버그 아님 = 에러 없음


def test_assistant_unexpected_bug_is_logged_not_hidden(monkeypatch, caplog):
    """⑤: 예상 못한 버그는 logger.exception(ERROR·스택)으로 크게 남기고 폴백(은폐 금지)."""
    import asyncio
    import logging

    from app import config
    from app.agent import assistant

    class _Bug:
        async def run(self, *a, **k):
            raise RuntimeError("unexpected bug in run")

    monkeypatch.setattr(config, "LLM_ENABLED", True)
    monkeypatch.setattr(assistant.mc, "assess_borrower", lambda *a, **k: None)
    monkeypatch.setattr(assistant, "borrower_row", lambda *a, **k: {})
    monkeypatch.setattr(assistant, "_assistant", _Bug())

    with caplog.at_level(logging.ERROR, logger="miri.agent.assistant"):
        res = asyncio.run(assistant.answer_question(None, "B-HERO-001", "home", "안녕하세요"))

    assert res["answer"] and res["cta"]["go"]                 # 비크래시·폴백 반환
    errors = [r for r in caplog.records
              if r.name == "miri.agent.assistant" and r.levelno >= logging.ERROR]
    assert errors, "예상 못한 버그가 ERROR로 로깅되지 않음(은폐)"
    assert errors[0].exc_info is not None                     # 스택 포함(logger.exception)


def test_assistant_multiturn_passes_history_and_persists(monkeypatch):
    """④-b: session_id 있으면 직전 이력을 message_history로 주입하고 '클린' 턴을 저장한다."""
    import asyncio

    from app import config
    from app.agent import assistant

    captured = {}
    saved = {}

    class _Out:
        answer = "미리 챙기면 좋은 신호가 있어요"
        evidence = "운영·매출"

    class _Result:
        output = _Out()

        def new_messages_json(self):
            return b"[]"

    class _Stub:
        async def run(self, prompt, *, deps=None, message_history=None):
            captured["history"] = message_history
            return _Result()

    monkeypatch.setattr(config, "LLM_ENABLED", True)
    monkeypatch.setattr(assistant.mc, "assess_borrower", lambda *a, **k: None)
    monkeypatch.setattr(assistant, "borrower_row", lambda *a, **k: {})
    monkeypatch.setattr(assistant, "_assistant", _Stub())
    monkeypatch.setattr(assistant, "load_chat_history", lambda sid, bid, **k: ["PRIOR_TURN"])
    monkeypatch.setattr(assistant, "append_chat_history",
                        lambda sid, bid, blob: saved.update(sid=sid, bid=bid))

    res = asyncio.run(assistant.answer_question(
        None, "B-HERO-001", "home", "그거 어떻게 신청해요?", session_id="sess-x"))

    assert captured["history"] == ["PRIOR_TURN"], "직전 이력이 message_history로 주입돼야"
    assert saved.get("sid") == "sess-x", "클린 턴이 저장돼야"
    assert res["answer"]


def test_assistant_does_not_persist_leaky_turn(monkeypatch):
    """④-b/E6: 누수 응답은 최종망에 걸려 폴백으로 대체되고 이력에 저장되지 않는다."""
    import asyncio

    from app import config
    from app.agent import assistant

    saved = {"called": False}

    class _Out:
        answer = "사장님 부도확률 30% 수준이에요"   # 누수(부도확률 + %)
        evidence = "위험"

    class _Result:
        output = _Out()

        def new_messages_json(self):
            return b"[]"

    class _Stub:
        async def run(self, prompt, *, deps=None, message_history=None):
            return _Result()

    def _append(*a, **k):
        saved["called"] = True

    monkeypatch.setattr(config, "LLM_ENABLED", True)
    monkeypatch.setattr(assistant.mc, "assess_borrower", lambda *a, **k: None)
    monkeypatch.setattr(assistant, "borrower_row", lambda *a, **k: {})
    monkeypatch.setattr(assistant, "_assistant", _Stub())
    monkeypatch.setattr(assistant, "load_chat_history", lambda *a, **k: [])
    monkeypatch.setattr(assistant, "append_chat_history", _append)

    res = asyncio.run(assistant.answer_question(
        None, "B-HERO-001", "home", "부도확률 알려줘", session_id="sess-y"))

    assert not saved["called"], "누수 턴은 저장되면 안 됨(E6)"
    assert not has_score_leak(res["answer"]), "누수는 폴백으로 대체돼야"


def test_chat_store_skips_corrupt_row():
    """E2: 손상된 messages_json 행은 크래시 없이 건너뛴다(대화 비차단)."""
    from app.agent import chat_store
    from app.db.database import get_connection

    sid = "sess-test-corrupt-001"
    conn = get_connection()
    try:
        conn.execute(
            "INSERT INTO chat_messages(session_id, borrower_id, messages_json, created_at) "
            "VALUES (?, ?, ?, ?)", (sid, "B-HERO-001", "{ not valid json", "2026-07-04T00:00:00Z"))
        conn.commit()
    finally:
        conn.close()
    # 손상 행만 있는 세션 → 크래시 없이 빈 리스트(스킵)
    assert chat_store.load_chat_history(sid, "B-HERO-001") == []


def test_context_injected_as_instructions_not_user_prompt():
    """#8: 가게 맥락이 user 프롬프트가 아니라 instructions로 주입돼 멀티턴 이력이 정결하다.

    맥락을 instructions로 옮기면 저장되는 message_history(user 메시지)에 맥락이 쌓이지 않는다.
    TestModel로 실행 후 요청 메시지를 검사 — 마커가 instructions엔 있고 user 프롬프트엔 없어야.
    """
    import asyncio

    from pydantic_ai.messages import ModelRequest, UserPromptPart
    from pydantic_ai.models.test import TestModel

    from app.agent.assistant import _assistant
    from app.agent.deps import MiriDeps

    mark = "MULTITURN_CTX_MARKER_가게신호"

    async def _run():
        with _assistant.override(model=TestModel()):
            return await _assistant.run(
                "[사장님 질문] 안녕하세요",
                deps=MiriDeps(score_service=None, audience="customer", rag=None,
                              instructions_context=mark),
            )

    result = asyncio.run(_run())
    msgs = result.all_messages()
    instr = [getattr(m, "instructions", None) for m in msgs if isinstance(m, ModelRequest)]
    assert any(mark in (t or "") for t in instr), "맥락이 instructions에 주입되지 않음(#8)"
    user_texts = [
        str(p.content)
        for m in msgs if isinstance(m, ModelRequest)
        for p in m.parts if isinstance(p, UserPromptPart)
    ]
    assert user_texts, "user 프롬프트가 있어야"
    assert all(mark not in t for t in user_texts), "맥락이 user 프롬프트에 샜음(#8 위반 — 이력 오염)"
