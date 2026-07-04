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
