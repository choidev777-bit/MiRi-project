"""GovernanceService — 동의·감사·마스킹을 묶는 거버넌스 단일 관문 (STAGE 6).

data README가 백엔드에 지정한 서비스. 모든 데이터 접근은 이 관문을 거친다:
  evaluate(동의 판정) → [차단/통과] → audit(감사로그) → (트랙별 마스킹은 masking.py).

설계:
  · 상태가 없다(연결을 스스로 열고 닫음) → app.state 상주 + MiriDeps 주입 모두 안전.
    오케스트레이터 도구가 요청 conn 없이도 audit를 남길 수 있게 자기 연결을 쓴다(데모 규모).
  · 점수로직·이재용 코드는 건드리지 않는다. 거버넌스는 '가로축'으로 흐름을 감쌀 뿐.
"""
from __future__ import annotations

from app import config
from app.db.database import get_connection
from app.governance import consent as _consent
from app.governance.audit import read_audit, write_audit
from app.governance.schemas import (
    AuditEntry,
    ConsentDecision,
    ConsentStatus,
    DataUsageItem,
    DataUsageResponse,
)

# 감사 action → 고객 친화 목적(데이터 사용내역 C4). audit.purpose가 있으면 그걸 우선.
_ACTION_PURPOSE = {
    "run_score_check": "조기경보 분석",
    "judge": "위험 진단",
    "recommend": "맞춤 지원 확인",
    "script": "상담 준비",
    "view_consent": "동의 범위 확인",
    "withdraw_consent": "동의 변경",
    "grant_consent": "동의 변경",
    "view_data_usage": "데이터 사용내역 확인",
    "customer_support": "맞춤 지원 확인",
}
_ACTOR_LABEL = {"system": "미리 분석 시스템", "rm": "관계금융 담당자", "customer": "본인"}


class GovernanceService:
    """동의 체크·감사·데이터사용내역의 단일 진입점. db_path는 데모 SQLite(상주 공유)."""

    def __init__(self, db_path=None) -> None:
        self._db_path = db_path or config.DB_PATH
        self.enforce = config.GOVERNANCE_ENFORCE

    # ── 동의 ──────────────────────────────────────────────────────────
    def consent_status(self, borrower_id: str) -> ConsentStatus:
        conn = get_connection(self._db_path)
        try:
            return _consent.consent_status(conn, borrower_id)
        finally:
            conn.close()

    def evaluate(self, borrower_id: str, purpose: str) -> ConsentDecision:
        """목적별 동의 판정(차단/통과 결정값). 게이트가 이 값으로 503 여부를 정한다."""
        conn = get_connection(self._db_path)
        try:
            return _consent.evaluate(conn, borrower_id, purpose)
        finally:
            conn.close()

    def set_consent(self, borrower_id: str, scope: str, granted: bool) -> ConsentStatus:
        """동의 변경(PATCH) — granted 토글 + updated_at 갱신 + 감사로그. 변경 후 현황 반환.

        필수 동의를 끄면 이후 evaluate가 service_stop을 돌려줘 서비스가 중단된다(철회 플로우).
        """
        from app.governance.audit import now_kst_iso

        conn = get_connection(self._db_path)
        try:
            cur = conn.execute(
                "UPDATE consents SET granted = ?, updated_at = ? WHERE borrower_id = ? AND consent_scope = ?",
                (1 if granted else 0, now_kst_iso(), borrower_id, scope),
            )
            conn.commit()
            write_audit(conn, AuditEntry(
                actor_role="customer", actor_id=borrower_id, borrower_id=borrower_id,
                action=("grant_consent" if granted else "withdraw_consent"),
                purpose="동의 변경", related_screen="C4",
                validation_result=("granted" if granted else "withdrawn"),
                data_used=scope,
            ))
            if cur.rowcount == 0:
                # 미존재 스코프는 조용히 무시(현황 재조회로 일관 반환).
                pass
            return _consent.consent_status(conn, borrower_id)
        finally:
            conn.close()

    def set_consent_group(self, borrower_id: str, group_id: str, granted: bool) -> ConsentStatus:
        """그룹토글(고객앱 PATCH {id,agreed}) — 그룹 내 전 스코프를 일괄 변경 + 감사 1건.

        필수 그룹(req·data)을 끄면 이후 evaluate가 service_stop을 돌려준다(철회 플로우).
        """
        from app.governance.audit import now_kst_iso
        from app.governance.consent import GROUP_SCOPES

        scopes = GROUP_SCOPES.get(group_id, [])
        conn = get_connection(self._db_path)
        try:
            now = now_kst_iso()
            for scope in scopes:
                conn.execute(
                    "UPDATE consents SET granted = ?, updated_at = ? "
                    "WHERE borrower_id = ? AND consent_scope = ?",
                    (1 if granted else 0, now, borrower_id, scope),
                )
            conn.commit()
            write_audit(conn, AuditEntry(
                actor_role="customer", actor_id=borrower_id, borrower_id=borrower_id,
                action=("grant_consent" if granted else "withdraw_consent"),
                purpose="동의 변경(그룹)", related_screen="C4",
                validation_result=("granted" if granted else "withdrawn"),
                data_used=f"group={group_id}",
            ))
            return _consent.consent_status(conn, borrower_id)
        finally:
            conn.close()

    # ── 감사 ──────────────────────────────────────────────────────────
    def audit(self, entry: AuditEntry) -> str | None:
        """감사로그 1건 기록(best-effort)."""
        conn = get_connection(self._db_path)
        try:
            return write_audit(conn, entry)
        finally:
            conn.close()

    def audit_access(
        self, *, borrower_id: str, action: str, decision: ConsentDecision,
        actor_role: str = "system", actor_id: str | None = None,
        actor_name: str | None = None, related_screen: str | None = None,
        data_used: str | None = None,
    ) -> str | None:
        """동의 판정 결과를 그대로 감사로그에 박제(validation_result=mode). 게이트 공용."""
        return self.audit(AuditEntry(
            actor_role=actor_role, actor_id=actor_id, actor_name=actor_name,
            borrower_id=borrower_id, action=action, purpose=decision.purpose,
            related_screen=related_screen, validation_result=decision.mode,
            data_used=data_used,
        ))

    # ── 고객 데이터 사용내역(C4) ──────────────────────────────────────
    def data_usage(self, borrower_id: str, *, limit: int = 20) -> DataUsageResponse:
        """감사로그 → 고객 친화 '내 데이터 사용내역'(actor 라벨화, 내부필드 비노출)."""
        conn = get_connection(self._db_path)
        try:
            entries = read_audit(conn, borrower_id, limit=limit)
        finally:
            conn.close()
        items = [
            DataUsageItem(
                usedAt=e.created_at or "",
                purpose=e.purpose or _ACTION_PURPOSE.get(e.action, e.action or "데이터 분석"),
                actor=(e.actor_name if e.actor_role == "rm" and e.actor_name
                       else _ACTOR_LABEL.get(e.actor_role, "미리 분석 시스템")),
                usedData=e.data_used,
                relatedScreen=e.related_screen,
            )
            for e in entries
        ]
        return DataUsageResponse(borrowerId=borrower_id, items=items)
