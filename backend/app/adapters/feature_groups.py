"""피처 → 화면 그룹 분류 + 값 포맷 + 건강도 4축 산정.

두 용도:
  · **직원 evidence**: BorrowerDetail.evidence{sales,market,finance} — 차주 실제 피처값으로 [지표,값,출처].
  · **고객 건강도 4축**: Diagnosis.assess[sales/tenure/repay/cashflow] — SHAP 위험기여를 **반전**(건강≈100−위험).

건강도는 위험점수의 직접 반전이 아니라 **자기정규화 + 완화 톤**이다(고객앱 '겁주지 않기' 원칙):
가장 위험한 축이 ~56, 무위험 축이 ~96으로 떨어지도록 스케일 → D 차주도 50~96 범위(near-zero 금지).
"""
from __future__ import annotations

# ── 건강도 4축 (고객 진단) ────────────────────────────────────────────
# 피처 → 4축(매출흐름/거래지속성/상환성실도/현금흐름). 상권·운영 피처는 매출흐름에 흡수.
HEALTH_AXIS: dict[str, str] = {
    # 매출 흐름 (매출 + 상권 환경)
    "monthly_sales_10k": "sales",
    "sales_vs_area_pct": "sales",
    "sales_growth_yoy_pct": "sales",
    "delivery_rating_drop_flag": "sales",
    "delivery_rating_drop_mag": "sales",
    "same_category_density_500m": "sales",
    "diff_category_density_500m": "sales",
    "area_closure_rate_pct": "sales",
    "population_trend_pct": "sales",
    "hiring_post_freq_12m": "sales",
    # 거래 지속성 (업력·규모·관계)
    "biz_age_years": "tenure",
    "is_franchise": "tenure",
    "floor_area_sqm": "tenure",
    "employee_count": "tenure",
    # 상환 성실도 (부채·연체)
    "overdue_history_count": "repay",
    "loan_count": "repay",
    "loan_balance_10k": "repay",
    # 현금흐름 (유동성·고정비)
    "avg_account_balance_10k": "cashflow",
    "fixed_cost_arrears_count": "cashflow",
}

# 축 메타: key 순서 = 화면 표시 순서(매출→거래→상환→현금).
AXIS_META: list[tuple[str, str]] = [
    ("sales", "매출 흐름"),
    ("tenure", "거래 지속성"),
    ("repay", "상환 성실도"),
    ("cashflow", "현금흐름"),
]

# ── 직원 evidence 스펙 — 그룹별 대표 3지표(차주 실제 피처값). ──────────
def _won(v) -> str:
    return f"{int(round(float(v))):,}만원"


def _pct0(v) -> str:
    return f"{float(v):+.0f}%"


def _pct1(v) -> str:
    return f"{float(v):+.1f}%"


def _cnt(v) -> str:
    return f"{int(round(float(v)))}건"


def _places(v) -> str:
    return f"{int(round(float(v)))}곳"


# (그룹, 지표라벨, 피처, 포맷터, 출처)
EVIDENCE_SPEC: list[tuple[str, str, str, object, str]] = [
    ("sales", "월 카드매출", "monthly_sales_10k", _won, "카드매출·정산"),
    ("sales", "상권 대비 매출", "sales_vs_area_pct", _pct0, "상권정보·카드매출"),
    ("sales", "전년 대비 성장", "sales_growth_yoy_pct", _pct0, "카드매출 추이"),
    ("market", "상권 폐업률", "area_closure_rate_pct", lambda v: f"{float(v):.1f}%", "상권정보·통계청"),
    ("market", "배후 인구 추세", "population_trend_pct", _pct1, "통계청 인구"),
    ("market", "동종 밀집도", "same_category_density_500m", _places, "반경 500m 동종"),
    ("finance", "주계좌 평잔", "avg_account_balance_10k", _won, "수신원장"),
    ("finance", "고정비 미납", "fixed_cost_arrears_count", _cnt, "여신·수신원장"),
    ("finance", "대출 건수", "loan_count", _cnt, "여신원장"),
]


def evidence_rows(row) -> dict[str, list[list[str]]]:
    """차주 피처 행(dict/Series) → evidence{sales,market,finance}: 각 [지표,값,출처] 3원소.

    값 산출 실패(피처 부재·NaN)는 해당 행을 건너뛴다(지어내지 않음).
    """
    out: dict[str, list[list[str]]] = {"sales": [], "market": [], "finance": []}
    for group, label, feat, fmt, source in EVIDENCE_SPEC:
        try:
            v = row[feat]
        except (KeyError, TypeError, IndexError):
            continue
        if v is None:
            continue
        try:
            value = fmt(v)
        except (ValueError, TypeError):
            continue
        out[group].append([label, value, source])
    return out


# ── 건강도 4축 산정 ───────────────────────────────────────────────────
_HEALTH_FLOOR = 52      # 가장 위험한 축의 하한(near-zero 금지, 완화 톤)
_HEALTH_CEIL = 96       # 무위험 축의 상한
_HEALTH_DROP = _HEALTH_CEIL - _HEALTH_FLOOR   # 44


def health_axes(contribs: dict[str, float]) -> dict[str, float]:
    """전체 로컬 SHAP 기여({피처: signed}) → 4축 건강도(0~100, 높을수록 건강).

    축별 +기여(위험) 합 → 가장 큰 축이 floor, 0인 축이 ceil이 되도록 **자기정규화**.
    (위험점수 직접 반전 아님 — 고객 완화 톤. mitigant(−기여)는 위험 가산 안 함.)
    """
    risk: dict[str, float] = {a: 0.0 for a, _ in AXIS_META}
    for feat, val in (contribs or {}).items():
        v = float(val)
        if v <= 0:
            continue
        axis = HEALTH_AXIS.get(feat)
        if axis in risk:
            risk[axis] += v

    max_risk = max(risk.values()) if risk else 0.0
    scores: dict[str, float] = {}
    for axis, _ in AXIS_META:
        if max_risk <= 1e-9:
            scores[axis] = _HEALTH_CEIL              # 위험기여 전무 → 전축 건강
        else:
            drop = _HEALTH_DROP * (risk[axis] / max_risk)
            scores[axis] = round(max(_HEALTH_FLOOR, _HEALTH_CEIL - drop))
    return scores


def axis_state(score: float) -> str:
    """건강도 → 3단계(safe/watch/caution). 고객앱 항목 레벨(빨강·경고 어휘 없음)."""
    if score >= 78:
        return "safe"
    if score >= 60:
        return "watch"
    return "caution"
