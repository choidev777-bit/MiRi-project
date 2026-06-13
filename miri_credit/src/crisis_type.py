"""
미리(Miri) — SHAP → 위기유형 결정규칙 (Phase 2-a · 결정적 룰, LLM 아님)

`데이터설계_정책자금대출추천_미리.md` §4-1·§4-2 구현.
모델의 12개월 로컬 SHAP(+기여)를 위기유형 6종 버킷에 매핑·합산해 주(主) 위기유형 1~2개를 산출한다.
E3 "왜 위험한가"(SHAP)와 §6 자금용도 매핑이 같은 근거를 공유하도록 하는 결정적 진입점.

규칙(§4-2):
  1) 12m 로컬 SHAP에서 부실확률을 '높이는 방향'(+기여) 피처만 추출
  2) 각 피처를 §4-1 표의 위기유형 버킷으로 매핑(피처→유형 lookup, 1피처=1유형)
  3) 버킷별 |SHAP 기여| 합산
  4) 합이 가장 큰 1개 + 근소차(margin) 이내 2위까지(최대 top_k=2)
  5) triage가 A(정상)면 위기유형 미부여([]) — 예방·유지 메시지

결정값(팀 합의 2026-06-07):
  - margin=0.15  → 2위합 ≥ 1위합 × 0.85 이면 둘 다(복합 위기)
  - floor=0.02   → 버킷합이 floor 미만인 유형은 위기유형으로 보지 않음(과민 방지)
  - 밀집도 2종(same/diff_category_density)·city·범주형 등은 §4-1 표에 없어 **미매핑(무시)**.
    (city는 SHAP 기여 커도 지역 차별 억제 차원에서 위기유형 비부여 — model.py SUPPRESS와 일관)
  - B/C/D인데 +기여가 전부 미매핑 피처라 버킷이 비면 [] 반환.
    → 호출부에서 '일반 경영안정자금 + 직원검토'로 폴백(지어낸 유형 금지, 환각 방지).

TODO(외부 확인, 블로킹 아님):
  - 밀집도 2종을 입지위기/매출위기에 매핑할지 문서·김설빈 확인(현재 미매핑).
  - 박진철(D)→매출위기/현금경색 합격기준은 김설빈 히어로 더미 도착 시 통합테스트로 검증.
"""
from __future__ import annotations


# 위기유형 6종 (§4-1)
CRISIS_TYPES = (
    "현금경색", "매출위기", "부채과다", "창업초기", "운영불안", "입지위기",
)

# 피처 → 위기유형 lookup (§4-1 2열, 1피처=1유형). model.FEATURE_COLS와 대조 완료.
#   미매핑(무시): is_franchise, floor_area_sqm, employee_count,
#                 same_category_density_500m, diff_category_density_500m,
#                 province, city, area_type, food_subtype, rv_positive_revisit(완화)
FEATURE_TO_CRISIS = {
    # 현금경색 — SHAP 1·2위(데이터설계_근거 §11)
    "fixed_cost_arrears_count": "현금경색",
    "avg_account_balance_10k": "현금경색",
    # 매출위기 — 9-1 A 대안 차별축
    "monthly_sales_10k": "매출위기",
    "sales_vs_area_pct": "매출위기",
    "sales_growth_yoy_pct": "매출위기",
    "delivery_rating_drop_flag": "매출위기",
    "delivery_rating_drop_mag": "매출위기",
    # 부채과다 — 다중채무 임계 인과
    "loan_balance_10k": "부채과다",
    "loan_count": "부채과다",
    "overdue_history_count": "부채과다",
    # 창업초기 — 업력<1년 최대가중
    "biz_age_years": "창업초기",
    # 운영불안 — ops_health↓
    "hiring_post_freq_12m": "운영불안",
    # 입지위기 — 상권·외부 인과
    "area_closure_rate_pct": "입지위기",
    "population_trend_pct": "입지위기",
    # 리뷰 신호(하이브리드) — backend SIGNAL_META와 정합. positive_revisit은 완화→미매핑.
    "rv_portion_menu_shrink": "현금경색",
    "rv_quality_decline": "매출위기",
    "rv_low_traffic": "매출위기",
    "rv_competition": "입지위기",
}

DEFAULT_MARGIN = 0.15
DEFAULT_FLOOR = 0.02
DEFAULT_TOP_K = 2


def crisis_bucket_scores(contribs: dict) -> dict:
    """
    한 차주의 로컬 SHAP 기여 dict({피처: shap값}) → {위기유형: +기여 합산} dict.
    +기여(부실확률↑)만, lookup에 있는 피처만 합산. (E3 디버그·근거 표시용)
    """
    buckets: dict[str, float] = {}
    for feat, val in contribs.items():
        v = float(val)
        if v <= 0.0:
            continue
        ctype = FEATURE_TO_CRISIS.get(feat)
        if ctype is None:
            continue
        buckets[ctype] = buckets.get(ctype, 0.0) + v
    return buckets


def shap_to_crisis_type(
    contribs: dict,
    triage: str,
    *,
    margin: float = DEFAULT_MARGIN,
    floor: float = DEFAULT_FLOOR,
    top_k: int = DEFAULT_TOP_K,
) -> list[str]:
    """
    SHAP 로컬 기여 → 주(主) 위기유형 1~2개 (§4-2 결정규칙).

    Args:
        contribs: {피처: 로컬 SHAP 기여}. model.local_shap_contribs(df, result)[i] 형태.
        triage  : 'A'/'B'/'C'/'D' (model.triage_label 산출). A면 위기유형 미부여.
        margin  : 2위 채택 임계. 2위합 ≥ 1위합 × (1-margin)이면 둘 다.
        floor   : 버킷합이 이 값 미만인 유형은 제외(과민 방지).
        top_k   : 최대 위기유형 수(기본 2).

    Returns:
        위기유형 리스트(0~top_k개). 합산 내림차순. triage A 또는 매핑 공백이면 [].
    """
    if str(triage).strip().upper().startswith("A"):
        return []

    buckets = crisis_bucket_scores(contribs)
    ranked = sorted(
        ((t, s) for t, s in buckets.items() if s >= floor),
        key=lambda x: -x[1],
    )
    if not ranked:
        return []

    top_score = ranked[0][1]
    cutoff = top_score * (1.0 - margin)
    return [t for t, s in ranked[:top_k] if s >= cutoff]
