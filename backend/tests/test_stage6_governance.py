"""STAGE 6(거버넌스) 결정적 정합 테스트.

검증 대상:
  1) 동의 현황: B-HERO-001 필수 7건 granted → service_active, 그룹 req/data/opt 구성.
  2) fail-closed: 필수 동의 명시 철회(granted=0) → evaluate=service_stop(차단). 기록 부재는 unverified(통과).
  3) 마스킹/정보차단벽: PII 마스킹 + 고객 트랙 점수·등급 키 제거(순수함수).
  4) 감사로그: append + 조회.
  5) 엔드포인트: 동의 조회·데이터사용내역(읽기) + 서비스중단(503) 통합.

mutation(철회) 테스트는 **임시 DB**에서만 수행 → 공유 miri.db를 더럽히지 않는다.
"""
from __future__ import annotations

import pytest

from app.db.seed import seed_all
from app.governance import GovernanceService
from app.governance import masking
from app.governance.audit import write_audit, read_audit
from app.governance.schemas import AuditEntry
from app.db.database import get_connection

ANCHOR = "B-HERO-001"


@pytest.fixture()
def gov_db(tmp_path):
    """시드된 임시 SQLite + 그 위의 GovernanceService(공유 DB 비파괴)."""
    db = tmp_path / "gov_test.db"
    seed_all(str(db))
    return GovernanceService(str(db)), str(db)


# ── 1) 동의 현황 ─────────────────────────────────────────────────────
def test_consent_status_service_active(gov_db):
    gov, _ = gov_db
    st = gov.consent_status(ANCHOR)
    assert st.consent_known and st.service_active
    # 핵심 필수 6(약관·개인정보·신용·사업자·매출·상권), 선택 2(공개신호·마케팅) — 명세 §2-⑧ 정합.
    assert st.required_total == 6 and st.required_granted == 6
    assert not st.withdrawn_required
    gids = {g.id for g in st.groups}
    assert gids == {"req", "data", "opt"}
    opt = next(g for g in st.groups if g.id == "opt")
    assert opt.required is False              # 선택 동의(공개 운영 신호 + 마케팅)
    assert len(opt.items) == 2               # 명세 §2-⑧ opt 그룹 = 2건
    data = next(g for g in st.groups if g.id == "data")
    assert data.required is True and len(data.items) == 2  # 매출·상권 (명세 data 그룹 = 2건)


# ── 2) fail-closed (필수 동의 철회 → 서비스 중단) ───────────────────
def test_withdraw_required_triggers_service_stop(gov_db):
    gov, _ = gov_db
    assert gov.evaluate(ANCHOR, "judge").mode == "allow"

    st = gov.set_consent(ANCHOR, "privacy", False)   # 필수 동의 철회
    assert not st.service_active and "privacy" in st.withdrawn_required

    dec = gov.evaluate(ANCHOR, "judge")
    assert dec.allowed is False and dec.mode == "service_stop"
    assert "privacy" in dec.withdrawn_scopes

    # 복구하면 다시 통과(철회 플로우 가역)
    gov.set_consent(ANCHOR, "privacy", True)
    assert gov.evaluate(ANCHOR, "judge").mode == "allow"


def test_absent_consent_is_unverified_not_blocked(gov_db):
    """동의 기록 부재(미온보딩)는 철회와 구분 — 차단하지 않고 unverified로 통과."""
    gov, _ = gov_db
    dec = gov.evaluate("NO_SUCH_BORROWER", "judge")
    assert dec.allowed is True and dec.mode == "unverified" and dec.consent_known is False


def test_purpose_unavailable_for_optional_scope(gov_db):
    """선택 동의(marketing) 미동의 → 해당 목적만 제한(purpose_unavailable), 서비스중단 아님."""
    gov, _ = gov_db
    gov.set_consent(ANCHOR, "marketing_notifications", False)
    dec = gov.evaluate(ANCHOR, "marketing")
    assert dec.allowed is False and dec.mode == "purpose_unavailable"
    assert "marketing_notifications" in dec.missing_scopes
    # 분석(judge)은 영향 없음
    assert gov.evaluate(ANCHOR, "judge").mode == "allow"


# ── 3) 마스킹 / 정보차단벽 ───────────────────────────────────────────
def test_pii_masking():
    assert masking.mask_business_no("402-12-34567") == "402-**-****"
    assert masking.mask_address("전북 정읍시 수성동 123-4") == "전북 정읍시 수성동 ***"
    assert masking.mask_name("박진철") == "박*철"
    assert masking.mask_name("김민") == "김*"


def test_info_barrier_strips_internal_fields():
    payload = {"status": "caution", "score": 83, "triage": "D",
               "cards": [{"title": "x", "score": 5}], "forecast": {"m3": 76}}
    out = masking.strip_internal_fields(payload)
    assert out == {"status": "caution", "cards": [{"title": "x"}]}
    assert "score" not in out and "triage" not in out and "forecast" not in out


def test_score_leak_detector():
    # 어휘 substring(숫자 없이도 누수 — 고객이 봐선 안 될 모델 내부 표현)
    assert masking.has_score_leak("부실확률이 높습니다") is True
    assert masking.has_score_leak("위험점수 83점") is True
    assert masking.has_score_leak("미리 챙기면 좋은 신호가 있어요") is False
    # Fix 2 강화판 — substring이 놓치던 값·백분위·약어까지 탐지
    assert masking.has_score_leak("부도확률 30%예요") is True
    assert masking.has_score_leak("상위 15% 수준입니다") is True
    assert masking.has_score_leak("신용점수 700점대예요") is True
    assert masking.has_score_leak("PD 0.9 입니다") is True
    assert masking.has_score_leak("B등급이에요") is True
    # 정상 코칭 문장은 통과(오탐 없음: '점검'의 '점'은 숫자 없어 미탐)
    assert masking.has_score_leak("매출 흐름을 미리 점검하면 좋아요") is False


# ── 4) 감사로그 ──────────────────────────────────────────────────────
def test_audit_write_and_read(gov_db):
    _, db = gov_db
    conn = get_connection(db)
    try:
        log_id = write_audit(conn, AuditEntry(
            actor_role="rm", actor_id="RM-001", borrower_id=ANCHOR,
            action="judge", purpose="위험 진단", validation_result="allow",
        ))
        assert log_id
        rows = read_audit(conn, ANCHOR, limit=10)
        assert any(r.action == "judge" and r.borrower_id == ANCHOR for r in rows)
    finally:
        conn.close()


# ── 5) 엔드포인트(통합) ──────────────────────────────────────────────
def test_endpoint_customer_consent(client):
    r = client.get("/api/customer/consent")
    assert r.status_code == 200
    body = r.json()
    assert body["service_active"] is True
    assert {g["id"] for g in body["groups"]} == {"req", "data", "opt"}


def test_endpoint_data_usage(client):
    r = client.get("/api/customer/data-usage")
    assert r.status_code == 200
    assert isinstance(r.json()["items"], list)


def test_endpoint_staff_consent(client):
    r = client.get(f"/api/staff/borrowers/{ANCHOR}/consent")
    assert r.status_code == 200 and r.json()["service_active"] is True


# ── 6) 손질: 그룹토글(PATCH) · 연결 응답 래핑(connect) ──────────────
def test_set_consent_group_toggle(gov_db):
    """그룹토글: opt(선택) off는 서비스 유지, req(필수) off는 service_stop(가역)."""
    gov, _ = gov_db
    st = gov.set_consent_group(ANCHOR, "opt", False)      # 선택 그룹 철회
    assert st.service_active                                # 선택은 서비스 유지
    opt = next(g for g in st.groups if g.id == "opt")
    assert opt.agreed is False

    st = gov.set_consent_group(ANCHOR, "req", False)       # 필수 그룹 철회
    assert not st.service_active and st.withdrawn_required
    gov.set_consent_group(ANCHOR, "req", True)             # 복구
    assert gov.consent_status(ANCHOR).service_active


def test_endpoint_patch_consent_group(client):
    """PATCH {id,agreed} 그룹토글 — 비파괴(opt off→on 복원). 응답 groups 포함."""
    off = client.patch("/api/customer/consent", json={"id": "opt", "agreed": False})
    assert off.status_code == 200
    opt = next(g for g in off.json()["groups"] if g["id"] == "opt")
    assert opt["agreed"] is False
    on = client.patch("/api/customer/consent", json={"id": "opt", "agreed": True})   # 복원
    assert next(g for g in on.json()["groups"] if g["id"] == "opt")["agreed"] is True


def test_endpoint_connect_wrap(client):
    """connect 응답 래핑 {ok, connection{id,name,desc,state:'done'}}."""
    r = client.post("/api/customer/connect", json={"id": "ext"})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    conn = body["connection"]
    assert conn["id"] == "ext" and conn["state"] == "done" and conn["name"]
    assert client.post("/api/customer/connect", json={"id": "nope"}).status_code == 400


def test_endpoint_service_stop_blocks_judge(client, monkeypatch, tmp_path):
    """필수 동의 철회 상태의 임시 거버넌스를 주입 → 판단 요청이 503으로 차단되는지(통합)."""
    db = tmp_path / "stop.db"
    seed_all(str(db))
    gov = GovernanceService(str(db))
    gov.set_consent(ANCHOR, "credit_loan_info", False)   # 필수 철회
    monkeypatch.setattr(client.app.state, "governance", gov)

    r = client.get(f"/api/judge/{ANCHOR}?audience=staff")
    assert r.status_code == 503
    detail = r.json()["detail"]
    assert detail["code"] == "service_stop"
