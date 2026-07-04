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

# 미상값(products.json TODO → 어댑터가 None 흡수) 시 LLM에 주는 안내 — 지어내지 않고 공고로 연결.
_UNKNOWN_TERMS_NOTE = "한도·금리는 최신 공고 확인 필요"


def format_conditions(md: dict) -> list[str]:
    """상품 metadata → 고객 안전 조건 라인(값 있는 항목만 — 미상 None/''는 생략, 지어내지 않음).

    한도·금리 둘 다 미상이면 '공고 확인 필요' 1줄을 대신 넣는다 — LLM이 그대로 안내하도록.
    등급(triage)·점수 어휘는 metadata에 없고 여기서도 만들지 않는다(정보차단벽).
    """
    lines: list[str] = []
    limit = md.get("limit_max_10k")
    if limit:
        lines.append(f"한도 최대 {limit:,}만원")
    rate = md.get("interest_rate_pct")
    if rate:
        lines.append(f"금리 {rate}")
    if not limit and not rate:
        lines.append(_UNKNOWN_TERMS_NOTE)
    ratio = md.get("guarantee_ratio")
    if ratio:
        lines.append(f"보증비율 {ratio}%")
    industry = md.get("industry_allow")
    if industry:
        lines.append(f"업종 {industry}")
    region = md.get("region_allow")
    if region:
        lines.append("지역 " + "·".join(region))
    max_sales = md.get("max_annual_sales_10k")
    if max_sales:
        lines.append(f"연매출 {max_sales:,}만원 이하")
    min_age = md.get("min_biz_age_months")
    if min_age:
        lines.append(f"업력 {min_age}개월 이상")
    max_age = md.get("max_biz_age_months")
    if max_age:
        lines.append(f"업력 {max_age}개월 이하")
    if md.get("requires_no_current_overdue"):
        lines.append("현재 연체가 없어야 신청 가능")
    period = md.get("apply_period")
    if period:
        lines.append(f"신청 기간: {period}")
    return lines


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
        # conditions: 값 있는 조건(한도·금리·지역·업력…)만 실어 LLM이 구체 안내(미상은 공고 안내).
        return [
            {
                "product_id": h.document.id,
                "name": h.document.metadata.get("name"),
                "product_type": h.document.metadata.get("product_type"),
                "support_type_label": h.document.metadata.get("support_type_label"),
                "summary": h.document.metadata.get("customer_summary"),
                "conditions": format_conditions(h.document.metadata),
                "required_documents": h.document.metadata.get("required_documents") or [],
                "source": h.document.metadata.get("source"),
                "apply_url": h.document.metadata.get("apply_url"),
                "score": round(h.score, 4),
            }
            for h in hits
        ]
