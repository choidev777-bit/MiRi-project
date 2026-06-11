"""script — AI 상담 대본 생성 (직원앱 ⑤ script:generate).

선택된 금융지원·케어를 반영해 직원용 상담 대본(script) + 고객 안내 초안(draft)을 만든다.
결정적 골격(선택 상품/케어를 구조화)으로 **항상** 대본을 내고, 키 있으면 LLM이 자연스러운
대본으로 다듬는다(실패 시 결정적 유지 — 데모 폴백, ⑤ 명세 "모델 실패 시 draft 노출"과 정합).
"""
from __future__ import annotations

import asyncio
import logging

from pydantic import BaseModel, Field
from pydantic_ai import Agent

from app import config
from app import miri_credit_bridge as mc
from app.action import matcher
from app.action.recommend import recommend_for_borrower
from app.action.schemas import ScriptResult

logger = logging.getLogger("miri.action.script")


def _field(row, *keys, default=""):
    """차주 행에서 첫 존재 필드(owner/rm 등). 없으면 default."""
    for k in keys:
        try:
            v = row.get(k) if hasattr(row, "get") else row[k]
        except (KeyError, IndexError, TypeError):
            v = None
        if v is not None and str(v).strip() and str(v).lower() != "nan":
            return str(v)
    return default


class _ScriptNarration(BaseModel):
    script: str = Field(description="번호 단계 상담 대본(인사→상황→금융지원→케어→마무리).")
    draft: str = Field(description="고객에게 보낼 안내 문구 초안(정중·케어 톤).")


_script_agent = Agent(
    config.LLM_MODEL,
    output_type=_ScriptNarration,
    retries=config.LLM_RETRIES,
    model_settings={"temperature": config.LLM_TEMPERATURE},
    defer_model_check=True,
    name="miri-script",
)


def _deterministic(owner: str, rm: str, crisis: list[str],
                   fins: list, cares: list) -> ScriptResult:
    """결정적 대본 골격(LLM 없이 항상). 선택 상품/케어를 구조화 — 지어내지 않음."""
    focus = "·".join(crisis) if crisis else "경영안정 점검"
    lines = [
        f'① 인사 · 최근 흐름 공유 — "{owner} 사장님, 최근 가게 흐름을 함께 살펴봤습니다."',
        f"② 상황 짚기 — {focus} 신호가 관찰됩니다.",
    ]
    if fins:
        lines.append("③ 금융지원 제안 (핵심) —")
        for i, f in enumerate(fins, 1):
            lines.append(f"   ③-{i} {f.tag} · {f.title} — {f.reason}")
    if cares:
        lines.append("④ 케어 —")
        for i, c in enumerate(cares, 1):
            lines.append(f"   ④-{i} {c.title}: {c.desc}")
    lines.append("⑤ 마무리 — 후속 연락 일정 합의 · 필요 서류 안내")
    script = "\n".join(lines)

    lead = fins[0].title if fins else "부담완화 상담"
    draft = (
        f"{owner} 사장님, 안녕하세요. 전북은행 {rm or '관계금융 담당자'}입니다. "
        f"최근 {focus} 관련해 함께 점검해보면 좋겠습니다. "
        f"{lead} 등 월 부담을 낮출 방법을 준비했어요. "
        "편하신 시간에 연락 주시면 자세히 안내드리겠습니다."
    )
    return ScriptResult(script=script, draft=draft, llm_enabled=config.LLM_ENABLED)


def _llm_prompt(owner: str, rm: str, crisis: list[str], fins: list, cares: list) -> str:
    fin_lines = "\n".join(f"- {f.tag} · {f.title} — {f.reason}" for f in fins) or "- (선택된 금융지원 없음)"
    care_lines = "\n".join(f"- {c.title}: {c.desc}" for c in cares) or "- (선택된 케어 없음)"
    return (
        "전북은행 관계금융 담당자가 소상공인 사장님과 할 상담 대본을 작성하라.\n"
        f"고객: {owner} 사장님 / 담당 RM: {rm or '담당자'} / 위기맥락: {'·'.join(crisis) or '경영안정 점검'}\n"
        "아래 선택된 항목만 반영하고, 한도·금리 등 제공되지 않은 수치는 지어내지 마라.\n"
        "분석적이되 케어 톤(겁주지 않기). 단계: 인사→상황→금융지원→케어→마무리.\n\n"
        f"[선택된 금융지원]\n{fin_lines}\n\n[선택된 케어]\n{care_lines}\n\n"
        "draft는 고객에게 보낼 정중한 안내 문구 초안(3~4문장)."
    )


async def generate_script(
    score_service, products: list, borrower_id: str, *,
    finance_keys: list[str] | None = None, care_keys: list[str] | None = None,
    rag=None,
) -> ScriptResult:
    """선택된 금융지원·케어 → 상담 대본. 키 미지정이면 추천 전체를 반영."""
    reco = await recommend_for_borrower(score_service, products, borrower_id,
                                        audience="staff", rag=rag)
    if not reco.available:
        return ScriptResult(
            script="데이터 확인이 필요해 대본을 생성할 수 없습니다.",
            draft="", llm_enabled=config.LLM_ENABLED,
        )

    fins = [f for f in reco.finance if not finance_keys or f.product_id in finance_keys]
    cares = [c for c in reco.care_actions if not care_keys or c.key in care_keys]

    row = matcher.borrower_row(score_service, borrower_id)
    owner = _field(row, "owner", "name", "borrower_name", default="사장님") if row is not None else "사장님"
    rm = _field(row, "rm", "rm_name", "manager", default="") if row is not None else ""

    result = _deterministic(owner, rm, reco.crisis_type, fins, cares)
    if config.LLM_ENABLED:
        try:
            out = await asyncio.wait_for(
                _script_agent.run(_llm_prompt(owner, rm, reco.crisis_type, fins, cares)),
                timeout=config.LLM_BUDGET_SECONDS,
            )
            if out.output.script.strip():
                result = ScriptResult(script=out.output.script.strip(),
                                      draft=(out.output.draft.strip() or result.draft),
                                      llm_enabled=True)
        except Exception as e:  # noqa: BLE001 — LLM 실패 → 결정적 대본 유지(⑤ 폴백)
            logger.warning("상담 대본 LLM 실패 → 결정적 유지: %s", e)
    return result
