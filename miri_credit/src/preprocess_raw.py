"""
preprocess_raw — 실데이터 원천(raw) → 모델 입력 23피처 변환 레이어 (P0 골격).

설계: `docs/실데이터_전처리_설계.md` 구현. 현재는 **변환 레이어만**(connector=I/O는 미구현,
데이터 접근 결정 전 §9). RawBundle(가게×기준일) 계약에 맞는 입력이면 connector 없이도 동작·테스트 가능.

핵심 메커니즘(설계문서 3원칙을 코드 구조로 강제):
  ① 누수 방지(§5): 모든 집계는 `_window(ref_date, M)`를 먼저 통과 → 기준일 이후 정보 혼입 불가.
  ② 결측=신호(§4): 원천 미연동(None)→NaN(정보 없음), 연동됐는데 0건(빈 DF)→0(양호). imputation 금지.
  ③ train-serve 정합(§6·§7): sales_vs_area 분모는 synthetic_data와 **같은 벤치마크 함수** 재사용.

출력 계약: `build_feature_row` → `model.FEATURE_COLS`(23개) 스키마 dict 1행.
  → `model.load_dataset`를 이 산출 CSV 읽도록 교체하면 train/score/SHAP는 그대로 재사용(변수·모델 동결).
  학습용은 `label_default`로 기준일 이후 12M 라벨을 별도 부착(서빙은 피처만).

⚠️ connector(여신협회·홈택스·배달·마이데이터 API)는 미포함. 실데이터 도입 시 결측분포 변화로
   모델 재학습·재캘리브레이션 필요(§9).
"""
from __future__ import annotations

import sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import model as M

NAN = float("nan")


# ── 입력 계약 (connector가 채울 표준 프레임. None=미연동, 빈DF=연동·0건) ──────────
@dataclass
class RawBundle:
    """한 가게 × 기준일(ref_date) 단위 원천 묶음."""
    biz_reg: dict = field(default_factory=dict)        # 사업자등록: registered_at, food_subtype, is_franchise, floor_area_sqm, employee_count, province, city
    sales_ts: pd.DataFrame | None = None               # [date, channel, amount] (여신협회+홈택스+배달)
    account: pd.DataFrame | None = None                # [date, type(balance/fixed_cost), amount, status] (JB 수신원장)
    credit: pd.DataFrame | None = None                 # [loan_id, balance, status, overdue_event_date] (JB 여신원장)
    rating_ts: pd.DataFrame | None = None              # [month, rating] (배민/요기요 위임)
    hiring_ts: pd.DataFrame | None = None              # [event_date, type] (고용보험 마이데이터)
    market: dict | None = None                         # 소진공/통계청: same/diff_density, area_closure_rate_pct, population_trend_pct, area_type


# ── 공통 헬퍼 ──────────────────────────────────────────────────────────────
def _ts(d) -> pd.Timestamp:
    return pd.Timestamp(d)


def _window(df: pd.DataFrame | None, date_col: str, ref_date, months: int) -> pd.DataFrame | None:
    """기준일 직전 `months` 윈도우만 (기준일 이후 절대 금지 — §5 누수방지). None→None."""
    if df is None:
        return None
    ref = _ts(ref_date)
    lo = ref - pd.DateOffset(months=months)
    d = df.copy()
    d[date_col] = pd.to_datetime(d[date_col])
    return d[(d[date_col] > lo) & (d[date_col] <= ref)]


def _num(v):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return NAN
    return NAN if np.isnan(f) else f


# ── 책임별 변환 (각각 일부 피처 dict 반환) ──────────────────────────────────
def attach_business(biz_reg: dict, ref_date) -> dict:
    """사업체 + 식별 범주(§2-1·§2-6). registered_at 필수."""
    reg = biz_reg.get("registered_at")
    biz_age = NAN
    if reg is not None:
        biz_age = round((_ts(ref_date) - _ts(reg)).days / 365.25, 2)
    return {
        "biz_age_years": biz_age,
        "is_franchise": int(biz_reg.get("is_franchise", 0)),     # 없으면 0 가정(§2-1)
        "floor_area_sqm": _num(biz_reg.get("floor_area_sqm", NAN)),
        "employee_count": _num(biz_reg.get("employee_count", NAN)),
        "province": biz_reg.get("province", NAN),
        "city": biz_reg.get("city", NAN),
        "food_subtype": biz_reg.get("food_subtype", NAN),
    }


def _monthly_totals(w: pd.DataFrame, date_col: str, amt_col: str) -> pd.Series:
    """윈도우 → 월별 합계 시리즈(PeriodIndex)."""
    g = w.copy()
    g["_m"] = pd.to_datetime(g[date_col]).dt.to_period("M")
    return g.groupby("_m")[amt_col].sum().sort_index()


def derive_sales(sales_ts, *, city, food_subtype, area_type, ref_date, bench_fn) -> dict:
    """매출 3피처(§2-2). 월평균 gross / YoY / 상권대비 상대매출."""
    w = _window(sales_ts, "date", ref_date, 24)
    if w is None:                                          # 미연동 = 신호
        return {"monthly_sales_10k": NAN, "sales_vs_area_pct": NAN, "sales_growth_yoy_pct": NAN}
    if w.empty:
        return {"monthly_sales_10k": 0.0, "sales_vs_area_pct": NAN, "sales_growth_yoy_pct": NAN}

    monthly = _monthly_totals(w, "date", "amount")
    monthly_sales_10k = round(monthly.mean() / 10000, 1)

    # YoY: 최근월 vs 12개월 전월 (이력<12M → NaN)
    growth = NAN
    if len(monthly) >= 13:
        last_p = monthly.index[-1]
        prev_p = last_p - 12
        if prev_p in monthly.index and monthly[prev_p] > 0:
            growth = round((monthly[last_p] / monthly[prev_p] - 1) * 100, 2)

    # 상대매출: synthetic과 동일 벤치마크 함수 분모(§6 train-serve 일관)
    base = bench_fn(area_type, food_subtype, city)
    vs_area = round((monthly_sales_10k / base - 1) * 100, 2) if base else NAN
    return {"monthly_sales_10k": monthly_sales_10k, "sales_vs_area_pct": vs_area,
            "sales_growth_yoy_pct": growth}


def aggregate_account(account, ref_date) -> dict:
    """JB 수신원장(§2-3): 일평잔 평균 + 고정비 미납 건수."""
    w_bal = _window(account, "date", ref_date, 12)
    if w_bal is None:
        return {"avg_account_balance_10k": NAN, "fixed_cost_arrears_count": NAN}
    bal = w_bal[w_bal["type"] == "balance"]["amount"]
    avg_bal = round(bal.mean() / 10000, 1) if len(bal) else NAN
    arrears = int(((w_bal["type"] == "fixed_cost") & (w_bal["status"] == "missed")).sum())
    return {"avg_account_balance_10k": avg_bal, "fixed_cost_arrears_count": arrears}


def aggregate_credit(credit, ref_date) -> dict:
    """JB 여신원장(§2-3): 잔액합·활성건수·과거연체. None→NaN(0 vs NaN 구분, §4)."""
    if credit is None:
        return {"loan_balance_10k": NAN, "loan_count": NAN, "overdue_history_count": NAN}
    active = credit[credit["status"] == "active"]
    loan_balance_10k = round(active["balance"].sum() / 10000, 1)
    loan_count = int(len(active))
    # 과거 연체만(기준일 이전 윈도우 — §5)
    od = _window(credit.dropna(subset=["overdue_event_date"]), "overdue_event_date", ref_date, 24)
    overdue = int(len(od)) if od is not None else 0
    return {"loan_balance_10k": loan_balance_10k, "loan_count": loan_count,
            "overdue_history_count": overdue}


def _rating_drop(rating_ts, ref_date) -> dict:
    """별점 급락 탐지(§3): 시계열→flag/mag. 절대값 아닌 '급락 후 지속'만."""
    w = _window(rating_ts, "month", ref_date, 12)
    if w is None:
        return {"delivery_rating_drop_flag": NAN, "delivery_rating_drop_mag": NAN}
    w = w.sort_values("month")
    if len(w) < 6:
        return {"delivery_rating_drop_flag": 0, "delivery_rating_drop_mag": 0.0}
    base = w.iloc[:-3]["rating"].median()
    recent = w.iloc[-3:]["rating"].median()
    drop = base - recent
    persist = bool((w.iloc[-3:]["rating"] < base - 0.3).all())
    flag = int(drop >= 0.3 and persist)
    return {"delivery_rating_drop_flag": flag,
            "delivery_rating_drop_mag": round(max(drop, 0.0), 2) if flag else 0.0}


def derive_platform(rating_ts, hiring_ts, ref_date) -> dict:
    """평판·운영(§2-5): 별점급락 + 고용보험 이직(알바공고 치환)."""
    out = _rating_drop(rating_ts, ref_date)
    w = _window(hiring_ts, "event_date", ref_date, 12)
    out["hiring_post_freq_12m"] = NAN if w is None else int((w["type"] == "loss").sum())
    return out


def attach_market(market: dict | None) -> dict:
    """상권(§2-4): 밀집도·폐업률·인구추세 + area_type. None→NaN."""
    m = market or {}
    return {
        "same_category_density_500m": _num(m.get("same_category_density_500m", NAN)),
        "diff_category_density_500m": _num(m.get("diff_category_density_500m", NAN)),
        "area_closure_rate_pct": _num(m.get("area_closure_rate_pct", NAN)),
        "population_trend_pct": _num(m.get("population_trend_pct", NAN)),
        "area_type": m.get("area_type", NAN),
    }


def _default_bench(area_type, food_subtype, city):
    """기본 벤치마크 = synthetic_data와 동일 함수(분모 일치). 지연 import(모듈 로드 부작용 회피)."""
    from synthetic_data import _benchmark_sales_base
    return _benchmark_sales_base(area_type, food_subtype, city)


# ── 조립 ──────────────────────────────────────────────────────────────────
def build_feature_row(bundle: RawBundle, ref_date, *, bench_fn=None) -> dict:
    """RawBundle → FEATURE_COLS(23개) 스키마 dict 1행. 누락 피처는 NaN으로 강제."""
    bench_fn = bench_fn or _default_bench
    biz = attach_business(bundle.biz_reg, ref_date)
    mkt = attach_market(bundle.market)
    row = {
        **biz,
        **derive_sales(bundle.sales_ts, city=biz["city"], food_subtype=biz["food_subtype"],
                       area_type=mkt["area_type"], ref_date=ref_date, bench_fn=bench_fn),
        **aggregate_account(bundle.account, ref_date),
        **aggregate_credit(bundle.credit, ref_date),
        **derive_platform(bundle.rating_ts, bundle.hiring_ts, ref_date),
        **mkt,
    }
    return {c: row.get(c, NAN) for c in M.FEATURE_COLS}   # 스키마 강제(여분 제거·누락 NaN)


def build_feature_frame(items: list[tuple[RawBundle, object]], *, bench_fn=None) -> pd.DataFrame:
    """[(bundle, ref_date), ...] → DataFrame[FEATURE_COLS]. (+ borrower_id/as_of_month는 호출부 부착)"""
    rows = [build_feature_row(b, d, bench_fn=bench_fn) for b, d in items]
    return pd.DataFrame(rows, columns=M.FEATURE_COLS)


def label_default(credit, ref_date, horizons=(3, 6, 12)) -> dict:
    """학습 전용 라벨: 기준일 *이후* H개월 내 60일+ 연체 발생 → default_{H}m (§5, nested 누적)."""
    out = {}
    if credit is None or "overdue_event_date" not in credit.columns:
        return {f"default_{h}m": NAN for h in horizons}
    ev = pd.to_datetime(credit["overdue_event_date"].dropna())
    ref = _ts(ref_date)
    for h in horizons:
        hi = ref + pd.DateOffset(months=h)
        out[f"default_{h}m"] = int(((ev > ref) & (ev <= hi)).any())
    return out
