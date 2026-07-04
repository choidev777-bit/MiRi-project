"""동의 체크 로직 (STAGE 6) — consents 테이블 위의 결정적 판정.

fail-closed 핵심(docs/ARCHITECTURE.md):
  · **필수 동의가 명시적으로 철회(granted=0)되면 서비스 중단**(service_stop).
  · ⚠️ '동의 기록 부재(미온보딩)'는 철회와 **구분**한다 — 부재는 차단하지 않고 unverified로
    통과시키되 감사로그에 남긴다(데모 관용 · 실제 철회만 hard-stop). config.GOVERNANCE_ENFORCE로
    강제 토글.
  · `required` 플래그의 SSOT는 **DB(consents.csv)** — 백엔드가 임계를 재정의하지 않는다.

scope→group 매핑은 고객앱 ⑧ 표시용. 핵심 필수 6 + 선택 2(공개신호·마케팅) — 명세 §0
"필수6~7+선택1"의 6 해석 채택(화면 계약 정합). required 판정 SSOT = SERVICE_CRITICAL_SCOPES.
"""
from __future__ import annotations

import sqlite3

from app.governance.schemas import ConsentDecision, ConsentGroup, ConsentItem, ConsentStatus

# 서비스 중단(fail-closed)을 트리거하는 '핵심 필수' 동의 6종 = 백엔드 정책 SSOT.
#   약관·개인정보·신용·사업자·매출·상권. 이게 빠지면 판단/추천 자체가 불가 → 철회 시 서비스 중단.
#   공개 운영 신호(external)·마케팅은 **선택** — 철회해도 서비스는 계속(해당 기능만 제한).
#   ⚠️ consents.csv는 external을 required=true로 두지만(필자: 김설빈), 고객앱 명세 §0·§1·§2-⑧은
#   '공개 운영 신호 참고'를 선택(opt·미연결 가능)으로 다룬다 → 화면 계약(프론트 렌더)에 맞춰
#   백엔드는 external을 선택으로 취급한다(필수 6 + 선택 2). required 판정 SSOT = 이 정책 상수.
SERVICE_CRITICAL_SCOPES = frozenset({
    "terms", "privacy", "credit_loan_info", "business_store_info",
    "operation_sales_data", "market_public_data",
})

# 고객앱 ⑧ 표시 그룹(req·data·opt) — 명세 §2-⑧ 예시 그룹 형태와 정합(data=2, opt=2).
SCOPE_GROUP: dict[str, str] = {
    "terms": "req",
    "privacy": "req",
    "credit_loan_info": "req",
    "business_store_info": "req",
    "operation_sales_data": "data",
    "market_public_data": "data",
    "external_operation_signal": "opt",      # 공개 운영 신호 = 선택(명세 §2-⑧ opt 그룹)
    "marketing_notifications": "opt",
}
GROUP_LABEL = {"req": "필수 동의", "data": "데이터 연결 동의", "opt": "선택 동의"}
_GROUP_ORDER = ["req", "data", "opt"]

# 그룹 id → 스코프 집합(SCOPE_GROUP 역). 고객앱 PATCH 그룹토글이 그룹 내 전 스코프를 일괄 변경.
GROUP_SCOPES: dict[str, list[str]] = {"req": [], "data": [], "opt": []}
for _scope, _gid in SCOPE_GROUP.items():
    GROUP_SCOPES.setdefault(_gid, []).append(_scope)

# 목적(purpose)별 필요한 동의 스코프 — 게이트가 '이 행동에 어떤 동의가 필요한지' 판단.
#   판단/추천/리뷰신호는 금융·운영·상권 동의를 요구. marketing은 선택 동의를 요구.
PURPOSE_SCOPES: dict[str, list[str]] = {
    "judge": ["credit_loan_info", "business_store_info", "operation_sales_data", "market_public_data"],
    "recommend": ["credit_loan_info", "business_store_info", "operation_sales_data", "market_public_data"],
    "script": ["credit_loan_info", "business_store_info", "operation_sales_data"],
    "verification": ["credit_loan_info", "operation_sales_data"],
    "review_signal": ["external_operation_signal"],
    "market_analysis": ["market_public_data"],
    "marketing": ["marketing_notifications"],
}


def _load_rows(conn: sqlite3.Connection, borrower_id: str) -> list[dict]:
    cur = conn.execute(
        """SELECT consent_scope, consent_name, required, granted, updated_at
             FROM consents WHERE borrower_id = ? ORDER BY consent_scope""",
        (borrower_id,),
    )
    return [dict(r) for r in cur.fetchall()]


def consent_status(conn: sqlite3.Connection, borrower_id: str) -> ConsentStatus:
    """차주 동의 현황 + service_active 판정 + 고객앱 ⑧ 그룹 빌드."""
    rows = _load_rows(conn, borrower_id)
    known = bool(rows)

    # required 판정 SSOT = SERVICE_CRITICAL_SCOPES 정책(DB required 플래그가 아님 — 위 주석).
    items = [
        ConsentItem(
            scope=r["consent_scope"], name=r["consent_name"],
            required=(r["consent_scope"] in SERVICE_CRITICAL_SCOPES),
            granted=bool(r["granted"]), updated_at=r.get("updated_at"),
        )
        for r in rows
    ]
    required_items = [it for it in items if it.required]
    withdrawn_required = [it.scope for it in required_items if not it.granted]
    required_granted = sum(1 for it in required_items if it.granted)
    # 서비스 활성 = 핵심 필수 동의가 하나도 명시적 철회되지 않음(기록 부재는 차단 아님).
    service_active = not withdrawn_required

    # 그룹 빌드(req·data·opt). 그룹.required=전 항목 필수, agreed=전 항목 동의.
    by_group: dict[str, list[ConsentItem]] = {g: [] for g in _GROUP_ORDER}
    for it in items:
        by_group[SCOPE_GROUP.get(it.scope, "opt")].append(it)
    groups: list[ConsentGroup] = []
    for gid in _GROUP_ORDER:
        gitems = by_group[gid]
        if not gitems:
            continue
        groups.append(ConsentGroup(
            id=gid, label=GROUP_LABEL[gid],
            required=all(it.required for it in gitems),
            agreed=all(it.granted for it in gitems),
            items=gitems,
        ))

    return ConsentStatus(
        borrower_id=borrower_id, consent_known=known, service_active=service_active,
        required_total=len(required_items), required_granted=required_granted,
        withdrawn_required=withdrawn_required, groups=groups,
    )


def evaluate(conn: sqlite3.Connection, borrower_id: str, purpose: str) -> ConsentDecision:
    """목적별 데이터 접근 허용 판정. 게이트가 이 값으로 차단/통과를 정한다.

    우선순위: ① 필수동의 철회 → service_stop(전 서비스 중단) ② 목적별 필요 동의 미동의 →
    purpose_unavailable(해당 목적만 불가) ③ 기록 부재 → unverified(통과+감사) ④ 그 외 allow.
    """
    status = consent_status(conn, borrower_id)
    granted = {
        it.scope: it.granted for g in status.groups for it in g.items
    }

    if not status.consent_known:
        return ConsentDecision(
            borrower_id=borrower_id, purpose=purpose, allowed=True, mode="unverified",
            reason="동의 기록 없음(미온보딩) — 데모 통과, 감사로그 기록", consent_known=False,
        )

    if status.withdrawn_required:
        return ConsentDecision(
            borrower_id=borrower_id, purpose=purpose, allowed=False, mode="service_stop",
            reason="필수 동의가 철회되어 서비스를 중단합니다(동의 재확인 필요).",
            withdrawn_scopes=status.withdrawn_required,
        )

    needed = PURPOSE_SCOPES.get(purpose, [])
    missing = [s for s in needed if not granted.get(s, False)]
    if missing:
        return ConsentDecision(
            borrower_id=borrower_id, purpose=purpose, allowed=False, mode="purpose_unavailable",
            reason=f"'{purpose}' 목적에 필요한 동의가 없어 해당 기능만 제한됩니다.",
            missing_scopes=missing,
        )

    return ConsentDecision(
        borrower_id=borrower_id, purpose=purpose, allowed=True, mode="allow",
        reason="동의 범위 내 접근 허용",
    )
