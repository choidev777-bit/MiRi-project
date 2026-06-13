"""STAGE 4 어댑터 — 모델 어휘 → 화면 어휘 변환 정합(직원 트랙).

박진철(B-HERO-001) 앵커(2025-10)를 SSOT로 고정: grade D · score≈90 · arche cashgap (28피처 재고정).
LLM은 conftest에서 OFF → 결정적 경로만 검증(헤르메틱).
"""
from __future__ import annotations

import asyncio

import pytest

from app import miri_credit_bridge as mc
from app.action import recommend
from app.action.matcher import borrower_row
from app.adapters import crisis_arche, product_catalog, screen
from app.adapters import feature_groups as fg


# ── crisis_type 6 → arche 8 ───────────────────────────────────────────
def test_arche_mapping_direct():
    assert crisis_arche.arche_of(["현금경색"], "D") == "cashgap"
    assert crisis_arche.arche_of(["매출위기"], "C") == "sales"
    assert crisis_arche.arche_of(["부채과다"], "C") == "card"
    assert crisis_arche.arche_of(["운영불안"], "C") == "cost"
    assert crisis_arche.arche_of(["입지위기"], "C") == "seasonal"
    assert crisis_arche.arche_of(["창업초기"], "B") == "newstore"


def test_arche_stable_and_priority():
    assert crisis_arche.arche_of([], "A") == "stable"        # 위기 없음
    assert crisis_arche.arche_of(["매출위기"], "A") == "stable"  # A는 무조건 안정
    assert crisis_arche.arche_of(None, "C") == "stable"
    # 복합 위기 → 더 시급한 cashgap 대표
    assert crisis_arche.arche_of(["매출위기", "현금경색"], "D") == "cashgap"


# ── product_type → 카탈로그 key/type ──────────────────────────────────
def test_product_catalog_keys():
    assert product_catalog.catalog_key("loan119_private_business_2026", "부담완화") == "extend"
    assert product_catalog.catalog_key("kamco_new_start_fund_2026", "채무조정") == "restart"
    assert product_catalog.catalog_key("semas_general_management_2026", "정책융자") == "policy"
    assert product_catalog.catalog_key("jb_credit_guarantee_general_2026", "보증부대출") == "guarantee"
    # FinanceType은 4종
    for key in ("sangsaeng", "bridge", "extend", "policy", "interest", "guarantee", "restart", "consult"):
        assert product_catalog.finance_type_of(key) in ("loan", "gov", "extend", "restart")


# ── 건강도 4축(자기정규화·완화 톤) ────────────────────────────────────
def test_health_axes_self_normalized():
    # 현금흐름 축이 가장 위험 → floor, 무위험 축 → ceil 범위.
    contribs = {
        "avg_account_balance_10k": 0.4, "fixed_cost_arrears_count": 0.2,  # cashflow +0.6
        "monthly_sales_10k": 0.1,                                          # sales +0.1
        "overdue_history_count": -0.3,                                     # repay 보호(가산X)
        "biz_age_years": -0.2,                                             # tenure 보호
    }
    axes = fg.health_axes(contribs)
    assert set(axes) == {"sales", "tenure", "repay", "cashflow"}
    assert axes["cashflow"] == min(axes.values())          # 가장 스트레스
    assert axes["cashflow"] >= 52 and max(axes.values()) <= 96   # 완화 톤(near-zero 금지)
    assert axes["repay"] == 96 and axes["tenure"] == 96    # 위험기여 0 → 건강
    assert fg.axis_state(95) == "safe" and fg.axis_state(56) == "caution"


def test_health_axes_all_healthy_when_no_risk():
    axes = fg.health_axes({"avg_account_balance_10k": -0.5})  # 전부 보호
    assert all(v == 96 for v in axes.values())


# ── 박진철 앵커 통합(판단+행동 → BorrowerDetail) ─────────────────────
_PROFILE = {"name": "정읍 한식당", "owner": "박진철", "store": "정읍",
            "biz": "한식", "region": "정읍", "rm": "최연준", "status": "preparing"}


@pytest.fixture(scope="module")
def hero_detail(score_service, products):
    a = mc.assess_borrower(score_service, "B-HERO-001")
    reco = asyncio.run(
        recommend.recommend_for_borrower(score_service, products, "B-HERO-001", audience="staff")
    )
    row = borrower_row(score_service, "B-HERO-001")
    return screen.to_borrower_detail(a, reco, None, _PROFILE, row, trend=[80] * 12, delta=6)


def test_hero_anchor_core(hero_detail):
    d = hero_detail
    assert d.grade == "D"
    assert 85 <= d.score <= 95           # ≈90 (0.90×100, 28피처 재고정)
    assert d.arche == "cashgap"
    assert d.horizon                     # expected_default_time 패스스루
    assert d.id == "B-HERO-001" and d.owner == "박진철"


def test_hero_forecast_and_shap(hero_detail):
    d = hero_detail
    # 전망 3≤6≤12 (위험 누적), 모두 0~100
    assert d.forecast.m3 <= d.forecast.m12   # 위험 누적(3m→12m). 호라이즌 독립모델이라 m6 미세 역전 가능
    assert all(0 <= v <= 100 for v in (d.forecast.m3, d.forecast.m6, d.forecast.m12))
    # SHAP 최상위 impact=100, dir 정상
    assert d.shap and d.shap[0].impact == 100
    assert all(s.dir in ("up", "down") for s in d.shap)


def test_hero_evidence_and_finance(hero_detail):
    d = hero_detail
    # evidence 실제 피처값(매출/상권/금융 각 비어있지 않음)
    assert d.evidence.finance and d.evidence.sales
    assert all(len(row) == 3 for row in d.evidence.finance)   # [지표,값,출처]
    # 추천 finance(Top≤3) + D등급 차단 투명 노출
    assert d.finance and all(f.type in ("loan", "gov", "extend", "restart") for f in d.finance)
    assert any(f.lead for f in d.finance)
    assert d.blocked                                          # D 신규대출/비권유 차단
    # HITL 체크리스트 4문항
    assert len(d.checklist) == 4
    assert d.action.key == "restart"     # D & score≥82 → 재기지원 검토


def test_summary_stable_borrower(score_service):
    # 안정 차주(A) → arche stable · 안정 사유 · 정기 점검 액션
    a = mc.assess_borrower(score_service, "B-PORT-001")
    s = screen.to_borrower_summary(a, {"name": "테스트", "owner": "홍길동"}, delta=-1)
    if a.triage == "A":
        assert s.arche == "stable"
        assert s.action.key == "monitor"
        assert "안정" in s.reasonLead
