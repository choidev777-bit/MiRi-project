"""고객 AI 도우미 (STAGE 3 챗봇) — 오케스트레이터와 같은 결정적 코어 + 고객 마스킹.

`POST /api/customer/assistant` req{context,question} → res{answer,evidence,cta}.
오케스트레이터(판단)와 동일 철학: 차주 위기 맥락(assess_borrower)을 **결정적으로 먼저** 잡고,
LLM은 그 맥락 안에서 코칭 톤으로 답한다. 점수·등급·부실확률 절대 노출 금지(정보차단벽).

cta(이동 버튼)는 LLM 자유생성이 아니라 context·질문 키워드로 **결정적 도출**(화면 라우트 보장).
LLM 비활성/실패 시 위기유형 기반 결정적 답변으로 강등(오프라인 데모 안전).
"""
from __future__ import annotations

import logging

from pydantic import BaseModel, Field
from pydantic_ai import Agent

from app import config
from app import miri_credit_bridge as mc
from app.agent.feature_labels import feature_label
from app.governance.masking import has_score_leak

logger = logging.getLogger("miri.agent.assistant")


class AssistantAnswer(BaseModel):
    """LLM 산출 — 답변 + 근거(짧은 출처 라벨). cta는 코드가 결정(라우트 보장)."""

    answer: str = Field(description="2~3문장 코칭 톤 답변. 점수·등급·부실확률 금지.")
    evidence: str = Field(description="근거 1줄(예: '월매출 · 고정비'). 데이터 출처 라벨.")


_SYSTEM = (
    "너는 미리(Miri)의 고객 AI 도우미다. 전북·전남 요식업 사장님 본인이 읽는다.\n"
    "원칙:\n"
    "1) 제공된 '가게 신호 맥락' 안에서만 답한다. 맥락 밖 수치·사실을 지어내지 마라(환각 금지).\n"
    "2) 절대 금지: 점수(숫자)·등급(A/B/C/D·triage)·'부실/연체 확률' 노출. 어기면 반려된다.\n"
    "3) '위험'이 아니라 '미리 챙기면 좋은 점/지원이 필요한 신호'로 프레이밍한다.\n"
    "4) 겁주지 말고 '지금 점검하면 충분히 대비할 수 있다'는 안심 톤으로, 다음 행동을 안내한다.\n"
)

_assistant = Agent(
    config.LLM_MODEL,
    output_type=AssistantAnswer,
    retries=config.LLM_RETRIES,
    model_settings={"temperature": config.LLM_TEMPERATURE},
    defer_model_check=True,
    name="miri-assistant",
    system_prompt=_SYSTEM,
)

# context → 기본 cta(이동 버튼). 질문 키워드가 상담을 가리키면 consult 우선.
_CTA_BY_CONTEXT = {
    "home": ("diagnosis", "가게 흐름 보기"),
    "diagnosis": ("consult", "맞춤 상담 신청"),
    "info": ("home", "홈으로"),
    "complete": ("info", "상담 내역 보기"),
}
_CONSULT_KEYWORDS = ("상담", "지원", "정책", "자금", "대출", "예약", "신청", "도와")


def derive_cta(context: str, question: str) -> dict:
    """context·질문 키워드 → 이동 버튼(go,label). 화면 라우트만 반환(LLM 자유생성 아님)."""
    if any(k in (question or "") for k in _CONSULT_KEYWORDS):
        return {"go": "consult", "label": "상담 신청하기"}
    go, label = _CTA_BY_CONTEXT.get(context, ("home", "홈으로"))
    return {"go": go, "label": label}


def _context_block(assessment) -> tuple[str, str]:
    """차주 위기 맥락(고객 안전) → (프롬프트 맥락, 기본 evidence 라벨)."""
    if isinstance(assessment, mc.DataUnavailable) or assessment is None:
        return "가게 신호 맥락: 특이 신호 없음(일반 경영 점검).", "운영 점검"
    crisis = "·".join(assessment.crisis_type) if assessment.crisis_type else "특이 위기 없음"
    risks = [feature_label(it.feature) for it in assessment.shap_top_n if it.direction == "위험"][:3]
    block = (
        f"가게 신호 맥락(고객 안전 요약):\n"
        f"- 미리 챙기면 좋은 영역: {crisis}\n"
        f"- 관련 신호 라벨: {', '.join(risks) or '없음'}\n"
        "(주의: 점수·등급은 맥락에 포함하지 않는다. 절대 답변에 쓰지 마라.)"
    )
    evidence = "·".join(risks[:2]) if risks else "운영·매출"
    return block, evidence


# ── 결정적 폴백(LLM 비활성/실패) ──────────────────────────────────────
_FALLBACK_ANSWER = {
    "현금경색": "결제가 한 주에 몰리는 시점이 보여요. 상환일 조정이나 단기 운영자금으로 부담을 미리 덜 수 있어요. 상담으로 가능 여부를 함께 봐드릴게요.",
    "매출위기": "최근 매출 흐름이 완만히 둔화돼요. 새 대출보다 부담을 줄이는 운영자금·이자비용 지원을 먼저 확인하면 좋아요.",
    "운영불안": "고정비 부담이 늘어나는 시점이에요. 비용 구조를 함께 점검하고 만기연장으로 월 부담을 낮출 방법을 볼 수 있어요.",
    "부채과다": "상환·한도 구조를 미리 정리하면 부담을 낮출 수 있어요. 대환·만기연장 여지를 함께 확인해드릴게요.",
    "입지위기": "상권 흐름이 바뀌는 시점이에요. 운영을 함께 점검하고 도움이 될 지원을 안내드릴게요.",
    "창업초기": "개업 초기라 매출 변동이 있을 수 있어요. 초기 운영자금과 운영 흐름을 함께 잡아가요.",
}
_FALLBACK_DEFAULT = "큰 무리 없이 운영되고 있어요. 미리 점검해두면 부담이 커지기 전에 충분히 대비할 수 있어요. 도움이 필요하면 상담을 도와드릴게요."


def _fallback(assessment) -> tuple[str, str]:
    if isinstance(assessment, mc.DataUnavailable) or assessment is None or not assessment.crisis_type:
        return _FALLBACK_DEFAULT, "운영 점검"
    crisis = assessment.crisis_type[0]
    return _FALLBACK_ANSWER.get(crisis, _FALLBACK_DEFAULT), crisis


async def answer_question(score_service, borrower_id: str, context: str, question: str):
    """차주 맥락에 근거한 코칭 답변 + 근거 + cta. LLM 가용 시 LLM, 아니면 결정적 폴백.

    반환: dict{answer, evidence, cta{go,label}} (라우터가 그대로 직렬화).
    """
    assessment = mc.assess_borrower(score_service, borrower_id)
    cta = derive_cta(context, question)

    if not config.LLM_ENABLED:
        answer, evidence = _fallback(assessment)
        return {"answer": answer, "evidence": evidence, "cta": cta}

    block, default_ev = _context_block(assessment)
    prompt = f"{block}\n\n[현재 화면] {context}\n[사장님 질문] {question}\n\n맥락 안에서 안심 톤으로 답하라."
    try:
        result = await _assistant.run(prompt)
        out = result.output
        answer = out.answer.strip()
        evidence = out.evidence.strip() or default_ev
        if has_score_leak(answer):          # 정보차단벽 후검증 — 누수 시 폴백
            raise ValueError("score leak in assistant answer")
    except Exception as e:  # noqa: BLE001 — LLM 실패/누수 → 결정적 폴백(데모 안전)
        logger.warning("assistant LLM 실패 → 결정적 폴백: %s", e)
        answer, evidence = _fallback(assessment)
    return {"answer": answer, "evidence": evidence, "cta": cta}
