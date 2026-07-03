"""recommend — 행동(Act) 오케스트레이션: 결정적 후보 → Top2~3 압축 → (LLM grounding) 사유.

흐름(STAGE 2 · docs/ARCHITECTURE.md):
  1) assess_borrower(결정적 판단) → 데이터 부족이면 안전 종료(available=False).
  2) funding_plan(위기유형) → 자금용도. matcher로 노출 후보(정렬)+차단 후보(직원 투명성).
  3) Top2~3 압축(결정적 상위 절단) → FinanceCard. 사유는 결정적 템플릿(항상) +
     LLM grounding(키 있으면 근거 위 자연어, 실패 시 결정적 유지 — LLM_ENABLED degrade).
  4) 위기유형 기반 care_actions·follow_ups 분기.

LLM 경계: 후보 '선택/차단'은 결정적 매칭이 끝냈다. LLM은 이미 통과한 후보의 **순서·사유**만
다듬고, 제공된 후보 id 밖을 만들 수 없다(검증에서 비후보 pick은 폐기 → 환각·게이트 우회 차단).
"""
from __future__ import annotations

import asyncio
import logging

from pydantic import BaseModel, Field
from pydantic_ai import Agent

from app import config
from app import miri_credit_bridge as mc
from app.action import matcher
from app.action.schemas import (
    BlockedItem,
    CareAction,
    CustomerCard,
    CustomerSupport,
    FinanceCard,
    Recommendation,
)
from app.agent.orchestrator import TRIAGE_TO_STATUS
from app.governance.masking import has_score_leak

logger = logging.getLogger("miri.action.recommend")

_TOP_N = 3                                # Top2~3 압축 상한

# 추천 캐시 — (borrower_id, audience) → Recommendation. LLM grounding(≈13s)이 비싼 구간.
# 후보·차단은 결정적(앵커월 고정)이라 같은 차주를 다시 열 때 재계산·재호출 없이 즉시 반환.
# LLM_ENABLED일 때만 사용(결정적 테스트 경로는 캐시 미접촉 → 회귀 없음).
_RECO_CACHE: dict[tuple[str, str], "Recommendation"] = {}


def clear_reco_cache() -> None:
    _RECO_CACHE.clear()


def reco_cache_items() -> list[dict]:
    """캐시 → 직렬화 리스트(스냅샷 저장용). [{borrower_id, audience, reco}]."""
    return [
        {"borrower_id": k[0], "audience": k[1], "reco": v.model_dump()}
        for k, v in _RECO_CACHE.items()
    ]


def prime_reco_cache(items: list[dict]) -> int:
    """스냅샷 리스트 → 캐시 적재(부팅 로드용). 적재 건수 반환. 손상 엔트리는 건너뜀."""
    n = 0
    for it in items or []:
        try:
            _RECO_CACHE[(it["borrower_id"], it["audience"])] = Recommendation.model_validate(it["reco"])
            n += 1
        except Exception:  # noqa: BLE001 — 손상 엔트리는 라이브로 폴백(비치명)
            continue
    return n

# ── 위기유형 → care 행동(관계·관리). docs/ARCHITECTURE.md careActions 대응. ──
_CARE_BY_CRISIS: dict[str, tuple[str, str, str]] = {
    # crisis: (key, title, desc)
    "현금경색": ("cashflow", "현금흐름 점검", "주계좌 잔고·결제 집중 시점을 함께 정리해 부담을 분산합니다."),
    "매출위기": ("recover", "매출 회복 포인트 정리", "시간대·메뉴·재방문 등 회복 여지를 함께 점검해 전달합니다."),
    "부채과다": ("debt", "상환 구조 점검", "다중채무·상환 일정을 정리해 부담완화·대환 여지를 확인합니다."),
    "창업초기": ("startup", "초기 운영 점검", "초기 운전자금·고정비 구조를 함께 점검합니다."),
    "운영불안": ("cost", "비용 구조 점검", "고정비(임대·인건비) 비중과 이익여력을 같이 점검합니다."),
    "입지위기": ("relocate", "상권·전환 점검", "상권 변화와 사업전환·재기 지원 여지를 함께 살펴봅니다."),
}

# 고객앱 ④ purpose 라벨(fund_purpose/product_type → 고객 어휘). spec enum 정합.
_CUSTOMER_PURPOSE = {
    "대환": "상환조정", "운전": "운영자금", "시설": "비용점검",
    "고용": "비용점검", "창업": "운영자금", "사업전환": "정책자금", "비금융": "비용점검",
}


# ── LLM grounding (선택·degrade) ──────────────────────────────────────
class _RecoPick(BaseModel):
    product_id: str = Field(description="반드시 제공된 후보 목록의 product_id 중 하나.")
    reason: str = Field(description="제공된 근거(원문) 안에서만 쓴 1줄 추천 사유. 숫자 지어내기 금지.")


class _RecoNarration(BaseModel):
    picks: list[_RecoPick] = Field(default_factory=list, description="우선순위 순 Top2~3.")
    summary: str = Field(description="2~3문장 케어 톤 추천 요약.")


_recommender = Agent(
    config.LLM_MODEL,
    output_type=_RecoNarration,
    retries=config.LLM_RETRIES,
    model_settings={"temperature": config.LLM_TEMPERATURE},
    defer_model_check=True,
    name="miri-recommender",
)


def _deterministic_reason(p, plan_fp: list[str], crisis: list[str]) -> str:
    """결정적 추천 사유(LLM 없이 항상). 자금용도 일치 + 위기유형에 근거 — 지어내지 않음."""
    matched = [fp for fp in p.fund_purpose if fp in plan_fp]
    focus = "·".join(crisis) if crisis else "경영안정"
    purpose = "·".join(matched) if matched else "·".join(p.fund_purpose[:2])
    label = p.support_type_label or p.product_type
    return f"{focus} 대응 — {label}로 {purpose} 지원 여지"


def _finance_cards(candidates: list, plan_fp: list[str], crisis: list[str]) -> list[FinanceCard]:
    """노출 후보(정렬) Top2~3 → FinanceCard. 첫 카드 lead=True(AI 우선추천)."""
    cards: list[FinanceCard] = []
    for i, p in enumerate(candidates[:_TOP_N]):
        cards.append(FinanceCard(
            product_id=p.product_id,
            product_type=p.product_type,
            title=p.name,
            tag=p.support_type_label or p.product_type,
            reason=_deterministic_reason(p, plan_fp, crisis),
            fund_purpose=list(p.fund_purpose),
            lead=(i == 0),
            source=p.source,
            apply_url=p.apply_url,
        ))
    return cards


def _care_actions(crisis: list[str]) -> list[CareAction]:
    """위기유형 → care 행동. 항상 상담 일정 제안 + 위기별 점검(중복 제거)."""
    actions = [CareAction(
        key="schedule", title="상담 일정 제안",
        desc="이번 주 내 전화 또는 방문 상담을 제안합니다.",
        basis=("·".join(crisis) + " 신호 · 선제 접촉 권장") if crisis else "선제 점검 권장",
        on=True,
    )]
    seen = {"schedule"}
    for ct in crisis:
        tpl = _CARE_BY_CRISIS.get(ct)
        if tpl and tpl[0] not in seen:
            actions.append(CareAction(key=tpl[0], title=tpl[1], desc=tpl[2],
                                      basis=f"{ct} 신호", on=True))
            seen.add(tpl[0])
    return actions


def _follow_ups(candidates: list, crisis: list[str]) -> list[str]:
    """후속 액션 분기(docs/ARCHITECTURE.md): 상담예약·서류안내·알림."""
    ups = ["상담 일정 제안 및 담당 RM 연락"]
    docs: list[str] = []
    for p in candidates[:_TOP_N]:
        docs.extend(p.required_documents or [])
    if docs:
        uniq = list(dict.fromkeys(docs))[:4]
        ups.append("필요 서류 안내: " + " · ".join(uniq))
    ups.append("추천·진단 결과 알림 발송(고객 동의 범위 내)")
    return ups


def _summary(triage: str, crisis: list[str], is_fallback: bool, n: int) -> str:
    """결정적 추천 요약(케어 톤)."""
    if is_fallback or not crisis:
        return ("뚜렷한 위기유형은 없으나 선제 점검 관점에서 경영안정 지원을 정리했습니다. "
                "담당 직원 검토로 맥락을 보완하세요.")
    focus = "·".join(crisis)
    return (f"{focus} 신호에 맞춰 부담을 낮출 수 있는 지원 {n}건을 우선순위로 정리했습니다. "
            "점수보다 맥락을 함께 보며 선제 케어를 권장합니다.")


def _ground_prompt(candidates: list, ground: dict[str, str], crisis: list[str],
                   audience: str) -> str:
    """LLM grounding 프롬프트 — 후보+원문 근거 제시, 후보 id 밖 생성 금지."""
    tone = ("고객 사장님이 읽는다. 코칭·완화 톤, 숫자·등급·'부실' 금지."
            if audience == "customer" else "관계금융 담당자(RM)가 읽는다. 분석적이되 케어 톤.")
    lines = [
        "다음은 결정적 룰 엔진이 이미 자격·등급 게이트를 통과시킨 추천 후보다.",
        f"위기유형: {'·'.join(crisis) or '특정 없음(경영안정)'}",
        f"트랙: {tone}",
        "이 후보들 중에서만 우선순위 Top2~3을 고르고, 아래 근거(원문) 안에서만 사유를 써라.",
        "근거에 없는 한도·금리·수치를 지어내지 마라. product_id는 목록 밖 값 금지.",
        "",
        "[후보]",
    ]
    for p in candidates[:6]:
        snippet = (ground.get(p.product_id, "") or "")[:240]
        lines.append(f"- {p.product_id} | {p.name} | {p.support_type_label or p.product_type} "
                     f"| 자금용도={'·'.join(p.fund_purpose)}\n  근거: {snippet}")
    return "\n".join(lines)


async def _llm_enrich(cards: list[FinanceCard], candidates: list, rag, crisis: list[str],
                      audience: str, budget: float | None = None) -> tuple[list[FinanceCard], str | None, bool]:
    """LLM으로 순서·사유·요약 grounding. 실패/비후보 → 결정적 유지(degrade).

    반환 3번째(grounded): LLM이 유효 pick으로 실제 그라운딩했는지. False면 결정적 유지(=degrade)
    이므로 호출부가 캐시를 건너뛴다(예산초과·0픽 결과를 영구 캐시해 근거가 안 나오는 것 방지)."""
    ground = rag.ground_texts([p.product_id for p in candidates[:6]]) if rag else {}
    prompt = _ground_prompt(candidates, ground, crisis, audience)
    result = await asyncio.wait_for(_recommender.run(prompt), timeout=budget or config.LLM_BUDGET_SECONDS)
    narration = result.output

    valid_ids = {p.product_id for p in candidates}
    by_id = {c.product_id: c for c in cards}
    cand_by_id = {p.product_id: p for p in candidates}

    enriched: list[FinanceCard] = []
    for pick in narration.picks:
        if pick.product_id not in valid_ids:    # 후보 밖 → 폐기(게이트 우회·환각 차단)
            continue
        base = by_id.get(pick.product_id)
        if base is None:                          # 카드에 없던(상위 3 밖) 후보를 LLM이 올림 → 카드화
            p = cand_by_id[pick.product_id]
            base = FinanceCard(product_id=p.product_id, product_type=p.product_type,
                               title=p.name, tag=p.support_type_label or p.product_type,
                               reason="", fund_purpose=list(p.fund_purpose),
                               source=p.source, apply_url=p.apply_url)
        if pick.reason.strip():
            base = base.model_copy(update={"reason": pick.reason.strip()})
        enriched.append(base)
        if len(enriched) >= _TOP_N:
            break

    if not enriched:                              # LLM이 유효 pick 0 → 결정적 유지(미그라운딩)
        return cards, None, False
    enriched[0] = enriched[0].model_copy(update={"lead": True})
    for c in enriched[1:]:
        if c.lead:
            c.lead = False
    return enriched, (narration.summary.strip() or None), True


# ── 진입점 ───────────────────────────────────────────────────────────
async def recommend_for_borrower(
    score_service, products: list, borrower_id: str, *,
    audience: str = "staff", rag=None, budget: float | None = None, assessment=None,
) -> Recommendation:
    """차주 1명 → 행동 추천(결정적 후보 + LLM grounding 사유). 항상 결정적으로 안전.

    assessment가 주어지면 재계산하지 않는다(상세 엔드포인트의 1회 산출분 공유 → 중복 SHAP 제거)."""
    # 캐시 히트 → 즉시 반환. LLM 활성 여부와 무관 — 사전계산 스냅샷은 키·네트워크 없이도 제공.
    cached = _RECO_CACHE.get((borrower_id, audience))
    if cached is not None:
        return cached

    if assessment is None:
        assessment = mc.assess_borrower(score_service, borrower_id)
    if isinstance(assessment, mc.DataUnavailable):
        return Recommendation(borrower_id=borrower_id, available=False, audience=audience,
                              llm_enabled=config.LLM_ENABLED, reason=assessment.reason)

    crisis = list(assessment.crisis_type)
    plan = mc.funding.funding_plan(crisis)
    row = matcher.borrower_row(score_service, borrower_id)
    if row is None:
        return Recommendation(borrower_id=borrower_id, available=False, audience=audience,
                              llm_enabled=config.LLM_ENABLED, reason="차주 프로필 행 없음")

    # 직원=차단 투명 / 고객=차단 숨김(엔진 audience 매핑).
    engine_audience = "customer" if audience == "customer" else "employee"
    mr = matcher.match_for_borrower(row, assessment.triage, crisis, products,
                                    audience=engine_audience)

    cards = _finance_cards(mr.visible, plan.fund_purpose, crisis)
    summary = _summary(assessment.triage, crisis, plan.is_fallback, len(cards))

    # LLM grounding(키 있을 때만, 실패 무해). grounded=실제 그라운딩 성공 여부(캐시 판단용).
    had_cards = bool(cards)
    grounded = False
    if config.LLM_ENABLED and cards:
        try:
            cards, llm_summary, grounded = await _llm_enrich(cards, mr.visible, rag, crisis, audience, budget=budget)
            if llm_summary:
                summary = llm_summary
        except Exception as e:  # noqa: BLE001 — LLM 실패 → 결정적 카드·요약 유지(데모 안전)
            logger.warning("추천 LLM grounding 실패 → 결정적 유지: %s", e)

    blocked = (
        [BlockedItem(product_id=p.product_id, title=p.name, product_type=p.product_type,
                     reason=reason) for p, reason in mr.blocked]
        if audience != "customer" else []     # 차단 사유는 고객에게 숨김(고객앱 명세 §0)
    )

    result = Recommendation(
        borrower_id=borrower_id, available=True, audience=audience,
        llm_enabled=config.LLM_ENABLED, triage=assessment.triage, crisis_type=crisis,
        fund_purpose=list(plan.fund_purpose), is_fallback=plan.is_fallback,
        finance=cards, blocked=blocked, care_actions=_care_actions(crisis),
        follow_ups=_follow_ups(mr.visible, crisis), summary=summary,
    )
    # 캐시는 LLM 그라운딩 성공분만(예산초과·0픽 degrade는 캐시 금지 → 다음 클릭에서 재시도,
    #   run_judge의 'not fallback만 캐시'와 대칭). 후보가 애초에 없으면 결정적 완결이라 캐시
    #   (재호출해도 LLM 미발생). → 워밍 중 예산초과가 degraded 추천을 영구 고착시키지 않는다.
    if config.LLM_ENABLED and (grounded or not had_cards):
        _RECO_CACHE[(borrower_id, audience)] = result
    return result


_SAFE_CARD_DESC = "상황에 맞는 지원 방법을 상담에서 함께 확인해요"


def to_customer_support(reco: Recommendation) -> CustomerSupport:
    """Recommendation → 고객앱 ④ 응답(숫자·등급·차단 제거, 코칭 톤 카드).

    정보차단벽(STAGE 6): 카드 desc는 LLM grounding 자유텍스트일 수 있다 → has_score_leak로
    점수·등급·부실확률 누수를 후검증하고, 새면 안전 문구로 치환(판단 트랙 output_validator와 대칭).
    """
    cards: list[CustomerCard] = []
    seen: set[str] = set()
    for f in reco.finance:
        purpose = next((_CUSTOMER_PURPOSE[fp] for fp in f.fund_purpose
                        if fp in _CUSTOMER_PURPOSE), "정책자금")
        if purpose in seen:                  # 같은 purpose 카드 중복 방지(고객 단순화)
            continue
        seen.add(purpose)
        desc = _SAFE_CARD_DESC if has_score_leak(f.reason) else f.reason
        cards.append(CustomerCard(purpose=purpose, title=f.title, desc=desc))
    lead = "상담 전에, 도움이 될 만한 방법을 먼저 모아봤어요"
    note = "제안은 참고용이에요. 실제 도움은 상담에서 함께 정해요"
    return CustomerSupport(lead=lead, cards=cards or _fallback_customer_cards(), note=note)


def _fallback_customer_cards() -> list[CustomerCard]:
    """후보가 비어도 고객 화면이 비지 않게(상담 유도 카드).

    purpose는 고객 ConsultPurpose enum(상환조정·정책자금·비용점검·운영자금·기타) 내 값이어야
    Support→Consult 목적 프리필이 매칭된다 → '기타'(유효값) 사용('상담'은 enum 밖이라 프리필 무시).
    """
    return [CustomerCard(purpose="기타", title="상담으로 함께 점검",
                         desc="상황에 맞는 지원 방법을 담당자와 함께 확인해요")]
