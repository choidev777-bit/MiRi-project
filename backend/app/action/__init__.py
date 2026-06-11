"""행동(Act) 레이어 (STAGE 2).

결정적 매칭(이재용 matching/funding wrap) + RAG grounding + LLM Top2~3 압축·자연어화.
경계(시스템아키텍처 §6-3·RAG §0): **무엇을 추천/차단할지는 결정적 룰**(matching)이 최종 결정,
LLM은 '왜 그게 맞는지'를 근거 위에서 설명만. D등급 신규대출 fail-closed 차단은 직원 화면에
'차단됨'으로 노출(roadmap STAGE 2). 고객 화면은 차단 사유를 숨기고 비대출 옵션만 노출.
"""
from __future__ import annotations

from app.action.recommend import recommend_for_borrower
from app.action.schemas import (
    BlockedItem,
    CareAction,
    CustomerSupport,
    FinanceCard,
    Recommendation,
    ScriptResult,
)
from app.action.script import generate_script

__all__ = [
    "recommend_for_borrower",
    "generate_script",
    "Recommendation",
    "FinanceCard",
    "BlockedItem",
    "CareAction",
    "CustomerSupport",
    "ScriptResult",
]
