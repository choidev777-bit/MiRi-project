"""
build_improve_cohort — 결과 개선 화면용 개입완료 코호트 100명 생성 + 실채점 + 개입기록 산출.

배경(팀장 확정 2026-07-04):
- 기존 100명(히어로5 + PORT95)은 '개입 전 위기 진행' 서사로 케어홈 화면에 사용.
- 결과 개선 화면(검증/개선 루프 증빙)에는 **과거 개입→결과가 확정된** 별도 코호트가 필요.
- 사전 개입 0건 체제(SSOT intervention_cases.csv 헤더만)를 깨지 않도록 **전 산출물 별도 파일**.

설계 원칙(기존 100명 생성 방식 준수):
- 점수는 절대 직접 쓰지 않는다 — 피처 시계열만 설계하고 build_scores(실모델)로 채점.
- 개입 상품은 지어내지 않는다 — matching.match_for_borrower(결정적 매칭엔진) 실행 결과를 기록.
- 위기유형은 archetype(의도)이 아니라 **채점 결과의 crisis_type**(SSOT)을 기록.
- 절대매출↔상대매출 정합: sales_vs_area_pct = (매출/동네평균−1)×100 을 실제로 계산
  (동네평균 = 서울 벤치마크 median × 지역 보정). 히어로 수기 데이터의 비정합을 반복하지 않는다.
- 회복 서사 = '부담 완화'(미납 해소·평잔 회복·부채 정리) 위주. 매출 급반등 없음(완만 회복만).

코호트 구성(팀장 확정): 개입 결과 성공 30 / 부분회복 40 / 실패 30.
- 성공(recovered):        앵커(2026-06) 등급 A/B — 미납 0, 평잔 회복, 매출 완만 회복
- 부분회복(partial_recovery): 앵커 C — 미납 일부 해소, 평잔 절반 회복, 매출 횡보
- 실패(deteriorating):    앵커 D — 일시 완화 후 재악화

타임라인: 24개월(2024-07~2026-06). 악화 5~9개월 → 피크(C/D) → 익월 개입(2025-01~09 분산)
→ 회복/재악화 → 앵커에서 결과 확정. 개입 후 추적 9~17개월 확보.

실행 (miri_credit/ 에서):
  uv run python src/build_improve_cohort.py [--seed 42] [--n 100]
산출:
  data/borrowers/improve_timeseries.csv           (100명×24개월, heroes_timeseries_plus 스키마)
  data/borrowers/improve_profile.csv              (100명 프로필)
  miri_credit/data/improve/scores.csv,shap_topn.jsonl  (실모델 채점)
  data/interventions/improve_cohort_cases.csv     (개입 100건, before/after 실점수)
  data/interventions/improve_cohort_tracking.csv  (개입 후 월별 추적)
  data/interventions/improve_product_effectiveness.csv (위기유형×상품 집계)
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd

import model as M
from borrower_adapter import adapt_frame, AREA_TYPE_MAP, FOOD_SUBTYPE_MAP
from build_scores import build_scores as score_frame
from build_intervention_tracking import build_tracking
from score_service import ScoreService
import matching as MT
import products_adapter as PA

ROOT = M.ROOT                                  # miri_credit/
DATA_ROOT = ROOT.parent / "data"               # 김설빈 원천 데이터 루트
OUT_TS = DATA_ROOT / "borrowers" / "improve_timeseries.csv"
OUT_PROFILE = DATA_ROOT / "borrowers" / "improve_profile.csv"
OUT_SCORES_DIR = ROOT / "data" / "improve"
OUT_CASES = DATA_ROOT / "interventions" / "improve_cohort_cases.csv"
OUT_TRACKING = DATA_ROOT / "interventions" / "improve_cohort_tracking.csv"
OUT_EFFECT = DATA_ROOT / "interventions" / "improve_product_effectiveness.csv"
PRODUCTS_JSON = DATA_ROOT / "products.json"    # 김설빈 21종(설빈 원천)

MONTHS = [str(p) for p in pd.period_range("2024-07", "2026-06", freq="M")]  # 24개월
ANCHOR = MONTHS[-1]

# 시계열 출력 스키마 = heroes_timeseries_plus.csv 와 동일(rv_* 포함) → build_scores 무수정 재사용.
TS_COLS = ["borrower_id", "as_of_month", "scenario_tag", "intervention_phase",
           "biz_age_years", "is_franchise", "floor_area_sqm", "employee_count",
           "monthly_sales_10k", "sales_vs_area_pct", "sales_growth_yoy_pct",
           "loan_balance_10k", "loan_count", "overdue_history_count",
           "avg_account_balance_10k", "fixed_cost_arrears_count",
           "same_category_density_500m", "diff_category_density_500m",
           "closure_rate_pct", "population_trend_pct",
           "delivery_rating_drop_flag", "delivery_rating_drop_mag", "hiring_post_freq_12m",
           "province", "city", "area_type", "food_subtype",
           "rv_quality_decline", "rv_portion_menu_shrink", "rv_low_traffic",
           "rv_competition", "rv_positive_revisit"]

# ── 페르소나 어휘(기존 100명과 동일 vocab — 인코더/어댑터 검증 완료 라벨만) ──────────
CITIES = {
    "전라북도": ["전주시", "군산시", "익산시", "정읍시", "남원시", "김제시", "완주군"],
    "전라남도": ["목포시", "여수시", "순천시", "나주시", "광양시", "무안군", "해남군"],
}
SUBTYPES = ["한식", "중식", "일식", "양식", "패스트푸드", "분식", "커피음료", "치킨", "호프간이주점"]
AREA_TYPES = ["골목", "발달", "전통", "관광"]
STREETS = ["중앙로", "평화로", "시장길", "역전로", "번영로", "동문길", "해안로", "터미널로"]
SURNAMES = list("김이박최정강조윤장임한오서신권황안송류전홍")
GIVEN = ["민준", "서연", "도윤", "지우", "하은", "시우", "지호", "수아", "예준", "지민",
         "현우", "서준", "지아", "은서", "준서", "다은", "건우", "소율", "우진", "채원",
         "성민", "유진", "재현", "가은", "동현"]
STORE_WORDS = {
    "한식": ["한식당", "국밥", "백반집", "정식당"], "중식": ["중화요리", "반점", "짬뽕집"],
    "일식": ["일식", "스시", "돈까스"], "양식": ["비스트로", "파스타", "그릴"],
    "패스트푸드": ["버거", "샌드", "토스트"], "분식": ["분식", "김밥", "떡볶이"],
    "커피음료": ["카페", "커피", "브루잉"], "치킨": ["치킨", "통닭", "닭강정"],
    "호프간이주점": ["호프", "포차", "주막"],
}

# ── 위기 아키타입 6종: 피크(개입 직전) 피처 목표 ─────────────────────────────
#   sales_mult: 피크 매출(base 대비) / bal_ratio: 피크 평잔(base매출 대비 비율)
#   arrears: 피크 고정비미납 / int 피처는 (healthy, peak) 보간 후 라운딩
#   ※ crisis_type은 SHAP 기여 합산(피처→유형 매핑)의 1위 — 유형 다양성을 위해 비현금경색
#     아키타입은 평잔·미납 악화를 얕게(현금경색 신호 억제), 해당 축 신호를 깊게 설계.
ARCHETYPES = {
    "cash_crunch":      dict(label="현금경색 개입", sales_mult=0.80, bal_ratio=0.045,
                             arrears=(4, 5), loans=(2, 4), overdue=(1, 2), rv=["rv_portion_menu_shrink"]),
    "sales_decline":    dict(label="매출위기 개입", sales_mult=0.52, bal_ratio=0.16,
                             arrears=(0, 1), loans=(2, 3), overdue=(0, 1), rv=["rv_low_traffic", "rv_quality_decline"]),
    "debt_overload":    dict(label="부채과다 개입", sales_mult=0.85, bal_ratio=0.12,
                             arrears=(1, 2), loans=(6, 9), overdue=(3, 4), rv=[]),
    "early_stage":      dict(label="창업초기 개입", sales_mult=0.60, bal_ratio=0.13,
                             arrears=(0, 1), loans=(2, 3), overdue=(0, 1), rv=["rv_low_traffic"]),
    "ops_unstable":     dict(label="운영불안 개입", sales_mult=0.82, bal_ratio=0.12,
                             arrears=(1, 2), loans=(2, 3), overdue=(0, 1), rv=["rv_quality_decline"]),
    "location_decline": dict(label="입지위기 개입", sales_mult=0.78, bal_ratio=0.13,
                             arrears=(1, 2), loans=(2, 4), overdue=(1, 2), rv=["rv_competition", "rv_low_traffic"]),
}
ARCH_KEYS = list(ARCHETYPES)

# 앵커(최종) 상태 목표 — triage 임계(A<0.15/B<0.40/C<0.65/D≥0.65)에 맞춘 회복 수준.
#   recover_frac: 피크 악화폭 중 회복되는 비율(피처 공통 기본값). 성공도 매출은 완만 회복(sales_rec 상한).
OUTCOMES = {
    "success": dict(status="recovered",        recover_frac=(0.90, 1.00), sales_rec=(0.88, 0.97),
                    arrears_final=0, next_action="분기 모니터링 전환"),
    "partial": dict(status="partial_recovery", recover_frac=(0.30, 0.48), sales_rec=(0.72, 0.82),
                    arrears_final=1, next_action="4주 후 현금흐름 재점검"),
    "fail":    dict(status="deteriorating",    recover_frac=(0.00, 0.10), sales_rec=(0.55, 0.70),
                    arrears_final=None, next_action="재개입 검토(2차 심층상담)"),  # None=피크 이상 재악화
}

INTERVENTION_TYPE = {  # 채점 crisis_type(1순위) → 개입 유형 라벨 (기존 cases 어휘 계승)
    "현금경색": "부담완화 상담", "매출위기": "매출회복 컨설팅", "부채과다": "대환·채무조정 검토",
    "창업초기": "창업초기 컨설팅", "운영불안": "운영개선 컨설팅", "입지위기": "입지전략 상담",
}

RMS = [("RM-001", "최연준"), ("RM-002", "김설빈")]


def _smooth(x: float) -> float:
    """0~1 스무스스텝(급락 대신 완만한 악화/회복 곡선)."""
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def _load_benchmark() -> dict:
    """(화면 area_type, 화면 subtype) → 서울 실측 월매출 median(만원). 동네평균의 원천."""
    bm = pd.read_csv(ROOT / "data" / "processed" / "seoul_benchmark.csv", encoding="utf-8-sig")
    table = {(r.area_type, r.food_subtype): float(r.monthly_sales_10k_med) for r in bm.itertuples()}
    out = {}
    for at in AREA_TYPES:
        for st in SUBTYPES:
            key = (AREA_TYPE_MAP.get(at, at), FOOD_SUBTYPE_MAP.get(st, st))
            v = table.get(key)
            if v is None:  # 벤치마크 미보유 셀 → 업종 median 폴백
                sub = [x for (a, s), x in table.items() if s == key[1]]
                v = float(np.median(sub)) if sub else 800.0
            out[(at, st)] = v
    return out


def _make_borrower(i: int, seed: int, bench: dict, *, rec_adj: float = 0.0,
                   depth_adj: int = 0) -> tuple[dict, list[dict]]:
    """차주 1명 프로필 + 24개월 피처 시계열 생성(점수 없음 — 채점은 build_scores).

    rec_adj/depth_adj: 자기교정 루프가 주는 보정값.
      rec_adj  — 회복 강도 가감(실현 결과가 의도보다 좋으면 −, 나쁘면 +).
      depth_adj — 피크 심도 강화(피크가 C/D 미달일 때 +1씩).
    """
    rng = np.random.default_rng(seed * 1000 + i)
    bid = f"B-IMPR-{i + 1:03d}"

    # ── 정적 프로필 ──
    arch_key = ARCH_KEYS[i % len(ARCH_KEYS)]
    arch = ARCHETYPES[arch_key]
    outcome_key = ["success"] * 30 + ["partial"] * 40 + ["fail"] * 30
    outcome_key = outcome_key[i] if i < 100 else "partial"
    out_cfg = OUTCOMES[outcome_key]

    province = "전라북도" if i % 2 == 0 else "전라남도"
    city = str(rng.choice(CITIES[province]))
    subtype = SUBTYPES[(i // 2) % len(SUBTYPES)]
    area_type = str(rng.choice(AREA_TYPES, p=[0.45, 0.25, 0.2, 0.1]))
    is_franchise = int(rng.random() < (0.35 if subtype in ("치킨", "패스트푸드") else 0.1))
    name = str(rng.choice(SURNAMES)) + str(rng.choice(GIVEN))
    store = f"{city[:2]} {rng.choice(STORE_WORDS[subtype])}"
    address = f"{province} {city} {rng.choice(STREETS)} {rng.integers(1, 250)}"

    # 업력: 창업초기만 1년 미만, 나머지 2~15년 (시작 시점 기준)
    biz_age0 = float(rng.uniform(0.15, 0.7)) if arch_key == "early_stage" else float(rng.uniform(2.0, 15.0))
    floor_area = int(rng.integers(30, 110))
    employees0 = int(np.clip(1 + rng.poisson(2), 1, 7))

    # ── 매출·동네평균: 절대↔상대 정합 계산 ──
    bench_med = bench[(area_type, subtype)]
    area_mean = bench_med * float(rng.uniform(0.92, 1.08))          # 이 동네의 평균(비교 분모)
    base_mult = float(rng.uniform(0.85, 1.15))                       # 건강기 상대 매출력
    if arch_key == "early_stage":
        base_mult *= 0.75                                            # 초기라 안착 전
    base_sales = area_mean * base_mult
    base_bal_ratio = float(rng.uniform(0.28, 0.40))                  # 건강기 평잔/매출

    # ── 타임라인: 악화 → 피크 → (익월)개입 → 회복/재악화 ──
    t_peak = int(rng.integers(5, 14))            # 2024-12 ~ 2025-08 → 개입 2025-01~09
    t_iv = t_peak + 1
    dec_start = max(1, t_peak - int(rng.integers(5, 10)))
    rec_dur = int(rng.integers(4, 8))            # 회복 정착 기간
    recover_frac = float(np.clip(rng.uniform(*out_cfg["recover_frac"]) + rec_adj, 0.0, 1.0))
    sales_rec = float(np.clip(rng.uniform(*out_cfg["sales_rec"]) + rec_adj * 0.3, 0.5, 0.98))

    _arrears_depth = depth_adj if arch_key in ("cash_crunch", "debt_overload") else 0
    arrears_peak = int(np.clip(rng.integers(arch["arrears"][0], arch["arrears"][1] + 1) + _arrears_depth, 1, 6))
    loans_healthy = int(rng.integers(1, 3))
    loans_peak = int(rng.integers(arch["loans"][0], arch["loans"][1] + 1))
    overdue_peak = int(rng.integers(arch["overdue"][0], arch["overdue"][1] + 1))
    loan_ratio = float(rng.uniform(5.0, 8.0)) if arch_key == "debt_overload" else float(rng.uniform(1.5, 3.5))

    # 피크 심도 보정(자기교정): 피크가 C/D 미달인 차주만 악화 폭 강화.
    #   유형 다양성 보존 — 평잔·미납 축(현금경색 신호)은 현금경색·부채과다에서만 깊어지고,
    #   나머지 아키타입은 매출 축으로만 깊어진다(안 그러면 전원 현금경색으로 수렴).
    deep_cash = arch_key in ("cash_crunch", "debt_overload")
    crisis_sales_mult = max(arch["sales_mult"] - (0.05 if deep_cash else 0.09) * depth_adj, 0.4)
    crisis_bal_ratio = arch["bal_ratio"] * (0.7 ** depth_adj if deep_cash else 1.0)

    # 상권 정적치
    dens_same0 = {"골목": 40, "발달": 25, "전통": 15, "관광": 30}[area_type] + int(rng.integers(-10, 60))
    dens_diff0 = int(dens_same0 * rng.uniform(2.5, 5.0))
    closure0 = float(rng.uniform(2.8, 4.5))
    pop0 = float(rng.uniform(-1.0, 1.2))
    yoy_healthy = float(rng.uniform(-1.0, 4.0))
    yoy_crisis = float(rng.uniform(-20.0, -9.0)) if crisis_sales_mult < 0.75 else float(rng.uniform(-12.0, -5.0))
    yoy_crisis -= 3.0 * depth_adj

    sales_series: list[float] = []
    rows: list[dict] = []
    for t, month in enumerate(MONTHS):
        # 악화 심도 0→1 (피크에서 1), 개입 후 회복 0→1
        sev = _smooth((t - dec_start) / max(t_peak - dec_start, 1)) if t >= dec_start else 0.0
        rec = _smooth((t - t_iv) / rec_dur) if t > t_iv else 0.0
        if outcome_key == "fail":
            # 일시 완화(개입 직후 2~3개월 0.25까지) 후 재악화 — 피크보다 소폭 더 악화까지 허용
            relief = 0.25 * _smooth((t - t_iv) / 2.5) if t > t_iv else 0.0
            fade = _smooth((t - t_iv - 3) / 4.0) if t > t_iv + 3 else 0.0
            eff = min(sev, 1.0) * (1 - relief * (1 - fade)) + max(0.15 - rec_adj, 0.0) * fade
        else:
            eff = sev * (1 - rec * recover_frac)
        eff = float(np.clip(eff, 0.0, 1.25))

        # 매출: 회복은 sales_rec 상한(부담완화 서사 — 매출 급반등 없음)
        crisis_sales = base_sales * crisis_sales_mult
        if t <= t_iv or outcome_key == "fail":
            sales = base_sales + (crisis_sales - base_sales) * eff
        else:
            target = base_sales * max(sales_rec, crisis_sales_mult)
            sales = crisis_sales + (target - crisis_sales) * rec
        sales *= float(rng.normal(1.0, 0.025))                       # 월 잡음(랜덤성)
        sales = max(sales, 80.0)
        sales_series.append(sales)

        # 평잔: 매출과 같은 심도 궤적, 비율로 계산
        bal_ratio = base_bal_ratio + (crisis_bal_ratio - base_bal_ratio) * eff
        if outcome_key == "partial":
            # 절반 회복 상한 — 단 교정(rec_adj>0)이 요구하면 상한을 완화해 포화 탈출
            cap = min(0.5 + max(rec_adj, 0.0), 0.85)
            bal_ratio = min(bal_ratio, base_bal_ratio * cap + crisis_bal_ratio)
        balance = max(base_sales * bal_ratio * float(rng.normal(1.0, 0.06)), 8.0)

        # 미납: 피크로 계단 상승 → 결과별 해소 (성공 0 / 부분 1 / 실패 재상승)
        if t <= t_iv:
            arrears = int(round(arrears_peak * sev))
        elif outcome_key == "fail":
            arrears = max(int(round(arrears_peak * eff)), arrears_peak - 1 if t < t_iv + 4 else arrears_peak)
            arrears = min(arrears + (1 if t >= t_iv + 8 else 0), 6)
        else:
            final = out_cfg["arrears_final"]
            arrears = max(final, int(round(arrears_peak * (1 - rec))))

        # 대출건수: 악화기 증가 → 성공(대환)시 정리, 실패시 +1 추가
        loans = loans_healthy + int(round((loans_peak - loans_healthy) * sev))
        if t > t_iv:
            if outcome_key == "success" and arch_key == "debt_overload":
                loans = max(loans_peak - 2, 2) if rec > 0.5 else loans_peak
            elif outcome_key == "fail" and t >= t_iv + 6:
                loans = min(loans_peak + 1, 9)
            else:
                loans = loans_peak if outcome_key != "success" else max(loans_peak - 1, loans_healthy)
        loan_bal = sales_series[0] * loan_ratio * (0.9 + 0.2 * (loans / max(loans_peak, 1)))

        # 연체이력(누적): 악화기에만 증가, 실패는 개입 후 1건 추가
        overdue = int(round(overdue_peak * sev))
        if t > t_iv:
            overdue = overdue_peak + (1 if outcome_key == "fail" and t >= t_iv + 6 else 0)

        # YOY: 창 안(12개월 이상)은 실제 계산(+잡음), 창 밖은 서사 기반(+잡음) — 단조 금지
        if t >= 12:
            yoy = (sales / sales_series[t - 12] - 1) * 100 + float(rng.normal(0, 0.6))
        else:
            yoy = yoy_healthy + (yoy_crisis - yoy_healthy) * sev + float(rng.normal(0, 1.8))

        # 운영·평판
        hiring = int(rng.poisson(1))
        if arch_key == "ops_unstable":
            hiring = int(np.clip(rng.poisson(1 + 7 * eff), 0, 10))
        emp = max(employees0 - (1 if (arch_key == "ops_unstable" and eff > 0.6) else 0), 1)
        drop_flag = int((arch_key in ("ops_unstable", "sales_decline")) and eff > 0.55 and rng.random() < 0.8)
        drop_mag = round(float(rng.uniform(0.4, 0.9)), 1) if drop_flag else 0.0

        # 리뷰 신호: 위기 구간 아키타입별 플래그, 성공 회복 후 긍정 재방문
        rv = {c: 0 for c in ("rv_quality_decline", "rv_portion_menu_shrink", "rv_low_traffic",
                             "rv_competition", "rv_positive_revisit")}
        if eff > 0.55:
            for c in arch["rv"]:
                rv[c] = 1
        if outcome_key == "success" and rec > 0.75 and rng.random() < 0.7:
            rv["rv_positive_revisit"] = 1

        # 상권(느린 변수): 입지위기만 구조적 악화(개입해도 상권은 회복 안 됨 — 차주 지표만 회복)
        if arch_key == "location_decline":
            closure = closure0 + 3.5 * sev + float(rng.normal(0, 0.15))
            pop = pop0 - 3.0 * sev + float(rng.normal(0, 0.1))
        else:
            closure = closure0 + float(rng.normal(0, 0.12))
            pop = pop0 + float(rng.normal(0, 0.08))

        phase = "before" if t < t_iv else ("intervention" if t == t_iv else "after")
        rows.append({
            "borrower_id": bid, "as_of_month": month,
            "scenario_tag": f"{arch_key}_{outcome_key}", "intervention_phase": phase,
            "biz_age_years": round(biz_age0 + t / 12, 1), "is_franchise": is_franchise,
            "floor_area_sqm": floor_area, "employee_count": emp,
            "monthly_sales_10k": int(round(sales)),
            "sales_vs_area_pct": round((sales / area_mean - 1) * 100, 1),
            "sales_growth_yoy_pct": round(yoy, 1),
            "loan_balance_10k": int(round(loan_bal)), "loan_count": loans,
            "overdue_history_count": overdue,
            "avg_account_balance_10k": int(round(balance)),
            "fixed_cost_arrears_count": arrears,
            "same_category_density_500m": dens_same0, "diff_category_density_500m": dens_diff0,
            "closure_rate_pct": round(closure, 1), "population_trend_pct": round(pop, 1),
            "delivery_rating_drop_flag": drop_flag, "delivery_rating_drop_mag": drop_mag,
            "hiring_post_freq_12m": hiring,
            "province": province, "city": city, "area_type": area_type, "food_subtype": subtype,
            **rv,
        })

    anchor_row = rows[-1]
    opened_year = 2026 - int(biz_age0 + 2)      # 대략(월 무시) — 프로필 표시용
    profile = {
        "borrower_id": bid, "business_name": store, "borrower_name": name,
        "masked_business_no": f"{rng.integers(400, 420)}-**-****",
        "food_subtype": subtype, "city": city, "province": province, "address": address,
        "opened_at": f"{max(opened_year, 2010)}-{rng.integers(1, 13):02d}-{rng.integers(1, 28):02d}",
        "biz_age_years": anchor_row["biz_age_years"],
        "loan_balance_10k": anchor_row["loan_balance_10k"],
        "rm_id": RMS[i % 2][0], "rm_name": RMS[i % 2][1],
        "is_franchise": is_franchise, "floor_area_sqm": floor_area,
        "employee_count": anchor_row["employee_count"],
        "intended_triage": "D" if arch["sales_mult"] < 0.75 or arch_key in ("cash_crunch", "debt_overload") else "C",
        "scenario_tag": f"{arch_key}_{outcome_key}",
        "archetype": arch_key, "intended_outcome": outcome_key,
        "intervention_month": MONTHS[t_iv],
    }
    return profile, rows


def build_cases(profiles: list[dict], scores: pd.DataFrame, seed: int) -> pd.DataFrame:
    """채점 결과 + 매칭엔진으로 개입 케이스 100건 산출 (상품·위기유형·before/after 전부 실산출)."""
    rng = np.random.default_rng(seed)
    products = PA.load_normalized(PRODUCTS_JSON)
    ts = pd.read_csv(OUT_TS, encoding="utf-8-sig")
    by_id = {b: g.set_index("as_of_month") for b, g in scores.groupby("borrower_id")}
    ts_by_id = {b: g.set_index("as_of_month") for b, g in ts.groupby("borrower_id")}

    cases = []
    for k, p in enumerate(profiles):
        bid = p["borrower_id"]
        g, tg = by_id[bid], ts_by_id[bid]
        iv_month = p["intervention_month"]
        peak_month = str(pd.Period(iv_month, freq="M") - 1)
        before = float(g.loc[peak_month, "score_12m"])
        after = float(g.loc[ANCHOR, "score_12m"])
        peak_triage = str(g.loc[peak_month, "triage"])
        anchor_triage = str(g.loc[ANCHOR, "triage"])
        crisis = [c for c in str(g.loc[peak_month, "crisis_type"] or "").split("|") if c]

        # 개입 상품: 결정적 매칭엔진 실행 → top-1 (고객 게이트 기준, 없으면 직원 게이트 폴백)
        borrower = tg.loc[peak_month].to_dict() | {"borrower_id": bid}
        cand = MT.match_for_borrower(borrower, peak_triage, crisis, products)
        if not cand:
            cand = MT.match_for_borrower(borrower, peak_triage, crisis, products, audience="staff")
        product_id = cand[0].product_id if cand else ""

        # 결과 라벨은 실현 등급(SSOT) 기준 — 의도와 다르면 데이터가 아니라 의도가 진 것
        status = {"A": "recovered", "B": "recovered", "C": "partial_recovery", "D": "deteriorating"}[anchor_triage]
        next_action = {"recovered": OUTCOMES["success"]["next_action"],
                       "partial_recovery": OUTCOMES["partial"]["next_action"],
                       "deteriorating": OUTCOMES["fail"]["next_action"]}[status]
        itype = INTERVENTION_TYPE.get(crisis[0] if crisis else "", f"{ARCHETYPES[p['archetype']]['label']}")

        cases.append({
            "intervention_id": f"IMP-{k + 1:03d}", "borrower_id": bid,
            "intervention_type": itype, "recommended_product_id": product_id,
            "intervention_at": f"{iv_month}-{rng.integers(5, 26):02d}",
            "approved_by_rm": "true", "rm_id": p["rm_id"], "rm_name": p["rm_name"],
            "outcome_status": status, "next_action": next_action,
            "score_merge_status": "merged",
            "before_score_12m": round(before, 4), "after_score_12m": round(after, 4),
            "delta_score_12m": round(after - before, 4),
            "score_note": f"before={peak_month}(개입직전달) after={ANCHOR}(앵커) · build_scores 실점수",
        })
    return pd.DataFrame(cases)


def build_effectiveness(cases: pd.DataFrame, scores: pd.DataFrame) -> pd.DataFrame:
    """위기유형×상품 효과 집계(개선 화면 SYS-21 입력). crisis는 개입월 직전달 채점 1순위."""
    peak_crisis = {}
    by_id = {b: g.set_index("as_of_month") for b, g in scores.groupby("borrower_id")}
    for _, r in cases.iterrows():
        peak_month = str(pd.Period(str(r["intervention_at"])[:7], freq="M") - 1)
        c = str(by_id[r["borrower_id"]].loc[peak_month, "crisis_type"] or "")
        peak_crisis[r["intervention_id"]] = c.split("|")[0] if c else "미분류"

    rows = []
    cases = cases.assign(_crisis=cases["intervention_id"].map(peak_crisis))
    for (crisis, pid), g in cases.groupby(["_crisis", "recommended_product_id"]):
        oc = g["outcome_status"].value_counts().to_dict()
        rows.append({
            "crisis_type": crisis, "product_id": pid, "n": len(g),
            "avg_delta_12m": round(float(g["delta_score_12m"].mean()), 4),
            "outcome_counts": "|".join(f"{k}:{v}" for k, v in sorted(oc.items())),
            "case_ids": "|".join(g["intervention_id"]),
        })
    return pd.DataFrame(rows).sort_values(["crisis_type", "product_id"])


def main() -> None:
    ap = argparse.ArgumentParser(description="개선 화면 코호트 100명 생성+실채점+개입기록")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--n", type=int, default=100)
    ap.add_argument("--top-n", type=int, default=10)
    args = ap.parse_args()

    bench = _load_benchmark()
    svc = ScoreService.load_model(ROOT / "artifacts" / "model_latest")

    # ── 생성→실채점→자기교정 루프 ──────────────────────────────────────
    #   의도(성공30/부분40/실패30)와 실현(앵커 등급)이 어긋난 차주만 회복 강도(rec)를,
    #   피크가 C/D 미달인 차주만 악화 심도(depth)를 조정해 재생성·재채점.
    #   점수 조작이 아니라 '피처 서사를 다시 쓰는' 교정 — 채점은 항상 실모델.
    ORDER = {"fail": 0, "partial": 1, "success": 2}
    A2O = {"A": "success", "B": "success", "C": "partial", "D": "fail"}
    adj = {i: {"rec": 0.0, "depth": 0, "prev": 0, "step": 0.10} for i in range(args.n)}
    profiles: list[dict] = []
    ts = scores = None
    s_recs = sh_recs = None
    for rnd in range(1, 15):
        profiles, ts_rows = [], []
        for i in range(args.n):
            prof, rows = _make_borrower(i, args.seed, bench,
                                        rec_adj=adj[i]["rec"], depth_adj=adj[i]["depth"])
            profiles.append(prof)
            ts_rows.extend(rows)
        ts = pd.DataFrame(ts_rows)[TS_COLS]
        s_recs, sh_recs = score_frame(svc, adapt_frame(ts.copy()), top_n=args.top_n)
        scores = pd.DataFrame(s_recs)

        by_id = {b: g.set_index("as_of_month") for b, g in scores.groupby("borrower_id")}
        n_fix = 0
        for i, p in enumerate(profiles):
            g = by_id[p["borrower_id"]]
            pm = str(pd.Period(p["intervention_month"], freq="M") - 1)
            if str(g.loc[pm, "triage"]) in ("A", "B"):       # 피크 미달 → 심도 강화
                adj[i]["depth"] = min(adj[i]["depth"] + 1, 4)
                n_fix += 1
            realized = A2O[str(g.loc[ANCHOR, "triage"])]
            delta = ORDER[realized] - ORDER[p["intended_outcome"]]   # +: 의도보다 좋음
            if delta:
                if adj[i]["prev"] * delta < 0:                # 방향 반전=경계 진동 → 스텝 누적 반감
                    adj[i]["step"] = max(adj[i]["step"] * 0.5, 0.015)
                adj[i]["rec"] -= adj[i]["step"] * delta
                # 회복 노브 포화(±0.3 초과) → 위기 심도를 보상 방향으로 조정해 탈출
                if delta > 0 and adj[i]["rec"] < -0.3:        # 의도보다 좋음 → 위기를 더 깊게
                    adj[i]["depth"] = min(adj[i]["depth"] + 1, 4)
                elif delta < 0 and adj[i]["rec"] > 0.3:       # 의도보다 나쁨 → 위기를 완만하게
                    adj[i]["depth"] = max(adj[i]["depth"] - 1, -2)
                adj[i]["prev"] = delta
                n_fix += 1
        print(f"[교정 r{rnd}] 조정 대상 {n_fix}건")
        if n_fix == 0:
            break

    OUT_TS.parent.mkdir(parents=True, exist_ok=True)
    ts.to_csv(OUT_TS, index=False, encoding="utf-8-sig")
    pd.DataFrame(profiles).to_csv(OUT_PROFILE, index=False, encoding="utf-8-sig")
    print(f"[생성] {OUT_TS.name} {len(ts)}행 / {OUT_PROFILE.name} {len(profiles)}명")

    OUT_SCORES_DIR.mkdir(parents=True, exist_ok=True)
    scores.to_csv(OUT_SCORES_DIR / "scores.csv", index=False, encoding="utf-8-sig")
    with open(OUT_SCORES_DIR / "shap_topn.jsonl", "w", encoding="utf-8") as f:
        for rec in sh_recs:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(f"[채점] improve/scores.csv {len(scores)}행")

    # ── 개입 케이스·추적·효과 집계 ──
    cases = build_cases(profiles, scores, args.seed)
    cases.to_csv(OUT_CASES, index=False, encoding="utf-8-sig")
    tracking = build_tracking(scores, cases)
    tracking.to_csv(OUT_TRACKING, index=False, encoding="utf-8-sig")
    effect = build_effectiveness(cases, scores)
    effect.to_csv(OUT_EFFECT, index=False, encoding="utf-8-sig")
    print(f"[개입] cases {len(cases)}건 / tracking {len(tracking)}행 / effectiveness {len(effect)}셀")

    # ── 검증 리포트: 의도 vs 실현 ──
    prof_df = pd.DataFrame(profiles).set_index("borrower_id")
    merged = cases.set_index("borrower_id").join(prof_df[["intended_outcome", "archetype"]])
    realized = merged["outcome_status"].map({"recovered": "success", "partial_recovery": "partial",
                                             "deteriorating": "fail"})
    print("\n[의도 vs 실현]")
    print(pd.crosstab(merged["intended_outcome"], realized).to_string())
    peak_tri = []
    by_id = {b: g.set_index("as_of_month") for b, g in scores.groupby("borrower_id")}
    for p in profiles:
        pm = str(pd.Period(p["intervention_month"], freq="M") - 1)
        peak_tri.append(str(by_id[p["borrower_id"]].loc[pm, "triage"]))
    print("[피크 등급 분포(전원 C/D여야 개입 정당)]", pd.Series(peak_tri).value_counts().to_dict())
    print("[매칭 실패(상품 없음)]", int((cases["recommended_product_id"] == "").sum()), "건")


if __name__ == "__main__":
    main()
