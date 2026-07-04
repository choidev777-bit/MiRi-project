"""MiriDeps — 오케스트레이터 의존성 주입 컨테이너(RunContext.deps).

요청 1건당 새로 만든다(audience·대상 차주가 요청마다 다름). ScoreService만 기동 1회
상주분을 공유하고, 그 외(governance·rag)는 STAGE 6·2에서 채울 예약 슬롯이다.

`assessment` = 대상 차주의 사전계산 RiskAssessment. runner가 LLM 호출 전에 한 번
결정적으로 산출해 여기 실어 둔다 → ① 도구가 재계산 없이 같은 숫자를 쓰고(드리프트
방지) ② output_validator가 '위기유형 비었는지' 등을 결정값 기준으로 검증한다.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass
class MiriDeps:
    score_service: Any                  # 기동 1회 상주 ScoreService (app.state 공유)
    audience: str = "staff"             # 'staff'(분석 톤) | 'customer'(코칭 톤·숫자 비노출)
    assessment: Any = None              # 사전계산 RiskAssessment | DataUnavailable (대상 차주)
    governance: Any = None              # STAGE 6 GovernanceService 예약
    rag: Any = None                     # STAGE 2 RagService 예약
    # 챗봇 동적 지시문(#8) — 요청별 가게 맥락. instructions로 주입돼 message_history에 안 쌓임(이력 정결).
    instructions_context: str | None = None
