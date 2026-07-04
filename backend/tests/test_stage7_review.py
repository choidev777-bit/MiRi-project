"""STAGE 7(리뷰 하이브리드) 결정적 정합 테스트.

검증 대상:
  1) 리뷰 신호 레이어: B-HERO-001 월별 rv_* 추세 + 모델 반영(modelIntegrated=true) 명시.
  2) 위기유형 매핑: 현금경색 선행신호(rv_portion_menu_shrink)가 추세에 존재.
  3) 이진 신호 추출(결정적 폴백).
  4) 엔드포인트(review-signals·extract) 통합.

conftest `_llm_off`(autouse)로 LLM 차단 → scorer는 결정적 키워드 폴백을 탄다(헤르메틱).
"""
from __future__ import annotations

import asyncio

from app.review import build_signal_layer, extract_signals
from app.review.schemas import SIGNAL_META

ANCHOR = "B-HERO-001"


# ── 1·2) 비정형 신호 레이어 ──────────────────────────────────────────
def test_signal_layer_anchor():
    layer = build_signal_layer(ANCHOR)
    assert layer.available and layer.trend
    assert layer.modelIntegrated is True            # rv_* 모델 반영(28피처)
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
    """anchor_month override로 다른 시점 검수 가능(과거 월 명시 시 그 시점까지 절단)."""
    full = build_signal_layer(ANCHOR)                        # 기본 = 앵커 2026-06
    early = build_signal_layer(ANCHOR, anchor_month="2025-12")
    assert full.asOfMonth and early.asOfMonth
    assert early.asOfMonth < full.asOfMonth


def test_signal_layer_unknown_borrower():
    layer = build_signal_layer("NO_SUCH_BORROWER")
    assert layer.available is False and layer.trend == []


# ── 3) 이진 신호 추출(결정적 폴백) ──────────────────────────────────
def test_extract_signals_deterministic():
    sig = asyncio.run(extract_signals("요즘 양이 확 줄었어요"))
    assert sig.portion_menu_shrink is True and sig.method == "deterministic"
    sig2 = asyncio.run(extract_signals("근처 새 가게가 생겨서 손님이 없더라"))
    assert sig2.competition is True and sig2.low_traffic is True


# ── 4) 엔드포인트(통합) ──────────────────────────────────────────────
def test_endpoint_review_signals(client):
    r = client.get(f"/api/staff/borrowers/{ANCHOR}/review-signals")
    assert r.status_code == 200
    body = r.json()
    assert body["modelIntegrated"] is True and body["available"] is True
    assert isinstance(body["trend"], list) and body["trend"]


def test_endpoint_review_extract(client):
    r = client.post("/api/review/extract", json={"text": "양이 확 줄었고 근처에 경쟁점도 생겼어요"})
    assert r.status_code == 200
    body = r.json()
    assert body["portion_menu_shrink"] is True and body["competition"] is True
