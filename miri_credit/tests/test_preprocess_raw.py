"""
preprocess_raw (실데이터 raw→23피처 변환) 테스트 — connector 없이 fixture로 검증.

핵심 검증(설계 §4·§5 메커니즘):
- 출력 스키마 == model.FEATURE_COLS (load_dataset 호환 계약).
- **누수 방지**: 기준일 이후 이벤트는 출력에 영향 없음.
- **결측=신호**: 원천 None→NaN(정보 없음) vs 빈DF→0(양호) 구분.
- 별점 급락 탐지, YoY, 라벨(기준일 이후 윈도우).

실행: uv run python -m unittest tests.test_preprocess_raw
"""
import sys
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model as M
import preprocess_raw as PR

REF = "2026-04-30"                      # 기준일(직전전월 말일, §1.5)
BENCH = lambda a, s, c: 800.0          # 벤치마크 분모 고정(synthetic import 회피)


def _months(end, n):
    return pd.date_range(end=end, periods=n, freq="ME")


def full_bundle(**over) -> PR.RawBundle:
    sales = pd.DataFrame({"date": _months(REF, 24), "channel": "card", "amount": 10_000_000})
    account = pd.concat([
        pd.DataFrame({"date": _months(REF, 12), "type": "balance", "amount": 3_000_000, "status": "ok"}),
        pd.DataFrame({"date": _months(REF, 2), "type": "fixed_cost", "amount": 50_000, "status": "missed"}),
    ], ignore_index=True)
    credit = pd.DataFrame({
        "loan_id": ["L1", "L2", "L3"],
        "balance": [5_000_000, 5_000_000, 5_000_000],
        "status": ["active", "active", "active"],
        "overdue_event_date": [pd.Timestamp("2025-06-30"), pd.NaT, pd.NaT],
    })
    rating = pd.DataFrame({"month": _months(REF, 12), "rating": 4.8})
    hiring = pd.DataFrame({"event_date": _months(REF, 12)[-2:], "type": "loss"})
    market = {"same_category_density_500m": 5, "diff_category_density_500m": 30,
              "area_closure_rate_pct": 12.0, "population_trend_pct": -2.5, "area_type": "골목상권"}
    biz_reg = {"registered_at": "2021-04-15", "food_subtype": "한식음식점", "is_franchise": 0,
               "floor_area_sqm": 82, "employee_count": 4, "province": "전라북도", "city": "정읍시"}
    b = PR.RawBundle(biz_reg=biz_reg, sales_ts=sales, account=account, credit=credit,
                     rating_ts=rating, hiring_ts=hiring, market=market)
    for k, v in over.items():
        setattr(b, k, v)
    return b


class SchemaTest(unittest.TestCase):
    def test_keys_match_feature_cols(self):
        row = PR.build_feature_row(full_bundle(), REF, bench_fn=BENCH)
        self.assertEqual(set(row), set(M.FEATURE_COLS))

    def test_known_values(self):
        r = PR.build_feature_row(full_bundle(), REF, bench_fn=BENCH)
        self.assertAlmostEqual(r["biz_age_years"], 5.04, places=1)
        self.assertEqual(r["monthly_sales_10k"], 1000.0)
        self.assertEqual(r["sales_vs_area_pct"], 25.0)          # (1000/800-1)*100
        self.assertEqual(r["avg_account_balance_10k"], 300.0)
        self.assertEqual(r["fixed_cost_arrears_count"], 2)
        self.assertEqual(r["loan_balance_10k"], 1500.0)
        self.assertEqual(r["loan_count"], 3)
        self.assertEqual(r["overdue_history_count"], 1)
        self.assertEqual(r["hiring_post_freq_12m"], 2)
        self.assertEqual(r["area_type"], "골목상권")
        self.assertEqual(r["city"], "정읍시")

    def test_build_frame_shape(self):
        df = PR.build_feature_frame([(full_bundle(), REF), (full_bundle(), REF)], bench_fn=BENCH)
        self.assertEqual(df.shape, (2, len(M.FEATURE_COLS)))
        self.assertEqual(list(df.columns), M.FEATURE_COLS)


class LeakageTest(unittest.TestCase):
    def test_future_events_ignored(self):
        base = PR.build_feature_row(full_bundle(), REF, bench_fn=BENCH)
        b = full_bundle()
        # 기준일 이후 매출·연체 주입
        b.sales_ts = pd.concat([b.sales_ts, pd.DataFrame(
            {"date": [pd.Timestamp("2026-06-30")], "channel": ["card"], "amount": [9_999_999_999]})], ignore_index=True)
        b.credit = pd.concat([b.credit, pd.DataFrame(
            {"loan_id": ["LX"], "balance": [0], "status": ["closed"],
             "overdue_event_date": [pd.Timestamp("2026-07-31")]})], ignore_index=True)
        after = PR.build_feature_row(b, REF, bench_fn=BENCH)
        self.assertEqual(base["monthly_sales_10k"], after["monthly_sales_10k"])
        self.assertEqual(base["overdue_history_count"], after["overdue_history_count"])


class MissingTest(unittest.TestCase):
    def test_none_source_is_nan(self):
        r = PR.build_feature_row(full_bundle(account=None, credit=None, sales_ts=None), REF, bench_fn=BENCH)
        self.assertTrue(np.isnan(r["fixed_cost_arrears_count"]))   # 미연동 = 정보 없음
        self.assertTrue(np.isnan(r["loan_count"]))
        self.assertTrue(np.isnan(r["monthly_sales_10k"]))

    def test_empty_source_is_zero(self):
        empty = pd.DataFrame(columns=["date", "type", "amount", "status"])
        r = PR.build_feature_row(full_bundle(account=empty), REF, bench_fn=BENCH)
        self.assertEqual(r["fixed_cost_arrears_count"], 0)         # 연동·0건 = 양호
        self.assertTrue(np.isnan(r["avg_account_balance_10k"]))    # 잔액 관측 없음 → NaN


class DerivationTest(unittest.TestCase):
    def test_rating_drop_detected(self):
        # 6개월 고평점 → 최근 3개월 급락 지속
        months = _months(REF, 9)
        ratings = [4.9, 4.9, 4.9, 4.9, 4.9, 4.9, 4.2, 4.1, 4.0]
        rt = pd.DataFrame({"month": months, "rating": ratings})
        r = PR.build_feature_row(full_bundle(rating_ts=rt), REF, bench_fn=BENCH)
        self.assertEqual(r["delivery_rating_drop_flag"], 1)
        self.assertGreater(r["delivery_rating_drop_mag"], 0)

    def test_rating_stable_no_drop(self):
        r = PR.build_feature_row(full_bundle(), REF, bench_fn=BENCH)   # 4.8 평탄
        self.assertEqual(r["delivery_rating_drop_flag"], 0)

    def test_growth_yoy(self):
        # 13개월: 마지막달 +20%
        m = _months(REF, 13)
        amt = [10_000_000] * 12 + [12_000_000]
        sales = pd.DataFrame({"date": m, "channel": "card", "amount": amt})
        r = PR.build_feature_row(full_bundle(sales_ts=sales), REF, bench_fn=BENCH)
        self.assertEqual(r["sales_growth_yoy_pct"], 20.0)

    def test_growth_nan_when_short_history(self):
        m = _months(REF, 6)
        sales = pd.DataFrame({"date": m, "channel": "card", "amount": 10_000_000})
        r = PR.build_feature_row(full_bundle(sales_ts=sales), REF, bench_fn=BENCH)
        self.assertTrue(np.isnan(r["sales_growth_yoy_pct"]))


class LabelTest(unittest.TestCase):
    def test_label_forward_window_only(self):
        # 기준일 이후 4개월에 연체 → 6m·12m=1, 3m=0
        credit = pd.DataFrame({"loan_id": ["L1"], "balance": [1], "status": ["active"],
                               "overdue_event_date": [pd.Timestamp("2026-08-31")]})
        lab = PR.label_default(credit, REF)
        self.assertEqual(lab["default_3m"], 0)
        self.assertEqual(lab["default_6m"], 1)
        self.assertEqual(lab["default_12m"], 1)

    def test_label_ignores_past_overdue(self):
        credit = pd.DataFrame({"loan_id": ["L1"], "balance": [1], "status": ["active"],
                               "overdue_event_date": [pd.Timestamp("2025-06-30")]})   # 과거
        lab = PR.label_default(credit, REF)
        self.assertEqual([lab["default_3m"], lab["default_6m"], lab["default_12m"]], [0, 0, 0])


if __name__ == "__main__":
    unittest.main()
