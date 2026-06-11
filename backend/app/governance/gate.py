"""거버넌스 게이트 — 라우터가 데이터 접근 직전에 부르는 공용 미들웨어 헬퍼 (STAGE 6).

"툴 래퍼/미들웨어 패턴으로 모든 데이터 접근을 감싼다"(로드맵 STAGE 6)의 라우터 측 구현.
한 줄 호출로 ① 행위자 식별(헤더) ② 동의 판정(evaluate) ③ fail-closed 차단(service_stop=503,
purpose_unavailable=403) ④ 감사로그 기록을 끝낸다. 통과한 경우 ConsentDecision을 돌려준다.

행위자 식별(데모 단순화):
  · 직원: `X-RM-Id` 헤더 → actor_role=rm. (본선 세션 토큰 교체)
  · 고객: `X-Borrower-Token` 헤더 → actor_role=customer. 없으면 system.
"""
from __future__ import annotations

from dataclasses import dataclass

from fastapi import HTTPException, Request

from app.governance.schemas import ConsentDecision
from app.governance.service import GovernanceService


@dataclass
class Actor:
    role: str = "system"          # rm | customer | system
    id: str | None = None
    name: str | None = None


def actor_from_request(request: Request, default_role: str = "system") -> Actor:
    """요청 헤더에서 행위자 도출. RM-Id 우선, 없으면 Borrower-Token, 둘 다 없으면 default."""
    rm_id = request.headers.get("X-RM-Id")
    if rm_id:
        return Actor(role="rm", id=rm_id, name=request.headers.get("X-RM-Name"))
    token = request.headers.get("X-Borrower-Token")
    if token:
        return Actor(role="customer", id=token)
    return Actor(role=default_role)


def guard_and_audit(
    gov: GovernanceService, request: Request, *, borrower_id: str, purpose: str,
    action: str, related_screen: str | None = None, default_role: str = "system",
    data_used: str | None = None,
) -> ConsentDecision:
    """동의 게이트 + 감사. service_stop이면 503, purpose_unavailable이면 403(enforce 시)."""
    actor = actor_from_request(request, default_role=default_role)
    decision = gov.evaluate(borrower_id, purpose)

    # 감사는 차단/통과 무관 항상 남긴다(누가 무엇을 시도했는지 추적).
    gov.audit_access(
        borrower_id=borrower_id, action=action, decision=decision,
        actor_role=actor.role, actor_id=actor.id, actor_name=actor.name,
        related_screen=related_screen, data_used=data_used,
    )

    if not decision.allowed and gov.enforce:
        status = 503 if decision.mode == "service_stop" else 403
        raise HTTPException(status_code=status, detail={
            "code": decision.mode, "message": decision.reason,
            "withdrawn_scopes": decision.withdrawn_scopes,
            "missing_scopes": decision.missing_scopes,
        })
    return decision
