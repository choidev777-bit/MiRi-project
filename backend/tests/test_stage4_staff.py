"""STAGE 4 직원 엔드포인트 — 목록·상세·상태변경·상담준비 기록·검증 model{}.

client 픽스처(lifespan 포함)로 상주 리소스(ScoreService·products·governance)를 빌드.
LLM은 OFF(결정적). 박진철(B-HERO-001) 앵커 = D·score≈90·arche cashgap SSOT (28피처 재고정).
"""
from __future__ import annotations

import time


# ── ① 목록 ────────────────────────────────────────────────────────────
def test_borrowers_list_batch(client):
    r = client.get("/api/staff/borrowers")
    assert r.status_code == 200
    body = r.json()
    assert body["total"] >= 90                       # 포트폴리오 90+heroes
    items = body["items"]
    assert items and items[0]["score"] >= items[-1]["score"]   # 위험 우선 정렬
    hero = next(b for b in items if b["id"] == "B-HERO-001")
    assert hero["grade"] == "D" and hero["arche"] == "cashgap"
    assert 85 <= hero["score"] <= 95
    # 필수 필드 계약
    for k in ("name", "owner", "region", "rm", "delta", "status", "reasonLead", "action"):
        assert k in hero


def test_borrowers_filter_grade_and_attn(client):
    d = client.get("/api/staff/borrowers", params={"filter": "D"}).json()
    assert all(b["grade"] == "D" for b in d["items"])
    attn = client.get("/api/staff/borrowers", params={"filter": "attn"}).json()
    assert all(b["grade"] in ("C", "D") or b["delta"] >= 6 or b["status"] == "reopen"
               for b in attn["items"])


# ── ② 상세(판단+행동 통합) ────────────────────────────────────────────
def test_borrower_detail_hero(client):
    r = client.get("/api/staff/borrowers/B-HERO-001")
    assert r.status_code == 200
    d = r.json()
    assert d["grade"] == "D" and d["arche"] == "cashgap" and 85 <= d["score"] <= 95
    assert d["forecast"]["m3"] <= d["forecast"]["m12"]   # 위험 누적(호라이즌 독립모델이라 m6 미세 역전 허용)
    assert len(d["trend"]) == 12
    assert d["shap"] and d["shap"][0]["impact"] == 100
    assert d["evidence"]["finance"] and len(d["evidence"]["finance"][0]) == 3
    assert d["finance"] and any(f["lead"] for f in d["finance"])
    assert d["blocked"]                               # D 차단 투명 노출
    assert len(d["checklist"]) == 4
    assert d["ai"] and d["draft"]


def test_borrower_detail_unknown_404(client):
    assert client.get("/api/staff/borrowers/NOPE-999").status_code == 404


# ── ③ 상태 변경 ───────────────────────────────────────────────────────
def test_status_change_and_reflect(client):
    r = client.post("/api/staff/borrowers/B-PORT-001/status", json={"status": "confirmed"})
    assert r.status_code == 200 and r.json() == {"id": "B-PORT-001", "status": "confirmed"}
    # 목록에 반영(프로필 status는 DB에서 매 요청 조회)
    items = client.get("/api/staff/borrowers").json()["items"]
    assert next(b for b in items if b["id"] == "B-PORT-001")["status"] == "confirmed"
    assert client.post("/api/staff/borrowers/B-PORT-001/status",
                       json={"status": "bogus"}).status_code == 400


# ── ④ MiRi 분석 트리거 ────────────────────────────────────────────────
def test_analyze_trigger_batch_and_live(client):
    """POST /analyze: ML 배치 재빌드 + C/D 상위 N명 라이브 판단. LLM OFF → 결정적 폴백."""
    r = client.post("/api/staff/analyze")
    assert r.status_code == 200
    body = r.json()
    assert body["analyzed"] >= 90                     # 전 차주 배치 평가
    assert body["llmEnabled"] is False                # conftest가 LLM OFF 강제
    assert body["agentToolCalled"] is False           # LLM OFF → 도구 호출 아님(정직 보고)
    brief = body["brief"]
    assert brief and brief["fallback"] is True        # 결정적 총평
    assert brief["headline"] and brief["summary"]     # 총평은 폴백에도 채워진다
    live = body["live"]
    assert 1 <= len(live) <= 3                        # ANALYZE_LIVE_TOP_N 기본 3
    for x in live:
        assert x["grade"] in ("C", "D")               # 상위 위험만 라이브
        assert x["headline"]                          # 폴백 서술도 헤드라인은 채워진다
        assert x["llmLive"] is False                  # LLM OFF → 라이브 생성 아님(정직 보고)
    assert body["elapsedMs"] >= 0


def test_analyze_keeps_anchor_consistent(client):
    """분석(패널 재빌드) 후에도 목록 점수·앵커 서사(B-HERO-001=D)가 그대로다."""
    before = {b["id"]: b["score"] for b in client.get("/api/staff/borrowers").json()["items"]}
    assert client.post("/api/staff/analyze").status_code == 200
    items = client.get("/api/staff/borrowers").json()["items"]
    hero = next(b for b in items if b["id"] == "B-HERO-001")
    assert hero["grade"] == "D" and 85 <= hero["score"] <= 95
    after = {b["id"]: b["score"] for b in items}
    assert before == after                            # 재빌드 = 같은 피처스토어 SSOT → 동일 점수


# ── ⑥ 상담준비 기록 CRUD ──────────────────────────────────────────────
def test_prep_records_crud(client):
    rec = {
        "id": "rec_test_001", "caseId": "B-HERO-001", "name": "정읍 한식당",
        "owner": "박진철", "grade": "D", "score": 83, "horizon": "3개월 내",
        "reasons": ["고정비 미납 부담"], "actions": ["상담 일정 제안"],
        "finance": [{"title": "개인사업자대출119", "type": "extend", "org": "서민금융진흥원",
                     "limit": "기존 잔액", "rate": "저리", "term": "6~12개월", "reason": "부담완화",
                     "lead": True}],
        "script": "① 인사", "draft": "안내문", "memo": "", "status": "ready",
        "completedAt": int(time.time() * 1000),
    }
    assert client.post("/api/staff/prep-records", json=rec).status_code == 200
    lst = client.get("/api/staff/prep-records").json()["items"]
    assert any(r["id"] == "rec_test_001" for r in lst)
    one = client.get("/api/staff/prep-records/rec_test_001").json()
    assert one["caseId"] == "B-HERO-001" and one["finance"][0]["type"] == "extend"
    # PATCH memo·status
    p = client.patch("/api/staff/prep-records/rec_test_001",
                     json={"memo": "6/12 통화 완료", "status": "done"}).json()
    assert p["memo"] == "6/12 통화 완료" and p["status"] == "done"
    assert client.get("/api/staff/prep-records/NOPE").status_code == 404


# ── ③ 상담신청 + ⑦ 검증 model ─────────────────────────────────────────
def test_app_requests_shape(client):
    body = client.get("/api/staff/app-requests").json()
    assert "items" in body and isinstance(body["items"], list)


def test_verification_has_model(client):
    v = client.get("/api/staff/verification").json()
    assert "model" in v
    m = v["model"]
    for k in ("auc", "recall", "precision", "updatedAt", "version"):
        assert k in m
    assert 0 <= m["auc"] <= 1 and 0 <= m["recall"] <= 1
