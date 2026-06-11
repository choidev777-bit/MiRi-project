"""오케스트레이터 입출력 스키마.

- JudgeNarration : LLM이 생성하는 **자연어 판단**(output_type). 결정적 숫자가 아니라
  그 숫자를 케어 관점으로 풀어쓴 표현 레이어. 근거(SHAP) 밖을 지어내면 안 된다.
- JudgeResponse  : 엔드포인트가 프론트로 내보내는 봉투. 결정적 원본(assessment) +
  LLM 서술(narration) + 가용성·LLM 활성 플래그.
"""
from __future__ import annotations

from pydantic import BaseModel, Field


class JudgeNarration(BaseModel):
    """LLM 자연어 판단(케어 톤). 직원앱 `ai`·고객앱 진단 `summary`의 원천."""

    headline: str = Field(description="한 줄 상태 요약. 고객 트랙은 숫자·등급 금지.")
    summary: str = Field(description="2~3문장 케어 톤 해석. SHAP 근거 안에서만 서술.")
    reason_lines: list[str] = Field(
        default_factory=list,
        description="핵심 근거 1~3줄. assess_borrower가 준 위험요인 라벨에 기반.",
    )
    fallback: bool = Field(
        default=False,
        description="위기유형이 비어 특정 위기를 단정하지 않고 '일반 경영안정 점검+직원검토'로 처리한 경우 true.",
    )


class JudgeResponse(BaseModel):
    """판단 엔드포인트 응답 봉투."""

    borrower_id: str
    available: bool                      # 데이터 부족이면 False(안전 종료)
    audience: str                        # staff | customer
    llm_enabled: bool                    # False면 narration은 결정적 폴백 서술
    assessment: dict | None = None       # 모델 어휘 원본(직원) / 마스킹 dict(고객) / None
    narration: JudgeNarration | None = None
    reason: str | None = None            # available=False 사유(DataUnavailable.reason)
