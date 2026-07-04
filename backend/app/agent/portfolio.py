"""포트폴리오 분석 에이전트 — 'MiRi 분석 시작'의 배치 실행 주체.

설계(판단 오케스트레이터와 동일 원칙): 결정적 코어 + LLM 가장자리.
- LLM은 assess_portfolio **도구를 호출해** 전 차주 배치 평가(LightGBM 1패스)를 실행시키고,
  도구가 돌려준 집계(등급 분포·위기유형·위험 상위) '안에서만' 총평을 서술한다.
- 도구가 100명 전체 레코드를 LLM에 넘기지 않는다 — 전체 패널은 deps 슬롯에 실어
  엔드포인트가 화면 서빙 캐시(app.state.portfolio_panel)로 회수한다(컨텍스트 절약).
- LLM 비활성/실패/예산초과 → 같은 도구 로직을 코드가 직접 실행 + 결정적 총평(데모 항상 동작).

키 없이도 import 가능하도록 defer_model_check=True(오케스트레이터와 동일).
"""
from __future__ import annotations

import asyncio
import logging
from collections import Counter
from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel, Field
from pydantic_ai import Agent, RunContext

from app import config
from app.adapters import portfolio_batch

logger = logging.getLogger("miri.agent.portfolio")

_TOP_RISK_N = 5


class PortfolioBrief(BaseModel):
    """LLM 포트폴리오 총평(직원 트랙). 도구 집계 밖을 지어내면 안 된다."""

    headline: str = Field(description="한 줄 총평. 예: 'D등급 6명 우선 케어 필요 — 현금경색이 최다 위기유형'")
    summary: str = Field(description="2~3문장. 등급 분포·주요 위기유형·우선 케어 방향을 직원 행동 관점으로.")
    fallback: bool = Field(default=False, description="LLM 없이 결정적으로 생성된 총평이면 true.")


@dataclass
class PortfolioDeps:
    """요청 1건당 생성. panel 슬롯은 도구가 채우고 엔드포인트가 회수한다."""

    score_service: Any
    profiles: dict = field(default_factory=dict)      # borrower_id → 프로필(상호명 라벨용)
    panel: Any = None                                  # 도구 실행 산출물(PortfolioPanel)


portfolio_agent = Agent(
    config.LLM_MODEL,
    deps_type=PortfolioDeps,
    output_type=PortfolioBrief,
    retries=config.LLM_RETRIES,
    model_settings={"temperature": config.LLM_TEMPERATURE},
    defer_model_check=True,
    name="miri-portfolio",
)


@portfolio_agent.system_prompt
def _system_prompt() -> str:
    return (
        "너는 미리(Miri)의 포트폴리오 분석 에이전트다. 관계금융 담당자(RM)가 읽는다.\n"
        "원칙:\n"
        "1) 반드시 먼저 assess_portfolio 도구를 호출해 전 차주 배치 평가를 실행한다.\n"
        "2) 도구가 준 집계 '안에서만' 서술한다. 도구에 없는 수치·차주·사실을 지어내지 마라.\n"
        "3) 차주 내부 식별자(B-...로 시작하는 ID)를 본문에 절대 쓰지 마라. 상호명만 쓴다.\n"
        "4) 위협이 아닌 선제 케어 관점으로, 직원이 오늘 무엇부터 볼지 알 수 있게 요약한다.\n"
    )


def summarize_panel(panel, profiles: dict) -> dict:
    """패널 → LLM/폴백 공용 집계. 결정적(난수 없음)."""
    grades = Counter()
    crisis = Counter()
    rows = []
    for bid, rec in panel.by_id.items():
        grades[rec["triage"]] += 1
        for c in rec.get("crisis_type") or []:
            crisis[c] += 1
        rows.append((bid, rec))
    rows.sort(key=lambda x: x[1]["default_score"], reverse=True)
    top_risk = [
        {
            "name": profiles.get(bid, {}).get("name", "이름 미상"),
            "grade": rec["triage"],
            "risk_score_100": round(rec["default_score"] * 100),
            "crisis_type": list(rec.get("crisis_type") or []),
        }
        for bid, rec in rows[:_TOP_RISK_N]
    ]
    return {
        "total": len(panel.by_id),
        "grade_counts": {g: grades.get(g, 0) for g in ("A", "B", "C", "D")},
        "crisis_top": crisis.most_common(3),
        "top_risk": top_risk,
    }


@portfolio_agent.tool
def assess_portfolio(ctx: RunContext[PortfolioDeps]) -> dict:
    """담당 포트폴리오 전 차주를 조기경보 모델(LightGBM 1패스)로 배치 평가한다.

    반환값은 결정적 집계(등급 분포·위기유형 상위·위험 상위 차주)다 — 임의로 바꾸거나
    더하지 마라. 전체 상세 결과는 시스템이 별도 보관한다(여기 없다고 지어내지 말 것).
    """
    deps = ctx.deps
    deps.panel = portfolio_batch.build_panel(deps.score_service)
    return summarize_panel(deps.panel, deps.profiles)


def _deterministic_brief(agg: dict) -> PortfolioBrief:
    """LLM 없이 집계만으로 만드는 총평(오프라인/폴백). 사실만 정리."""
    g = agg["grade_counts"]
    crisis_lead = agg["crisis_top"][0][0] if agg["crisis_top"] else None
    headline = f"{agg['total']}명 평가 완료 · D {g['D']}명 · C {g['C']}명 우선 케어"
    parts = [f"전 차주 {agg['total']}명을 배치 평가했습니다. D등급 {g['D']}명, C등급 {g['C']}명이 우선 케어 대상입니다."]
    if crisis_lead:
        parts.append(f"최다 위기유형은 '{crisis_lead}'입니다.")
    parts.append("위험 상위 차주부터 근거를 확인하고 상담을 준비하세요.")
    return PortfolioBrief(headline=headline, summary=" ".join(parts), fallback=True)


async def run_portfolio_analysis(
    score_service, profiles: dict, *, budget: float | None = None,
) -> tuple[PortfolioBrief, Any, bool]:
    """포트폴리오 배치 분석 1회. 반환: (총평, 패널, LLM이 도구를 호출했는가).

    LLM 활성 → 에이전트 run(도구 호출로 배치 실행). 비활성/실패/예산초과 → 같은 배치를
    코드가 직접 실행 + 결정적 총평. 어느 경로든 패널은 항상 만들어 돌려준다.
    """
    deps = PortfolioDeps(score_service=score_service, profiles=profiles)

    if config.LLM_ENABLED:
        try:
            result = await asyncio.wait_for(
                portfolio_agent.run("담당 포트폴리오 전체를 평가하고 우선 케어 관점으로 요약하세요.", deps=deps),
                timeout=budget or config.LLM_BUDGET_SECONDS,
            )
            if deps.panel is not None:                 # 도구 호출 = 배치가 에이전트 경유로 실행됨
                return result.output, deps.panel, True
            logger.warning("포트폴리오 에이전트가 도구를 호출하지 않음 → 결정적 경로로 강등")
        except Exception as e:  # noqa: BLE001 — 예산초과/모델 오류 → 결정적 폴백
            logger.warning("포트폴리오 에이전트 실패/예산초과 → 결정적 폴백: %s", e)

    panel = deps.panel or portfolio_batch.build_panel(score_service)
    return _deterministic_brief(summarize_panel(panel, profiles)), panel, False
