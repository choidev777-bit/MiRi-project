"""STAGE 4 고객 엔드포인트 — 내정보(마스킹)·진단(건강도 4축·정보차단벽)·홈신호·상담 왕복.

박진철(B-HERO-001) = triage D → 고객 status 'consult'. 점수·등급·부실확률은 절대 노출 금지.
LLM OFF(결정적 narration). consult → app_requests → 직원 노출 왕복 검증.
"""
from __future__ import annotations

from app.governance.masking import has_score_leak

_H = {"X-Borrower-Token": "B-HERO-001"}


# ── ① 내 정보(마스킹) ─────────────────────────────────────────────────
def test_customer_me_masked(client):
    me = client.get("/api/customer/me", headers=_H).json()
    assert me["store"]["owner"] == "박진철"
    assert "*" in me["store"]["bizNoMasked"]              # 사업자번호 마스킹
    assert "***" in me["store"]["addrMasked"]             # 주소 상세 마스킹
    ids = {c["id"]: c["state"] for c in me["connections"]}
    assert set(ids) == {"bank", "sales", "area", "ext"}
    assert all(s in ("done", "connect", "none") for s in ids.values())
    assert me["loyalty"]["years"] >= 1


# ── ② 진단(건강도 4축 · 정보차단벽) ────────────────────────────────────
def test_customer_diagnosis_health_axes(client):
    d = client.get("/api/customer/diagnosis", headers=_H).json()
    assert d["status"] == "consult"                       # D → 집중지원(겁주지 않는 표현)
    keys = [a["key"] for a in d["assess"]]
    assert keys == ["sales", "tenure", "repay", "cashflow"]
    for a in d["assess"]:
        assert 0 <= a["score"] <= 100                     # 건강도(높을수록 좋음)
        assert a["state"] in ("safe", "watch", "caution")
    assert d["sales6"]                                     # 히어로 6개월 매출 시계열
    assert d["why"] and d["areaCompare"]


def test_customer_diagnosis_no_score_leak(client):
    d = client.get("/api/customer/diagnosis", headers=_H).json()
    blob = " ".join([
        d["statusLine"], d["lead"], d["summary"],
        *[a["desc"] for a in d["assess"]],
        *[w["lead"] + w["detail"] for w in d["why"]],
    ])
    assert not has_score_leak(blob)                        # 점수·등급·부실확률 미노출
    for banned in ("triage", "부실확률", "연체확률", " D등급", "83점"):
        assert banned not in blob


# ── ③ 홈 신호 ─────────────────────────────────────────────────────────
def test_customer_home_signal(client):
    h = client.get("/api/customer/home-signal", headers=_H).json()
    assert h["headsup"]["title"] and h["headsup"]["desc"]
    assert h["signalSheet"]["rows"] and "chips" in h["signalSheet"]
    blob = h["headsup"]["title"] + h["headsup"]["desc"] + h["signalSheet"]["intro"]
    assert not has_score_leak(blob)


# ── ⑤ 상담 신청 → 직원 노출 왕복 ──────────────────────────────────────
def test_consult_roundtrip(client):
    body = {"purpose": "상환조정", "method": "전화", "time": "내일 오전", "memo": "결제가 몰려서요"}
    r = client.post("/api/customer/consult", json=body, headers=_H).json()
    assert r["ok"] and r["request"]["id"].startswith("REQ-")
    assert r["request"]["purpose"] == "상환 일정 조정" and len(r["nextSteps"]) == 3
    rid = r["request"]["id"]

    # 고객 내역에 노출
    hist = client.get("/api/customer/consult", headers=_H).json()["history"]
    assert any(it["id"] == rid for it in hist)

    # 직원 app-requests에 노출(왕복 핵심)
    reqs = client.get("/api/staff/app-requests").json()["items"]
    assert any(it["borrowerId"] == "B-HERO-001" and "상환" in it["topic"] for it in reqs)
