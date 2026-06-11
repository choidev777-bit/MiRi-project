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
