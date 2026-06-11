"""STAGE 7(리뷰 하이브리드) 결정적 정합 테스트.

검증 대상:
  1) 비정형 신호 레이어: B-HERO-001 월별 rv_* 추세 + 모델 밖(modelIntegrated=false) 명시.
  2) 위기유형 매핑: 현금경색 선행신호(rv_portion_menu_shrink)가 추세에 존재.
  3) 운영건강도 채점(결정적 폴백, LLM off): 폐업=1 · 양축소=2 · 긍정=5 · 중립=3.
  4) 이진 신호 추출(결정적 폴백).
  5) 엔드포인트(review-signals·score·extract) 통합.

conftest `_llm_off`(autouse)로 LLM 차단 → scorer는 결정적 키워드 폴백을 탄다(헤르메틱).
"""
from __future__ import annotations

import asyncio

from app.review import build_signal_layer, extract_signals, score_review
from app.review.schemas import SIGNAL_META

ANCHOR = "B-HERO-001"


# ── 1·2) 비정형 신호 레이어 ──────────────────────────────────────────
def test_signal_layer_anchor():
    layer = build_signal_layer(ANCHOR)
    assert layer.available and layer.trend
    assert layer.modelIntegrated is False           # frozen 모델 미반영(별도 레이어)
    assert layer.note and layer.asOfMonth
    # 모든 신호값은 0~1
    for pt in layer.trend:
        assert all(0.0 <= v <= 1.0 for v in pt.signals.values())


def test_signal_layer_has_cashgap_signal_in_trend():
    """현금경색 선행신호(양·메뉴 축소)가 위기 아크 어느 달엔가 양(>0)으로 나타난다."""
    layer = build_signal_layer(ANCHOR)
    peak = max(pt.signals.get("rv_portion_menu_shrink", 0.0) for pt in layer.trend)
    assert peak > 0.0
    assert SIGNAL_META["rv_portion_menu_shrink"]["crisis"] == "현금경색"


def test_signal_layer_respects_anchor_month():
    """레이어가 데모 앵커월(config.ANCHOR_MONTH)까지로 절단 — 미래 회복월이 표면화되지 않는다."""
    from app import config

    layer = build_signal_layer(ANCHOR)
    assert layer.asOfMonth is not None and layer.asOfMonth <= config.ANCHOR_MONTH
    assert all(pt.month <= config.ANCHOR_MONTH for pt in layer.trend)


def test_signal_layer_anchor_override():
    """anchor_month override로 다른 시점 검수 가능(미래 월 명시 시 그 시점까지 노출)."""
    full = build_signal_layer(ANCHOR, anchor_month="2026-06")
    anchored = build_signal_layer(ANCHOR)   # 기본 2025-10
    assert full.asOfMonth and anchored.asOfMonth
    assert full.asOfMonth > anchored.asOfMonth


def test_signal_layer_unknown_borrower():
    layer = build_signal_layer("NO_SUCH_BORROWER")
    assert layer.available is False and layer.trend == []


# ── 3) 운영건강도(결정적 폴백) ──────────────────────────────────────
def test_score_closure_is_risk():
    s = asyncio.run(score_review("두 번이나 갔는데 문 닫혀 헛걸음. 장사 접으셨나…"))
    assert s.method == "deterministic" and s.llmEnabled is False
    assert s.score == 1 and "폐업언급" in s.signals


def test_score_portion_shrink():
    s = asyncio.run(score_review("예전엔 반찬도 푸짐했는데 요즘 양이 확 줄었네요. 사장님 바뀌었나?"))
    assert s.score == 2 and "양메뉴축소" in s.signals


def test_score_positive_revisit():
    s = asyncio.run(score_review("오픈 때부터 단골인데 여전히 맛있어요. 점심엔 웨이팅도 있고."))
    assert s.score == 5 and "긍정재방문" in s.signals


def test_score_neutral():
    s = asyncio.run(score_review("그냥 평범했어요. 위치가 좀 애매하네."))
    assert s.score == 3 and s.confidence <= 0.5


def test_score_negated_positive_not_high():
    """부정된 긍정('안 맛있')이 substring 오탐으로 만점 되지 않는다(키워드 충돌 회귀 방지)."""
    s = asyncio.run(score_review("안 맛있어요. 다신 안 갈래요."))
    assert s.score < 5 and "긍정재방문" not in s.signals


# ── 4) 이진 신호 추출(결정적 폴백) ──────────────────────────────────
def test_extract_signals_deterministic():
    sig = asyncio.run(extract_signals("요즘 양이 확 줄었어요"))
    assert sig.portion_menu_shrink is True and sig.method == "deterministic"
    sig2 = asyncio.run(extract_signals("근처 새 가게가 생겨서 손님이 없더라"))
    assert sig2.competition is True and sig2.low_traffic is True


# ── 5) 엔드포인트(통합) ──────────────────────────────────────────────
def test_endpoint_review_signals(client):
    r = client.get(f"/api/staff/borrowers/{ANCHOR}/review-signals")
    assert r.status_code == 200
    body = r.json()
    assert body["modelIntegrated"] is False and body["available"] is True
    assert isinstance(body["trend"], list) and body["trend"]


def test_endpoint_review_score(client):
    r = client.post("/api/review/score", json={"text": "단골인데 여전히 맛있어요. 웨이팅도 있어요."})
    assert r.status_code == 200
    body = r.json()
    assert 1 <= body["score"] <= 5 and body["method"] == "deterministic"


def test_endpoint_review_extract(client):
    r = client.post("/api/review/extract", json={"text": "양이 확 줄었고 근처에 경쟁점도 생겼어요"})
    assert r.status_code == 200
    body = r.json()
    assert body["portion_menu_shrink"] is True and body["competition"] is True


def test_endpoint_review_score_empty_400(client):
    r = client.post("/api/review/score", json={"text": "   "})
    assert r.status_code == 400
