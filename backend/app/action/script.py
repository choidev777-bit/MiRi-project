"""script — AI 상담 대본 생성 (직원앱 ⑤ script:generate).

선택된 금융지원·케어를 반영해 직원용 상담 대본(script) + 고객 안내 초안(draft)을 만든다.
결정적 골격(선택 상품/케어를 구조화)으로 **항상** 대본을 내고, 키 있으면 LLM이 자연스러운
대본으로 다듬는다(실패 시 결정적 유지 — 데모 폴백, ⑤ 명세 "모델 실패 시 draft 노출"과 정합).
"""
from __future__ import annotations

import asyncio
import logging
import re

from pydantic import BaseModel, Field
from pydantic_ai import Agent

from app import config
from app import miri_credit_bridge as mc
from app.action import matcher
from app.action.recommend import recommend_for_borrower
from app.action.schemas import ScriptResult
from app.adapters.product_catalog import catalog_key
from app.db.database import get_connection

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


def _selected_fins(finance: list, finance_keys: list[str] | None) -> list:
    """선택 필터 + 화면과 동일한 카탈로그 key 중복 제거.

    프론트(Prep.tsx)는 화면 카탈로그 key(`FinanceRec.key` — screen.finance_recs가
    catalog_key로 변환한 값)를 보낸다 — product_id가 아니다. product_id 직접 일치도
    함께 허용(API 직접 호출 하위호환). 같은 key 중복은 화면(finance_recs)처럼 상위 1건만.
    None=미지정(추천 전체) vs []=전부 해제(0건) — 프론트는 항상 배열을 보내므로 빈 배열을
    전체로 승격하면 직원이 뺀 상품이 되살아난다.
    """
    out, seen = [], set()
    for f in finance:
        key = catalog_key(f.product_id, f.product_type)
        if finance_keys is not None and f.product_id not in finance_keys and key not in finance_keys:
            continue
        if key in seen:
            continue
        seen.add(key)
        out.append(f)
    return out


def _latest_consult(borrower_id: str) -> dict | None:
    """차주의 미완료 최신 상담신청(app_requests) — 대본이 고객 요청에 답하게 할 맥락.

    없거나 DB 미초기화면 None — 맥락 없이도 대본은 항상 나가야 한다(결정적 폴백 철학).
    """
    try:
        conn = get_connection()
        try:
            row = conn.execute(
                """SELECT purpose, topic, msg FROM app_requests
                    WHERE borrower_id = ? AND status != 'done'
                    ORDER BY created_at DESC LIMIT 1""",
                (borrower_id,),
            ).fetchone()
        finally:
            conn.close()
    except Exception as e:  # noqa: BLE001
        logger.warning("상담신청 조회 실패 → 맥락 없이 대본 생성: %s", e)
        return None
    return dict(row) if row else None


_CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩"

_MD_HEADING = re.compile(r"^\s{0,3}#{1,6}\s+", re.MULTILINE)


def _plain(text: str) -> str:
    """LLM 응답의 마크다운 표기 제거 — 화면(textarea)이 평문이라 **·#·---가 그대로 보인다.

    프롬프트로도 금지하지만 모델이 어길 수 있어 후처리로 보증한다(이중 방어).
    """
    text = text.replace("**", "").replace("__", "")
    text = _MD_HEADING.sub("", text)
    lines = [ln for ln in text.splitlines() if ln.strip() not in {"---", "***", "___"}]
    return "\n".join(lines).strip()


def _deterministic(owner: str, rm: str, crisis: list[str],
                   fins: list, cares: list, consult: dict | None = None) -> ScriptResult:
    """결정적 대본 골격(LLM 없이 항상). 선택 상품/케어를 구조화 — 지어내지 않음."""
    focus = "·".join(crisis) if crisis else "경영안정 점검"
    topic = str((consult or {}).get("topic") or "").strip()
    msg = str((consult or {}).get("msg") or "").strip()

    situation = f"상황 짚기 — {focus} 신호가 관찰됩니다."
    if topic:
        situation += f" 고객 요청: {topic}."
    if msg:
        situation += f' 요청 메모: "{msg}"'

    # 섹션을 먼저 구성하고 순번은 마지막에 — 섹션이 빠져도 번호가 건너뛰지 않는다.
    sections: list[tuple[str, list[str]]] = [
        (f'인사 · 최근 흐름 공유 — "{owner} 사장님, 최근 가게 흐름을 함께 살펴봤습니다."', []),
        (situation, []),
    ]
    if fins:
        sections.append(("금융지원 제안 (핵심) —",
                         [f"{f.tag} · {f.title} — {f.reason}" for f in fins]))
    if cares:
        sections.append(("케어 —", [f"{c.title}: {c.desc}" for c in cares]))
    sections.append(("마무리 — 후속 연락 일정 합의 · 필요 서류 안내", []))

    lines: list[str] = []
    for i, (head, subs) in enumerate(sections):
        n = _CIRCLED[i] if i < len(_CIRCLED) else f"({i + 1})"
        lines.append(f"{n} {head}")
        lines.extend(f"   {n}-{j} {sub}" for j, sub in enumerate(subs, 1))
    script = "\n".join(lines)

    lead = fins[0].title if fins else "부담완화 상담"
    opening = (f"문의 주신 '{topic}' 건을 확인해 연락드립니다. " if topic
               else f"최근 {focus} 관련해 함께 점검해보면 좋겠습니다. ")
    draft = (
        f"{owner} 사장님, 안녕하세요. 전북은행 {rm or '관계금융 담당자'}입니다. "
        f"{opening}"
        f"{lead} 등 월 부담을 낮출 방법을 준비했어요. "
        "편하신 시간에 연락 주시면 자세히 안내드리겠습니다."
    )
    return ScriptResult(script=script, draft=draft, llm_enabled=config.LLM_ENABLED)


def _llm_prompt(owner: str, rm: str, crisis: list[str], fins: list, cares: list,
                consult: dict | None = None) -> str:
    fin_lines = "\n".join(f"- {f.tag} · {f.title} — {f.reason}" for f in fins) or "- (선택된 금융지원 없음)"
    care_lines = "\n".join(f"- {c.title}: {c.desc}" for c in cares) or "- (선택된 케어 없음)"
    consult_block = ""
    if consult:
        req = " / ".join(str(consult.get(k) or "").strip()
                         for k in ("topic", "msg") if str(consult.get(k) or "").strip())
        if req:
            consult_block = (
                f"[고객 상담 요청]\n- {req}\n"
                "대본과 draft는 이 요청에 답하는 구조로 작성하라(요청을 먼저 짚고 제안으로 연결).\n\n"
            )
    return (
        "전북은행 관계금융 담당자가 소상공인 사장님과 할 상담 대본을 작성하라.\n"
        f"고객: {owner} 사장님 / 담당 RM: {rm or '담당자'} / 위기맥락: {'·'.join(crisis) or '경영안정 점검'}\n"
        "아래 선택된 항목만 반영하고, 한도·금리 등 제공되지 않은 수치는 지어내지 마라.\n"
        "분석적이되 케어 톤(겁주지 않기). 단계: 인사→상황→금융지원→케어→마무리.\n\n"
        f"{consult_block}"
        f"[선택된 금융지원]\n{fin_lines}\n\n[선택된 케어]\n{care_lines}\n\n"
        "script는 단계당 1~3문장·전체 1,000자 이내(장황 금지 — 상담 중 눈으로 따라가는 대본이다).\n"
        "마크다운 금지(**볼드**·#제목·--- 구분선 등) — 화면이 평문 textarea라 기호가 그대로 보인다. "
        "강조는 ①②③ 번호와 줄바꿈으로만.\n"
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

    fins = _selected_fins(reco.finance, finance_keys)
    if finance_keys and not fins:
        # 선택했는데 0건 매칭 = 키 어휘 불일치(카탈로그 key ↔ product_id). 조용히 섹션을
        # 지우면 시연이 망가진 채 지나가므로 반드시 로그로 드러낸다. 선택 안 한 상품을
        # 임의로 채우는 폴백은 하지 않음(직원이 뺀 상품이 되살아나면 더 나쁘다).
        logger.warning(
            "script: financeKeys=%s 매칭 0건 (추천 product_id=%s) — 금융지원 섹션 생략",
            finance_keys, [f.product_id for f in reco.finance],
        )
    cares = [c for c in reco.care_actions if care_keys is None or c.key in care_keys]
    if care_keys and not cares:
        logger.warning("script: careKeys=%s 매칭 0건 (추천 key=%s) — 케어 섹션 생략",
                       care_keys, [c.key for c in reco.care_actions])

    row = matcher.borrower_row(score_service, borrower_id)
    owner = _field(row, "owner", "name", "borrower_name", default="사장님") if row is not None else "사장님"
    rm = _field(row, "rm", "rm_name", "manager", default="") if row is not None else ""
    consult = _latest_consult(borrower_id)

    result = _deterministic(owner, rm, reco.crisis_type, fins, cares, consult)
    if config.LLM_ENABLED:
        try:
            out = await asyncio.wait_for(
                _script_agent.run(_llm_prompt(owner, rm, reco.crisis_type, fins, cares, consult)),
                timeout=config.LLM_SCRIPT_BUDGET_SECONDS,   # 대본은 장문 — 공용 20s로는 항상 초과
            )
            if out.output.script.strip():
                result = ScriptResult(script=_plain(out.output.script),
                                      draft=(_plain(out.output.draft) or result.draft),
                                      llm_enabled=True)
        except Exception as e:  # noqa: BLE001 — LLM 실패 → 결정적 대본 유지(⑤ 폴백)
            # %r 필수: asyncio.TimeoutError는 str()이 빈 문자열이라 %s로는 원인이 로그에서 사라진다
            logger.warning("상담 대본 LLM 실패 → 결정적 유지: %r", e)
    return result
