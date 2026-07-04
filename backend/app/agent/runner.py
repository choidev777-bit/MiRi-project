"""run_judge — 판단 1건의 실행 오케스트레이션(엔드포인트 ↔ 에이전트 경계).

흐름:
  1) assess_borrower로 **결정적 판단을 먼저** 산출(항상 진실원천). 데이터 부족이면 안전 종료.
  2) LLM 비활성(키 없음)이거나 에이전트 실패 → **결정적 폴백 서술**로 강등(데모는 항상 굴러감).
  3) LLM 활성 → 오케스트레이터 run, 자연어 판단(narration) 부착.
응답 봉투(JudgeResponse)는 직원에겐 모델 원본, 고객에겐 마스킹 dict를 싣는다(거버넌스).
"""
from __future__ import annotations

import asyncio
import logging

from app import config
from app import miri_credit_bridge as mc
from app.agent.deps import MiriDeps
from app.agent.feature_labels import feature_label
from app.agent.orchestrator import TRIAGE_TO_STATUS, orchestrator
from app.agent.schemas import JudgeNarration, JudgeResponse

logger = logging.getLogger("miri.agent.runner")

# 판단 내러티브 캐시 — (borrower_id, audience) → JudgeNarration. LLM 호출(≈13s)이 가장 비싼
# 구간이라, 같은 차주를 다시 열 때(데모 반복) 즉시 응답하게 한다. 결정적 점수·등급은 매 요청
# 새로 산출하므로(아래) 상태/데이터 변경에 캐시가 영향 주지 않는다 — LLM 산문만 재사용.
# (앵커월 고정 데모 전제. 본선 실시간 데이터는 TTL/무효화로 교체.) question 포함 호출은 캐시 안 함.
_NARRATION_CACHE: dict[tuple[str, str], "JudgeNarration"] = {}


def clear_narration_cache() -> None:
    _NARRATION_CACHE.clear()


def evict_narration(borrower_id: str, audience: str = "staff") -> bool:
    """(차주, 트랙) 캐시 1건 제거 — 분석 트리거가 라이브 LLM 재생성을 강제할 때 사용."""
    return _NARRATION_CACHE.pop((borrower_id, audience), None) is not None


def has_cached_narration(borrower_id: str, audience: str = "staff") -> bool:
    """캐시 보유 여부. run_judge는 LLM 성공분만 캐시하므로(폴백 미캐시), evict 직후
    run_judge → 이 값이 True면 '이번 호출에서 LLM이 도구를 호출해 생성했다'는 증거다."""
    return (borrower_id, audience) in _NARRATION_CACHE


def narration_cache_items() -> list[dict]:
    """캐시 → 직렬화 리스트(스냅샷 저장용). [{borrower_id, audience, narration}]."""
    return [
        {"borrower_id": k[0], "audience": k[1], "narration": v.model_dump()}
        for k, v in _NARRATION_CACHE.items()
    ]


def prime_narration_cache(items: list[dict]) -> int:
    """스냅샷 리스트 → 캐시 적재(부팅 로드용). 적재 건수 반환. 손상 엔트리는 건너뜀."""
    n = 0
    for it in items or []:
        try:
            _NARRATION_CACHE[(it["borrower_id"], it["audience"])] = JudgeNarration.model_validate(it["narration"])
            n += 1
        except Exception:  # noqa: BLE001 — 손상 엔트리는 라이브로 폴백(비치명)
            continue
    return n


async def run_judge(
    score_service,
    borrower_id: str,
    *,
    audience: str = "staff",
    question: str | None = None,
    governance=None,
    budget: float | None = None,
    assessment=None,
) -> JudgeResponse:
    """차주 1명 판단(실시간 단건). LLM 가용성에 무관하게 결정적 결과는 항상 반환.

    governance(STAGE 6)는 MiriDeps 슬롯을 채워 오케스트레이터 도구가 동의·감사를 참조할 수
    있게 한다(접근 게이트 자체는 라우터가 이미 통과시킴).
    assessment가 주어지면 재계산하지 않는다 — 상세 엔드포인트가 1회 산출분(SHAP)을 공유해
    중복 평가를 없앤다(요청당 SHAP 1회 → 응답 지연 단축)."""
    if assessment is None:
        assessment = mc.assess_borrower(score_service, borrower_id)
    if isinstance(assessment, mc.DataUnavailable):
        return JudgeResponse(
            borrower_id=borrower_id,
            available=False,
            audience=audience,
            llm_enabled=config.LLM_ENABLED,
            assessment=None,
            narration=None,
            reason=assessment.reason,
        )

    visible = _visible_assessment(assessment, audience)

    # 캐시 히트(질문 없는 호출) → 즉시 반환. LLM 활성 여부와 무관 — 사전계산 스냅샷이 로드돼
    # 있으면 키·네트워크 없이도 풀텍스트를 즉시 제공(데모 무대 안전, 콜드 0).
    cache_key = (borrower_id, audience)
    if question is None:
        cached = _NARRATION_CACHE.get(cache_key)
        if cached is not None:
            return JudgeResponse(
                borrower_id=borrower_id, available=True, audience=audience,
                llm_enabled=config.LLM_ENABLED, assessment=visible, narration=cached,
            )

    # LLM 비활성(키 없음·스냅샷 미스) → 결정적 폴백 서술(오프라인 데모 안전).
    if not config.LLM_ENABLED:
        return JudgeResponse(
            borrower_id=borrower_id,
            available=True,
            audience=audience,
            llm_enabled=False,
            assessment=visible,
            narration=_deterministic_narration(assessment, audience),
        )

    deps = MiriDeps(score_service=score_service, audience=audience, assessment=assessment,
                    governance=governance)
    try:
        # 예산/데드라인 초과(LLM 지연)면 결정적 폴백으로 강등 — 화면 무한대기 방지·3초 천장.
        result = await asyncio.wait_for(
            orchestrator.run(_build_prompt(borrower_id, audience, question), deps=deps),
            timeout=budget or config.LLM_BUDGET_SECONDS,
        )
        narration = result.output
        if question is None and not narration.fallback:
            _NARRATION_CACHE[cache_key] = narration       # 성공분만 캐시(폴백은 다음 기회에 재시도)
    except Exception as e:  # noqa: BLE001 — 예산초과(TimeoutError)/retries 소진/모델 오류 → 폴백 서술
        logger.warning("오케스트레이터 실패/예산초과 → 결정적 폴백 서술: %s", e)
        narration = _deterministic_narration(assessment, audience)

    return JudgeResponse(
        borrower_id=borrower_id,
        available=True,
        audience=audience,
        llm_enabled=True,
        assessment=visible,
        narration=narration,
    )


def _build_prompt(borrower_id: str, audience: str, question: str | None) -> str:
    base = f"차주 {borrower_id}의 위기 상황을 진단하고 케어 관점으로 요약하세요."
    if question:
        base += f"\n추가 질문: {question}"
    return base


def _visible_assessment(assessment: "mc.RiskAssessment", audience: str) -> dict:
    """봉투에 실을 결정적 결과. 직원=모델 원본 / 고객=숫자·등급 제거 마스킹."""
    if audience == "customer":
        return {
            "status": TRIAGE_TO_STATUS.get(assessment.triage, "watch"),
            "crisis_type": assessment.crisis_type,
        }
    return assessment.model_dump()


def _risk_labels(assessment: "mc.RiskAssessment", limit: int = 3) -> list[str]:
    """SHAP 위험방향 상위 → 한글 라벨 리스트(폴백 서술 근거)."""
    out: list[str] = []
    for item in assessment.shap_top_n:
        if item.direction == "위험":
            out.append(feature_label(item.feature))
        if len(out) >= limit:
            break
    return out


def deterministic_narration_for(assessment: "mc.RiskAssessment", audience: str) -> JudgeNarration:
    """공개 래퍼 — 스냅샷 보강용 결정적 서술(위기 없는 안정 차주). LLM 미사용.

    precompute가 위기유형이 없어 LLM이 폴백 처리한(=캐시 안 된) 차주의 narration을 결정적
    서술로 채워 전 차주를 캐시 히트로 만든다 → 런타임 콜드/라이브 LLM 0."""
    return _deterministic_narration(assessment, audience)


def _deterministic_narration(assessment: "mc.RiskAssessment", audience: str) -> JudgeNarration:
    """LLM 없이 결정적 결과만으로 만드는 서술(오프라인/폴백). 지어내지 않고 사실만 정리."""
    crisis = assessment.crisis_type
    is_fallback = not crisis
    reasons = _risk_labels(assessment)

    if audience == "customer":
        status = TRIAGE_TO_STATUS.get(assessment.triage, "watch")
        if is_fallback:
            headline = "지금 한 번 점검해두면 좋아요"
            summary = "큰 위험 신호는 없지만, 매출·비용 흐름을 미리 점검해두면 든든해요. 담당자와 함께 살펴볼 수 있어요."
        else:
            headline = "미리 챙기면 좋은 점이 있어요"
            focus = "·".join(crisis)
            summary = (
                f"{focus} 관련해 미리 챙기면 좋은 신호가 보여요. "
                "지금 점검하면 충분히 대비할 수 있으니 부담 갖지 마세요."
            )
        if status == "safe":
            headline = "안정적으로 운영되고 있어요"
        return JudgeNarration(
            headline=headline, summary=summary, reason_lines=reasons, fallback=is_fallback
        )

    # 직원 트랙
    if is_fallback:
        headline = f"{assessment.triage}등급 · 일반 경영안정 점검 권장"
        summary = (
            "특정 위기유형이 뚜렷하지 않습니다. 일반 경영안정 관점에서 점검하고 "
            "담당 직원 검토로 맥락을 보완하세요."
        )
    else:
        focus = "·".join(crisis)
        headline = f"{assessment.triage}등급 · {assessment.expected_default_time} · {focus}"
        summary = (
            f"{focus} 신호가 관찰됩니다(예상 시점 {assessment.expected_default_time}). "
            "점수보다 맥락을 함께 보며 선제 케어를 권장합니다."
        )
    return JudgeNarration(
        headline=headline, summary=summary, reason_lines=reasons, fallback=is_fallback
    )
