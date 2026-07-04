"""STAGE 2(행동) 결정적 정합 테스트.

검증 대상:
  1) RAG 의미검색이 의도한 제도군을 상위로 올린다(용도 B).
  2) fail-closed: D등급 신규대출은 blocked_triage가 비어 있어도 차단된다(안전망).
  3) 추천: 앵커(박진철) 결정적 산출 — 위기유형·자금용도·Top2~3·차단 노출.
  4) 고객 투영: 숫자·등급·차단 사유가 새지 않는다.
  5) 엔드포인트가 응답한다(통합).
"""
from __future__ import annotations

import asyncio

ANCHOR = "B-HERO-001"


# ── 1) RAG ───────────────────────────────────────────────────────────
def test_rag_retrieves_relief_for_repayment_query(rag):
    hits = asyncio.run(rag.retrieve("상환 부담을 줄이고 싶어요", top_k=3))
    assert hits, "검색 결과가 비면 안 됨"
    types = {h.document.metadata["product_type"] for h in hits}
    # 상환부담 질의 → 부담완화/채무조정 계열이 상위에 잡혀야 함
    assert types & {"부담완화", "채무조정"}, f"부담완화/채무조정 미포함: {types}"


def test_rag_grounding_lookup_by_id(rag):
    g = rag.ground_texts(["loan119_private_business_2026", "no_such_id"])
    assert "loan119_private_business_2026" in g
    assert "no_such_id" not in g, "없는 product_id는 grounding에서 빠져야(지어내기 금지)"


def test_rag_metadata_carries_conditions(rag):
    """챗봇 조건 안내: metadata에 한도·금리·자격 필드가 실리고, 등급(triage) 어휘 키는 없다.

    햇살론119(값 채워진 상품) → 실값 / 개인사업자대출119(TODO→None 흡수) → None 유지(지어내기 금지).
    """
    filled = rag.get_document("sunshine119_2026").metadata
    assert filled["limit_max_10k"] == 2000
    assert "6~7%" in filled["interest_rate_pct"]
    assert "triage_policy" not in filled and "recommended_triage" not in filled
    todo = rag.get_document("loan119_private_business_2026").metadata
    assert todo["limit_max_10k"] is None, "TODO 미상값은 None 유지(지어내기 금지)"


def test_format_conditions_customer_safe(products):
    """조건 포매터: 값 있으면 구체 라인, 한도·금리 둘 다 미상이면 '공고 확인 필요' 1줄.

    전 상품 코퍼스의 조건 라인을 has_score_leak로 실행 검증(정보차단벽 — 고객 트랙에 그대로 나감).
    """
    from app.governance.masking import has_score_leak
    from app.rag.corpus import build_corpus
    from app.rag.tools import _UNKNOWN_TERMS_NOTE, format_conditions

    # 값 있는 상품 → 구체 라인
    filled = format_conditions({"limit_max_10k": 2000, "interest_rate_pct": "연 6~7% 수준",
                                "region_allow": ["전국"]})
    assert "한도 최대 2,000만원" in filled
    assert any("연 6~7%" in ln for ln in filled)
    assert _UNKNOWN_TERMS_NOTE not in filled
    # 한도·금리 미상 → 공고 안내로 대체(지어내지 않음)
    unknown = format_conditions({"limit_max_10k": None, "interest_rate_pct": None,
                                 "region_allow": ["전북"]})
    assert _UNKNOWN_TERMS_NOTE in unknown
    # 실제 21개 상품 전체 — 어떤 조건 라인도 점수·등급·확률 누수가 없어야(정보차단벽)
    for doc in build_corpus(products):
        lines = format_conditions(doc.metadata)
        assert lines, f"{doc.id}: 조건 라인이 비면 안 됨(최소 공고 안내)"
        blob = " ".join(lines)
        assert not has_score_leak(blob), f"{doc.id}: 조건 라인 누수 — {blob}"
        assert "TODO" not in blob, f"{doc.id}: 미상 sentinel이 고객 라인에 노출 — {blob}"


# ── 2) fail-closed (안전망) ──────────────────────────────────────────
def _new_loan_product(blocked_triage):
    """blocked_triage를 인자로 받는 합성 new_debt 상품(자격 무제한)."""
    import products as P

    return P.Product.model_validate({
        "product_id": "TEST_NEW_LOAN",
        "name": "테스트 신규대출",
        "source": "테스트",
        "product_type": "은행대출",
        "debt_category": "new_debt",
        "fund_purpose": ["운전"],
        "target_business": ["소상공인"],
        "eligibility": {"industry_allow": "전체", "region_allow": ["전국"]},
        "triage_policy": {
            "recommended_triage": ["A", "B"],
            "blocked_triage": blocked_triage,
            "customer_visible_triage": ["A", "B"],
        },
    })


def _simple_row():
    return {
        "borrower_id": "TEST", "monthly_sales_10k": 300.0, "biz_age_years": 5.0,
        "overdue_history_count": 0.0, "province": "전라북도", "city": "정읍시",
    }


def test_fail_closed_blocks_d_new_debt_even_without_blocked_triage():
    """설빈이 blocked_triage에 D를 빠뜨려도 D+new_debt는 차단(방어선)."""
    from app.action import matcher

    # blocked_triage 비어 있음 → 오직 fail-closed 안전규칙만이 막을 수 있음
    products = [_new_loan_product(blocked_triage=[])]
    mr = matcher.match_for_borrower(_simple_row(), "D", ["현금경색"], products, audience="employee")

    assert mr.visible == [], "D 신규대출이 노출되면 안 됨(fail-closed)"
    assert len(mr.blocked) == 1
    p, reason = mr.blocked[0]
    assert p.product_id == "TEST_NEW_LOAN"
    assert "신규대출" in reason and "fail-closed" in reason, f"차단 사유: {reason}"


def test_non_d_grade_allows_new_debt():
    """A등급이면 같은 신규대출은 노출(차단은 D 안전규칙 한정)."""
    from app.action import matcher

    products = [_new_loan_product(blocked_triage=[])]
    mr = matcher.match_for_borrower(_simple_row(), "A", [], products, audience="employee")
    assert [p.product_id for p in mr.visible] == ["TEST_NEW_LOAN"]
    assert mr.blocked == []


# ── 3) 추천(앵커 결정적) ─────────────────────────────────────────────
def test_recommend_anchor_staff(score_service, products, rag):
    from app.action import recommend_for_borrower

    reco = asyncio.run(
        recommend_for_borrower(score_service, products, ANCHOR, audience="staff", rag=rag)
    )
    assert reco.available
    assert reco.triage == "D"
    assert "현금경색" in reco.crisis_type
    assert reco.fund_purpose == ["운전"]
    assert not reco.is_fallback
    assert 1 <= len(reco.finance) <= 3, "Top2~3 압축"
    assert reco.finance[0].lead is True and all(not f.lead for f in reco.finance[1:])
    assert reco.blocked, "D 차주는 차단 상품이 직원에게 노출돼야(투명성)"
    assert all(b.reason for b in reco.blocked)
    assert reco.care_actions and reco.follow_ups and reco.summary
    # 결정적 사유에 위기 초점이 들어간다(LLM off)
    assert "현금경색" in reco.finance[0].reason


def test_recommend_unknown_borrower_safe(score_service, products):
    from app.action import recommend_for_borrower

    reco = asyncio.run(
        recommend_for_borrower(score_service, products, "NO_SUCH_ID", audience="staff")
    )
    assert reco.available is False and reco.reason


# ── 4) 고객 투영(거버넌스) ───────────────────────────────────────────
def test_customer_support_hides_numbers_and_blocked(score_service, products, rag):
    from app.action import recommend_for_borrower
    from app.action.recommend import to_customer_support

    reco = asyncio.run(
        recommend_for_borrower(score_service, products, ANCHOR, audience="customer", rag=rag)
    )
    assert reco.blocked == [], "고객 트랙은 차단 사유를 숨긴다"
    cs = to_customer_support(reco)
    assert cs.cards, "고객 카드가 비면 안 됨"
    blob = cs.lead + cs.note + " ".join(c.purpose + c.title + c.desc for c in cs.cards)
    for banned in ("triage", "D등급", "점수", "부실확률"):
        assert banned not in blob, f"고객 화면 금지어 노출: {banned}"


# ── 5) 엔드포인트(통합) ──────────────────────────────────────────────
def test_endpoint_staff_recommendation(client):
    r = client.get(f"/api/staff/borrowers/{ANCHOR}/recommendation")
    assert r.status_code == 200
    body = r.json()
    assert body["available"] and body["finance"] and body["blocked"]


def test_endpoint_customer_support(client):
    r = client.get("/api/customer/support")
    assert r.status_code == 200
    body = r.json()
    assert "cards" in body and isinstance(body["cards"], list)
    assert "blocked" not in body  # 고객 응답 스키마엔 차단 필드 자체가 없음


def test_endpoint_script_generate(client):
    r = client.post("/api/staff/script:generate", json={"caseId": ANCHOR})
    assert r.status_code == 200
    body = r.json()
    assert body["script"].strip()
    # 결정적 골격 단계 마커
    assert "①" in body["script"] and "⑤" in body["script"]
