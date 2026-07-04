"""RAG 이름 정확일치 pre-pass — '제도명 되묻기' 후속질문 회귀 고정.

배경(2026-07-05 사고): dense 임베딩이 '소상공인119Plus' 정확명 질의에서 일반어
('소상공인')에 지배돼 해당 문서가 top_k=3 밖(5~6위)으로 밀림 → 챗봇이 직전 턴에
자기가 추천한 제도를 '검색에 없다'고 부정. 이름 pre-pass가 이를 결정적으로 차단한다.
이름 매칭은 임베딩 백엔드와 무관하게 결정적이므로 lexical 강제(conftest)로 충분하다.
"""
from __future__ import annotations

import asyncio


def _retrieve(rag, query: str, **kw):
    return asyncio.run(rag.retrieve(query, **kw))


def test_exact_name_query_returns_the_product_first(rag):
    """정확 제도명 질의 → 그 문서가 반드시 1위(사고 재현 케이스)."""
    hits = _retrieve(rag, "소상공인119Plus 설명해", top_k=3)
    assert hits and hits[0].document.id == "smallbiz_119_plus_2026"
    assert hits[0].score == 1.0                      # 이름 정확일치 표식


def test_partial_name_token_query_hits(rag):
    """이름 일부('소상공인 특별경영안정자금' 중 뒷토큰)만 물어도 잡힌다."""
    hits = _retrieve(rag, "특별경영안정자금 설명해", top_k=3)
    assert any(h.document.id == "semas_special_management_2026" for h in hits)


def test_generic_query_does_not_trigger_name_prepass(rag):
    """일반 질의는 이름 매칭 미발동 — 의미검색 결과가 그대로(과매칭 방지)."""
    hits = _retrieve(rag, "받을 수 있는 지원이 있어요?", top_k=3)
    assert len(hits) <= 3
    assert all(h.score < 1.0 for h in hits)


def test_name_prepass_respects_where_gate(rag):
    """이름 매칭도 where 결정 게이트를 우회하지 못한다(§8 ①).

    119Plus는 debt_category='relief' — new_debt 필터 하에선 이름이 일치해도 제외.
    """
    hits = _retrieve(rag, "소상공인119Plus", top_k=3, where={"debt_category": "new_debt"})
    assert all(h.document.id != "smallbiz_119_plus_2026" for h in hits)


def test_top_k_contract_preserved(rag):
    """이름 매칭이 있어도 반환 개수는 top_k를 넘지 않는다."""
    hits = _retrieve(rag, "소상공인119Plus 설명해", top_k=3)
    assert len(hits) <= 3
    ids = [h.document.id for h in hits]
    assert len(ids) == len(set(ids))                 # 중복 병합 없음
