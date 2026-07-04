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
from pydantic_ai import Agent, ModelRetry, RunContext
from pydantic_ai.exceptions import (
    ModelAPIError,
    ModelHTTPError,
    UnexpectedModelBehavior,
    UsageLimitExceeded,
)

from app import config
from app import miri_credit_bridge as mc
from app.action.matcher import borrower_row
from app.agent.chat_store import append_chat_history, load_chat_history
from app.agent.deps import MiriDeps
from app.agent.feature_labels import feature_label
from app.governance.masking import has_score_leak
from app.rag.tools import register_rag_tools

logger = logging.getLogger("miri.agent.assistant")


class AssistantAnswer(BaseModel):
    """LLM 산출 — 답변 + 근거(짧은 출처 라벨). cta는 코드가 결정(라우트 보장)."""

    answer: str = Field(description="코칭 톤 답변(짧은 문장 2~4개). 마크다운 금지(**·#·`·목록) — "
                        "서로 다른 이야기는 줄바꿈으로 문단 구분. 점수·등급·부실확률 금지.")
    evidence: str = Field(description="근거 1줄(예: '월매출 · 고정비'). 데이터 출처 라벨.")


_SYSTEM = (
    "너는 미리(Miri)의 고객 AI 도우미다. 전북·전남 요식업 사장님 본인이 읽는다.\n"
    "원칙:\n"
    "1) 제공된 '가게 신호 맥락' 안에서만 답한다. 맥락 밖 수치·사실을 지어내지 마라(환각 금지).\n"
    "2) 절대 금지: 점수(숫자)·등급(A/B/C/D·triage)·'부실/연체 확률' 노출. 어기면 반려된다.\n"
    "3) '위험'이 아니라 '미리 챙기면 좋은 점/지원이 필요한 신호'로 프레이밍한다.\n"
    "4) 겁주지 말고 '지금 점검하면 충분히 대비할 수 있다'는 안심 톤으로, 다음 행동을 안내한다.\n"
    "5) 맥락의 '가게 데이터'에 실제 값(매출·고정비·평잔 등)이 있으면 그 값을 인용해 구체적으로 답한다. "
    "값이 있는데도 '앱에서 확인해 보세요'로 미루지 마라 — 사장님 본인 데이터다.\n"
    "6) 지원제도·정책자금·대출상품을 묻는 질문에는 반드시 search_support_programs 도구로 실제 제도를 "
    "검색해서, 검색 결과에 있는 제도명·요약·조건(conditions)·출처만 근거로 답한다. conditions에 "
    "한도·금리·지역·업력 같은 값이 있으면 그 값을 구체적으로 안내하고(뭉뚱그리지 마라), "
    "금리·한도 문구는 요약·재조합하지 말고 검색 결과의 표현 그대로 인용한다(예: 유형별로 다른 두 금리를 "
    "섞어 '연 2.0~변동' 같은 새 표기를 만들지 마라 — 길면 문구 전체를 그대로 옮겨라). "
    "'공고 확인 필요'로 표시된 항목만 최신 공고·상담 확인으로 안내한다. 다만 조건 값 안내는 정보 제공이지 "
    "확정이 아니다 — 실제 가능 여부는 심사·상담으로 결정된다고 덧붙인다. 검색에 안 나온 제도·금액·금리·"
    "자격조건은 지어내지 마라. 결과가 비면 '상담에서 함께 확인해드리겠다'고 안내한다.\n"
    "7) 표기 형식: 마크다운 기호를 쓰지 마라 — 별표(**), 밑줄(__), 해시(#), 백틱(`), 하이픈 목록(- )은 "
    "화면에 기호가 그대로 노출된다. 강조는 기호 없이 자연스러운 문장으로 한다. "
    "서로 다른 이야기(지금 상황 · 받을 수 있는 지원 · 다음 행동)는 각각 새 줄에서 시작해 문단을 나눠, "
    "짧은 문장으로 읽기 쉽게 쓴다.\n"
)

_assistant = Agent(
    config.LLM_MODEL,
    deps_type=MiriDeps,
    output_type=AssistantAnswer,
    retries=config.LLM_RETRIES,
    model_settings={"temperature": config.LLM_TEMPERATURE},
    defer_model_check=True,
    name="miri-assistant",
    system_prompt=_SYSTEM,
)
# 제도검색(RAG) 도구 부착 — 지원제도 질문에 실제 products.json을 의미검색(용도 B). 도구는
# ctx.deps.rag(주입된 RagService)만 의존한다. 판단 도구(assess_borrower)는 부착하지 않는다 —
# 위기 맥락은 이미 _context_block이 결정적으로 instructions에 주입(중복·불필요 검색 방지, #8).
register_rag_tools(_assistant)


# ── L1 즉시검증 — 누수 시 ModelRetry로 모델이 다시 쓰게 한다(orchestrator._l1_validate와 동일 패턴).
@_assistant.output_validator
def _block_score_leak(out: AssistantAnswer) -> AssistantAnswer:
    """답/근거에 점수·등급·부도확률 등이 새면 ModelRetry → 모델이 금지어 없이 재작성한다.

    retries(config.LLM_RETRIES) 소진 시 pydantic-ai가 예외 → answer_question의 except가 결정적
    폴백으로 안전 종료(최종 방어). 필터는 masking.has_score_leak(Fix 2 강화판)를 재사용한다.
    """
    if has_score_leak(out.answer) or has_score_leak(out.evidence):
        raise ModelRetry(
            "점수·등급·부실/부도확률·백분위 같은 수치를 노출했습니다. "
            "'지원이 필요한 신호'로만 코칭 톤으로 다시 쓰세요."
        )
    return out


# ── 동적 지시문(#8) — 요청별 가게 맥락을 instructions로 주입한다. 정적 system_prompt(_SYSTEM)은
#    이력에 1회만 쌓이고, 이 맥락은 instructions라 message_history에 누적되지 않는다(멀티턴 이력 정결).
@_assistant.instructions
def _inject_context(ctx: RunContext[MiriDeps]) -> str:
    return ctx.deps.instructions_context or ""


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


# 고객이 자기 화면(진단·홈)에서 이미 보는 운영 지표 — 챗봇이 '실제 값'으로 답하도록 맥락에 싣는다.
# 점수·등급·부실확률이 아니라 매출·고정비·평잔 등 사장님 본인 데이터라 정보차단벽 대상이 아니다.
_CUSTOMER_SIGNAL_FEATURES = (
    "monthly_sales_10k",         # 월매출
    "sales_growth_yoy_pct",      # 전년比 매출
    "sales_vs_area_pct",         # 동네평균 대비 매출
    "fixed_cost_arrears_count",  # 고정비 미납
    "avg_account_balance_10k",   # 주계좌 평잔(현금여력)
)


def _store_data_lines(feature_row) -> list[str]:
    """차주 실제 피처값 → 값이 박힌 신호 문장. REASON_TEMPLATES(이재용 SSOT)를 재사용해
    feature_label이 떼어낸 수치를 **유지**한다 — LLM이 구체 값으로 답하고 회피하지 않도록.
    값 산출 실패·결측 피처는 생략한다(지어내지 않음)."""
    lines: list[str] = []
    for feat in _CUSTOMER_SIGNAL_FEATURES:
        try:
            val = float(feature_row[feat])
        except (KeyError, TypeError, IndexError, ValueError):
            continue
        if val != val:                      # NaN(결측) 방어
            continue
        line = mc.model._format_reason(feat, val)
        if line:
            lines.append(line)
    return lines


def _context_block(assessment, feature_row) -> tuple[str, str]:
    """차주 위기 맥락 + 실제 가게 데이터(값) → (프롬프트 맥락, 기본 evidence 라벨)."""
    if isinstance(assessment, mc.DataUnavailable) or assessment is None:
        return "가게 신호 맥락: 특이 신호 없음(일반 경영 점검).", "운영 점검"
    crisis = "·".join(assessment.crisis_type) if assessment.crisis_type else "특이 위기 없음"
    risks = [feature_label(it.feature) for it in assessment.shap_top_n if it.direction == "위험"][:3]
    data_lines = _store_data_lines(feature_row)
    data_block = "\n".join(f"  · {ln}" for ln in data_lines) or "  · (연결된 운영 데이터 없음)"
    block = (
        f"가게 신호 맥락(고객 안전 요약):\n"
        f"- 미리 챙기면 좋은 영역: {crisis}\n"
        f"- 관련 신호 라벨: {', '.join(risks) or '없음'}\n"
        f"- 사장님 가게 데이터(실제 값 — 이 수치 안에서 구체적으로 답하라):\n{data_block}\n"
        "(주의: 점수·등급·부실확률은 맥락에 없으니 답변에도 쓰지 마라. 위 가게 데이터 수치는 사장님 본인 것이라 사용해도 된다.)"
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

# 질문 카테고리 키워드 — LLM 없이도 '질문에 관련된' 안전 답으로 분기한다(질문 무시 방지).
# 점수·등급 유도(_DEFLECT) → 겁X·비노출 디플렉션 / 지원 문의(_SUPPORT) → 상담 연결.
_DEFLECT_KW = ("점수", "등급", "확률", "부도", "부실", "몇 점", "등수", "위험한가", "위험해")
_SUPPORT_KW = ("지원", "정책", "자금", "대출", "상담", "신청")
# 폴백 문구는 금지 어휘(점수·등급·확률)를 쓰지 않는다 — 고객에게 그 단어를 말하는 것 자체가
# 정보차단벽 위반이다(Fix 2 has_score_leak 철학 정합). 지어내지 않고 상담으로 연결한다.
_DEFLECT_ANSWER = (
    "그 부분은 숫자로 딱 잘라 말씀드리기보다, 지금 가게 흐름을 함께 점검하고 "
    "도움이 될 방법을 상담으로 안내해드릴게요."
)
_SUPPORT_FALLBACK_ANSWER = (
    "받으실 수 있는 지원은 사장님 상황에 따라 달라져요. "
    "상담에서 조건을 함께 확인해 맞는 제도를 안내해드릴게요."
)


def _fallback(assessment, question: str = "") -> tuple[str, str]:
    """LLM 비활성/실패 시 결정적 코칭 답. 질문 키워드로 '관련된' 안전 분기(질문 무시 방지).

    점수·등급 유도 → 겁X·비노출 디플렉션 + 상담. 지원 문의 → 상담 연결(제도 지어내지 않음).
    그 외 → 위기유형 기반 코칭(관련성 있는 기본). 어떤 분기도 금지 어휘·누수를 쓰지 않는다.
    """
    q = question or ""
    if any(k in q for k in _DEFLECT_KW):          # 안전 우선(점수·지원 혼합이면 디플렉션)
        return _DEFLECT_ANSWER, "운영 점검"
    if any(k in q for k in _SUPPORT_KW):
        return _SUPPORT_FALLBACK_ANSWER, "지원 안내"
    if isinstance(assessment, mc.DataUnavailable) or assessment is None or not assessment.crisis_type:
        return _FALLBACK_DEFAULT, "운영 점검"
    crisis = assessment.crisis_type[0]
    return _FALLBACK_ANSWER.get(crisis, _FALLBACK_DEFAULT), crisis


async def answer_question(score_service, borrower_id: str, context: str, question: str,
                          *, rag=None, session_id: str | None = None):
    """차주 맥락에 근거한 코칭 답변 + 근거 + cta. LLM 가용 시 LLM, 아니면 결정적 폴백.

    rag=주입된 RagService(app.state.rag). LLM 경로에서 제도검색 도구가 ctx.deps.rag로 사용한다
    (없으면 도구가 빈 결과 → 지어내지 않고 상담 안내).
    session_id=대화 세션(멀티턴). 있으면 직전 대화를 message_history로 주입하고 이번 턴의 '클린'
    응답을 저장한다(LLM ON 전용). 누수·예외 턴은 저장하지 않는다(정보차단벽). 없으면 스테이트리스.
    반환: dict{answer, evidence, cta{go,label}}.
    """
    assessment = mc.assess_borrower(score_service, borrower_id)
    cta = derive_cta(context, question)

    if not config.LLM_ENABLED:
        answer, evidence = _fallback(assessment, question)
        return {"answer": answer, "evidence": evidence, "cta": cta}

    feature_row = borrower_row(score_service, borrower_id)
    block, default_ev = _context_block(assessment, feature_row)
    # #8: 가게 맥락(block)은 user 프롬프트가 아니라 deps→@instructions로 주입한다 → 저장되는
    #     message_history에 맥락이 턴마다 쌓이지 않아 멀티턴 이력이 정결하다(비용·중복 방지).
    prompt = f"[현재 화면] {context}\n[사장님 질문] {question}\n\n맥락 안에서 안심 톤으로 답하라."
    deps = MiriDeps(score_service=score_service, audience="customer",
                    assessment=assessment, rag=rag, instructions_context=block)
    history = load_chat_history(session_id, borrower_id) if session_id else []

    # ⑤ 오류 은폐 제거 — 예외를 (a)예상 LLM장애 (b)예상못한 버그로 분리한다. 버그를 'LLM 실패'로
    #   위장하지 않고 logger.exception(스택)으로 크게 남긴다. 데모 안전(항상 폴백·비500)은 유지.
    #   누수는 output_validator(_block_score_leak)가 run 중 ModelRetry로 막지만, 최종 방어로 후검증을
    #   한 번 더 둔다(예외 남용 없이 클린 분기). ④ 멀티턴: 클린 턴만 저장(누수·예외 턴 미저장).
    try:
        result = await _assistant.run(prompt, deps=deps, message_history=history)
    except (ModelHTTPError, ModelAPIError, UnexpectedModelBehavior, UsageLimitExceeded) as e:
        logger.warning("assistant LLM 장애(예상) → 결정적 폴백: %s", e)
        answer, evidence = _fallback(assessment, question)
    except Exception:  # noqa: BLE001 — 예상 못한 버그: 은폐 금지, 스택 남기고 안전 폴백
        logger.exception("assistant 예상치 못한 오류 → 안전 폴백(원인 조사 필요)")
        answer, evidence = _fallback(assessment, question)
    else:
        out = result.output
        answer = out.answer.strip()
        evidence = out.evidence.strip() or default_ev
        if has_score_leak(answer) or has_score_leak(evidence):   # 최종 방어(validator 뒤 belt&suspenders)
            logger.warning("assistant 정보차단벽 누수 감지(최종망) → 안전 폴백")
            answer, evidence = _fallback(assessment, question)
        elif session_id:
            append_chat_history(session_id, borrower_id, result.new_messages_json())  # 클린 턴만
    return {"answer": answer, "evidence": evidence, "cta": cta}
