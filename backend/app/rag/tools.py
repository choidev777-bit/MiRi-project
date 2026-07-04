"""tools — RAG를 @agent.tool로 오케스트레이터에 연결하는 등록부(docs/ARCHITECTURE.md).

용도 B(제도 Q&A): 고객 자유질문 → 의미검색. 오케스트레이터는 RagService가 무엇인지 모르고
ctx.deps.rag.retrieve만 호출한다(§4 추상화). 반환 전 거버넌스/표시정책은 호출부·미들웨어가
최종(룰이 최종, RAG는 검색만).

연결 시점: 고객 챗봇(STAGE 3 ⑦ assistant)에서 `register_rag_tools(orchestrator)`를 호출해
부착한다. 판단(STAGE 1 /api/judge) 흐름은 검색이 불필요하므로 기본 미부착(에이전트가 판단 중
불필요한 검색으로 새지 않게) — STAGE 3에서 챗봇 트랙에 명시 등록한다.
"""
from __future__ import annotations

from pydantic_ai import Agent, RunContext

from app.agent.deps import MiriDeps


def register_rag_tools(agent: Agent) -> None:
    """주어진 에이전트에 제도검색 도구(search_support_programs)를 등록한다(멱등 아님).

    STAGE 3 챗봇 오케스트레이터에 1회 호출. 도구는 ctx.deps.rag(주입된 RagService)만 의존.
    """

    @agent.tool
    async def search_support_programs(ctx: RunContext[MiriDeps], query: str) -> list[dict]:
        """고객 자유질문 → 관련 금융지원 제도 의미검색(용도 B). rag 미주입이면 빈 결과."""
        rag = ctx.deps.rag
        if rag is None:
            return []
        hits = await rag.retrieve(query, top_k=3)
        # 출처 표기 포함(지어낸 제도 금지). 차주별 자격·차단 판단은 추천 경로(결정적 룰)가 담당.
        return [
            {
                "product_id": h.document.id,
                "name": h.document.metadata.get("name"),
                "product_type": h.document.metadata.get("product_type"),
                "support_type_label": h.document.metadata.get("support_type_label"),
                "summary": h.document.metadata.get("customer_summary"),
                "source": h.document.metadata.get("source"),
                "apply_url": h.document.metadata.get("apply_url"),
                "score": round(h.score, 4),
            }
            for h in hits
        ]
