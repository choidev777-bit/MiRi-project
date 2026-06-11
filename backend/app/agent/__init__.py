"""미리 판단 오케스트레이터(STAGE 1) — Pydantic AI + Claude Sonnet 4.6.

구성:
- deps.py          : MiriDeps (DI 컨테이너 — ScoreService 상주·audience·사전계산 assessment)
- feature_labels.py: SHAP 영문 피처 → 한글 라벨 (이재용 REASON_TEMPLATES SSOT 재사용)
- schemas.py       : JudgeNarration(LLM 출력)·JudgeResponse(엔드포인트 응답)
- orchestrator.py  : Agent 정의 · assess_borrower @tool · L1 output_validator · 폴백
- runner.py        : run_judge() — LLM 가용성에 따른 안전 강등 + 응답 조립

이재용 결정엔진은 0줄 수정. 백엔드는 assess_borrower를 도구로 '감싸기만' 한다.
"""
from __future__ import annotations

from app.agent.deps import MiriDeps
from app.agent.orchestrator import orchestrator
from app.agent.runner import run_judge
from app.agent.schemas import JudgeNarration, JudgeResponse

__all__ = [
    "MiriDeps",
    "orchestrator",
    "run_judge",
    "JudgeNarration",
    "JudgeResponse",
]
