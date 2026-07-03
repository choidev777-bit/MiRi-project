"""거버넌스 레이어 (STAGE 6) — 동의·감사·마스킹/정보차단벽의 가로축.

docs/ARCHITECTURE.md·STAGE 6 정합:
  · GovernanceService(service.py): 동의 체크 → 감사로그 → (마스킹) 단일 관문. app.state 상주 +
    MiriDeps 주입.
  · consent.py: consents 테이블 위 fail-closed 판정. **필수 동의 철회 → 서비스 중단**(service_stop),
    기록 부재(미온보딩)는 철회와 구분(unverified 통과+감사).
  · audit.py: append-only 감사로그(누가·언제·왜·무엇을). best-effort(흐름 비차단).
  · masking.py: PII 마스킹 + 정보차단벽(고객 트랙 점수·등급 키 제거) — 순수함수 SSOT.
  · gate.py: 라우터가 데이터 접근 직전 부르는 미들웨어 헬퍼(guard_and_audit).

경계: 점수로직·이재용 코드 0줄 수정. 거버넌스는 흐름을 '감싸기만' 한다(룰이 최종).
"""
from __future__ import annotations

from app.governance.gate import Actor, actor_from_request, guard_and_audit
from app.governance.schemas import (
    AuditEntry,
    ConsentDecision,
    ConsentStatus,
    DataUsageResponse,
)
from app.governance.service import GovernanceService

__all__ = [
    "GovernanceService",
    "ConsentStatus",
    "ConsentDecision",
    "AuditEntry",
    "DataUsageResponse",
    "guard_and_audit",
    "actor_from_request",
    "Actor",
]
