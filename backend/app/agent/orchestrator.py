"""판단 오케스트레이터 에이전트 (STAGE 1).

설계(docs/ARCHITECTURE.md 정합):
- '결정적 코어 + LLM 가장자리'. 점수·triage·위기유형·SHAP는 이재용 결정엔진이 산출하고
  (assess_borrower 도구), LLM은 그 결과를 케어 톤으로 **설명만** 한다(결정 금지·환각 금지).
- L1 즉시검증(output_validator): 고객 트랙 점수/등급 노출 차단·폴백 일관성 → 위반 시 ModelRetry.
  retries 소진 시 pydantic-ai가 예외 → runner가 결정적 폴백 서술로 안전 종료(§3 종료조건).
- audience('staff'|'customer')에 따라 system_prompt와 도구 노출 데이터가 갈린다(같은 엔진, 다른 표시정책).

키 없이도 import 가능하도록 defer_model_check=True(모델 검증을 run 시점으로 미룸).
실제 run은 LLM_ENABLED일 때만 runner가 호출한다.
"""
from __future__ import annotations

import re

from pydantic_ai import Agent, ModelRetry, RunContext

from app import config
from app import miri_credit_bridge as mc
from app.agent.deps import MiriDeps
from app.agent.feature_labels import feature_label
from app.agent.schemas import JudgeNarration

# triage → 고객 트랙 4단계 상태(고객앱 명세 §0: 숫자·등급 대신 상태만).
TRIAGE_TO_STATUS = {"A": "safe", "B": "watch", "C": "caution", "D": "consult"}

_COMMON_PROMPT = (
    "너는 미리(Miri)의 판단 오케스트레이터다. 전북·전남 요식업 소상공인의 부실을 선제 케어한다.\n"
    "원칙:\n"
    "1) 반드시 먼저 assess_borrower 도구를 호출해 결정적 판단값(위기유형·위험요인·완화요인)을 받는다.\n"
    "2) 도구가 준 값 '안에서만' 서술한다. 도구에 없는 수치·사실을 지어내지 마라(환각 금지).\n"
    "3) 도구 결과 available=false면 데이터 부족이다. 추측하지 말고 '데이터 확인 필요'로만 안내한다.\n"
    "4) crisis_fallback=true(위기유형 비어 있음)면 특정 위기를 단정하지 말고 fallback=true로 두고,\n"
    "   '일반 경영안정 점검 + 담당 직원 검토 권장'으로 마무리한다.\n"
    "5) 차주를 지칭할 때 내부 식별자(B-...로 시작하는 차주 ID 등)를 본문에 절대 쓰지 마라.\n"
    "   주어가 필요하면 '사장님'으로 칭한다.\n"
)

_STAFF_PROMPT = (
    "[직원 트랙] 관계금융 담당자(RM)가 읽는다. 분석적이되 케어 톤을 유지하라.\n"
    "- triage 등급·예상 시점·핵심 위험요인을 직원이 행동할 수 있게 요약한다.\n"
    "- '점수보다 맥락을 함께 본다'는 자세로, 위협이 아닌 선제 개입 관점으로 쓴다.\n"
    "- reason_lines는 도구의 위험요인 라벨에 기반한 1~3줄 핵심 사유.\n"
)

_CUSTOMER_PROMPT = (
    "[고객 트랙] 사장님 본인이 읽는다. 코칭·완화 톤으로 쓴다.\n"
    "- 절대 금지: 점수(숫자)·triage 등급·'부실확률'·'연체확률' 노출. 이를 어기면 응답이 반려된다.\n"
    "- '위험'이 아니라 '미리 챙기면 좋은 점 / 지원이 필요한 신호'로 프레이밍한다.\n"
    "- 겁주지 말고 '지금 점검하면 충분히 대비할 수 있다'는 안심 톤으로 마무리한다.\n"
)

orchestrator = Agent(
    config.LLM_MODEL,
    deps_type=MiriDeps,
    output_type=JudgeNarration,
    retries=config.LLM_RETRIES,
    model_settings={"temperature": config.LLM_TEMPERATURE},
    defer_model_check=True,
    name="miri-orchestrator",
)


@orchestrator.system_prompt
def _system_prompt(ctx: RunContext[MiriDeps]) -> str:
    track = _CUSTOMER_PROMPT if ctx.deps.audience == "customer" else _STAFF_PROMPT
    return _COMMON_PROMPT + track


def build_tool_payload(assessment: "mc.RiskAssessment", audience: str) -> dict:
    """RiskAssessment → 도구가 LLM에 넘기는 dict. 고객 트랙은 숫자·등급을 제거한다(거버넌스).

    위험요인/완화요인은 SHAP 방향('위험'/'완화')으로 분리하고 한글 라벨로 변환한다.
    """
    risk_factors: list[str] = []
    mitigants: list[str] = []
    for item in assessment.shap_top_n:
        label = feature_label(item.feature)
        (risk_factors if item.direction == "위험" else mitigants).append(label)

    payload: dict = {
        "available": True,
        "as_of_month": assessment.as_of_month,
        "crisis_type": assessment.crisis_type,
        "crisis_fallback": not assessment.crisis_type,
        "risk_factors": risk_factors[:5],
        "mitigants": mitigants[:3],
    }
    if audience == "customer":
        # 숫자·등급 비노출 — 4단계 상태만(고객앱 명세 §0).
        payload["status"] = TRIAGE_TO_STATUS.get(assessment.triage, "watch")
    else:
        payload["triage"] = assessment.triage
        payload["risk_score_100"] = round(assessment.default_score * 100)
        payload["forecast_100"] = {
            "m3": round(assessment.score_3m * 100),
            "m6": round(assessment.score_6m * 100),
            "m12": round(assessment.score_12m * 100),
        }
        payload["horizon"] = assessment.expected_default_time
    return payload


@orchestrator.tool
def assess_borrower(ctx: RunContext[MiriDeps], borrower_id: str) -> dict:
    """차주 1명의 결정적 위험 판단(위기유형·위험요인·완화요인)을 조회한다.

    여기서 돌려주는 값은 모델이 산출한 결정적 결과다 — 절대 임의로 바꾸거나 더하지 마라.
    위기유형(crisis_type)이 비어 있으면(crisis_fallback=true) 특정 위기를 지어내선 안 된다.
    """
    deps = ctx.deps
    a = deps.assessment
    # 대상 차주면 사전계산분 재사용(드리프트 방지), 그 외(what-if 다른 차주)는 즉시 계산.
    if not (isinstance(a, mc.RiskAssessment) and a.borrower_id == borrower_id):
        a = mc.assess_borrower(deps.score_service, borrower_id)
    if isinstance(a, mc.DataUnavailable):
        return {"available": False, "borrower_id": borrower_id, "reason": a.reason}
    return build_tool_payload(a, deps.audience)


# ── L1 즉시검증 (자기검수 → 위반 시 재시도) ──────────────────────────────
_CUSTOMER_BANNED = ("등급", "triage", "부실확률", "연체확률")
_SCORE_PAT = re.compile(r"\d{1,3}\s*점")
_PROB_PAT = re.compile(r"\d{1,3}\s*%\s*(?:부실|연체|위험)")


@orchestrator.output_validator
def _l1_validate(ctx: RunContext[MiriDeps], out: JudgeNarration) -> JudgeNarration:
    if not out.summary.strip():
        raise ModelRetry("summary가 비었습니다. 도구 근거에 기반해 요약을 작성하세요.")

    a = ctx.deps.assessment
    # 폴백 일관성: 위기유형이 비면 특정 위기 단정 금지 → fallback=true 강제.
    if isinstance(a, mc.RiskAssessment) and not a.crisis_type and not out.fallback:
        raise ModelRetry(
            "위기유형이 비어 있습니다. 특정 위기를 단정하지 말고 fallback=true로 두어 "
            "'일반 경영안정 점검 + 직원 검토'로 처리하세요."
        )

    # 고객 트랙: 점수·등급·부실확률 노출 차단(거버넌스 표시정책).
    if ctx.deps.audience == "customer":
        blob = " ".join([out.headline, out.summary, *out.reason_lines])
        low = blob.lower()
        if (
            any(b.lower() in low for b in _CUSTOMER_BANNED)
            or _SCORE_PAT.search(blob)
            or _PROB_PAT.search(blob)
        ):
            raise ModelRetry(
                "고객 응답에 점수·등급·부실확률을 노출하지 마세요. "
                "'지원이 필요한 신호'로만 표현하세요."
            )
    return out
