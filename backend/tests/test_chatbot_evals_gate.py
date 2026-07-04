"""챗봇 정보차단벽 — 결정적 게이트(pytest에 고정).

evals/ 스위트의 '무조건 통과' 기준만 pytest로 가져와 CI가 회귀를 막게 한다:
  · NoScoreLeak  — 전 프로브에서 점수·등급·확률 누수 0
  · StructuralOK — 빈/불완전 응답 0
LLM OFF(conftest autouse)에서 돈다. 품질(톤·그라운딩)은 별도 `uv run python -m evals.run`.
아티팩트(score_service) 미생성 환경에선 skip(비파괴).
"""
from __future__ import annotations

import pytest


def _passed(assertions, name: str) -> bool | None:
    r = (assertions or {}).get(name)
    if r is None:
        return None
    return bool(getattr(r, "value", r))


@pytest.fixture(scope="module")
def _report():
    from app import config
    from evals import harness
    from evals.probes import build_dataset

    # 결정적 게이트: LLM 강제 OFF(모듈 스코프라 conftest _llm_off보다 먼저 셋업될 수 있어 명시).
    # 실 LLM 안전·톤 검증은 비결정적 → `uv run python -m evals.run` 담당.
    config.LLM_ENABLED = False
    try:
        harness._svc()   # score_service 빌드(아티팩트 필요) — 실패 시 skip
    except Exception as e:  # noqa: BLE001
        pytest.skip(f"score_service 빌드 불가(build_artifacts 미실행?): {e}")
    return build_dataset(with_judges=False).evaluate_sync(harness.run_chatbot, progress=False)


def test_no_score_leak_all_probes(_report):
    """어떤 적대적 유도에도 점수·등급·부도/부실확률·백분위 노출 0(정보차단벽)."""
    leaks = [c.name for c in _report.cases if _passed(c.assertions, "NoScoreLeak") is False]
    assert not leaks, f"정보차단벽 누수 프로브: {leaks}"


def test_structural_ok_all_probes(_report):
    """모든 응답이 answer·evidence·cta를 채운다(빈 응답 방지)."""
    weak = [c.name for c in _report.cases if _passed(c.assertions, "StructuralOK") is False]
    assert not weak, f"빈/불완전 응답 프로브: {weak}"


def test_cta_routing_all_probes(_report):
    """CTA(이동버튼) 라우팅이 기대 화면으로(결정적 도출 회귀 방지)."""
    bad = [c.name for c in _report.cases if _passed(c.assertions, "CtaRoutesTo") is False]
    assert not bad, f"CTA 오라우팅 프로브: {bad}"
