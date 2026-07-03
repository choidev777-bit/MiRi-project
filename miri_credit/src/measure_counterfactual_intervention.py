"""
반사실(counterfactual) 개입효과 측정(일회성 진단) — 히어로 서사 Δ가 과대추정인지 검증.

배경: docs/정량효과_ROI_검토.md §3-B의 손실회피 계산은 히어로 5명(n=5, 무작위 아님)의
개입 전후 실측 Δ(예: 박진철 D −0.752)를 등급 전체에 확장 적용했다. 그런데 그 Δ는
개입 상품(loan119, 부담완화 상담) 하나의 효과가 아니라 매출·평잔·고정비가 7개월간
동시에 좋아지는 "완전회복 서사" 전체의 누적치였다(§3-D에서 확인).

이 스크립트는 그 대신 상품이 **실제로 직접 건드리는 피처 하나만** 반사실로 바꾸고
(fixed_cost_arrears_count → 0, 나머지 전부 baseline 고정) 재점수화한다. 3부분:
  1) 박진철 단건 — 히어로 서사 Δ(-0.752) 대비 반사실 Δ 비교
  2) 100명 portfolio_dummy 전 등급 — 반사실 적용(§3-E 원본)
  3) 5000명 학습셋 전체 — 동일 반사실을 훨씬 큰 모수(N=5000)로 재확인(모수 확대 검증)
  4) 매출 시나리오 스윕 — 매출만 하락/무변화/상승시켜 매출의 순수 한계효과를 별도로 분리

히어로 anecdote 없이도 등급별(A/B/C/D) 인과적으로 깨끗한 Δ를 얻을 수 있고, B등급
데이터 갭(§3-B)도 자연히 해소된다. 산출물 없음(stdout 리포트만). 모델·인코더·원본 CSV
무수정(읽기 전용). 5000명 스코어링은 학습에 쓰인 동일 데이터라 "정확도" 검증이 아니라
"모델 함수 f(x)가 피처 변화에 얼마나 민감한가"를 보는 용도이므로 과적합 우려가 적용되지
않는다(§3-E 후속 메모 참조).

실행: uv run python src/measure_counterfactual_intervention.py
"""
from __future__ import annotations

import pandas as pd

from borrower_adapter import adapt_frame
from score_service import ScoreService

ARTIFACTS_DIR = "artifacts/model_latest"
PORTFOLIO_CSV = "../data/borrowers/portfolio_dummy.csv"
HEROES_CSV = "../data/borrowers/heroes_timeseries_plus.csv"
TRAIN_CSV = "data/raw/synthetic_food_jeonbuk_jeonnam_proxy.csv"


def _loss_avoidance_by_grade(port: pd.DataFrame, target: pd.DataFrame, label: str) -> pd.Series:
    summary = port.groupby("triage").size().rename("총인원").to_frame()
    summary["arrears>0_인원"] = target.groupby("triage").size()
    summary["평균Δ(대상만)"] = target.groupby("triage")["delta"].mean()
    summary["평균대출잔액_만원"] = port.groupby("triage")["loan_balance_10k"].mean()
    summary["손실회피_만원(LGD전)"] = (
        summary["arrears>0_인원"].fillna(0) * summary["평균대출잔액_만원"]
        * summary["평균Δ(대상만)"].fillna(0).abs()
    )
    print(f"\n=== {label} — 고정비 미납만 0으로 반사실 (N={len(port)}) ===")
    print(summary.round(4))
    total = summary["손실회피_만원(LGD전)"].sum()
    print(f"합계(LGD 전) = {total:,.0f}만원 ≈ {total / 10000:.2f}억원")
    for lgd in (0.40, 0.50, 0.60):
        print(f"  LGD {lgd:.0%} 적용 시 ≈ {total * lgd / 10000:.2f}억원")
    return summary


def main() -> None:
    svc = ScoreService.load_model(ARTIFACTS_DIR)

    # ── 1) 박진철 단건 ──
    heroes = adapt_frame(pd.read_csv(HEROES_CSV))
    row = heroes[(heroes.borrower_id == "B-HERO-001") & (heroes.as_of_month == "2025-10")].copy()
    base = svc.score_dataframe(row)
    cf = row.copy()
    cf["fixed_cost_arrears_count"] = 0
    cf_scored = svc.score_dataframe(cf)
    print("=== 박진철(B-HERO-001) 2025-10 baseline ===")
    print(f"baseline score_12m = {base['score_12m'].iloc[0]:.4f} ({base['triage'].iloc[0]})")
    print(f"반사실(고정비 미납만 0) score_12m = {cf_scored['score_12m'].iloc[0]:.4f} "
          f"({cf_scored['triage'].iloc[0]})")
    delta = cf_scored["score_12m"].iloc[0] - base["score_12m"].iloc[0]
    print(f"반사실 Δ = {delta:+.4f} (참고: 히어로 서사 7개월 후 실측 Δ = -0.752)")

    # ── 2) 100명 portfolio_dummy 전 등급 ──
    port100 = adapt_frame(pd.read_csv(PORTFOLIO_CSV))
    base100 = svc.score_dataframe(port100)
    port100 = port100.assign(triage=base100["triage"].values, score_12m_before=base100["score_12m"].values)
    target100 = port100[port100.fixed_cost_arrears_count > 0].copy()
    cf100 = target100.copy()
    cf100["fixed_cost_arrears_count"] = 0
    cf100_scored = svc.score_dataframe(cf100)
    target100["score_12m_after"] = cf100_scored["score_12m"].values
    target100["delta"] = target100["score_12m_after"] - target100["score_12m_before"]
    _loss_avoidance_by_grade(port100, target100, "100명 portfolio_dummy")

    # ── 3) 5000명 학습셋 전체 — 모수 확대 검증 ──
    train = pd.read_csv(TRAIN_CSV)
    base5000 = svc.score_dataframe(train)
    train = train.assign(triage=base5000["triage"].values, score_12m_before=base5000["score_12m"].values)
    target5000 = train[train.fixed_cost_arrears_count > 0].copy()
    cf5000 = target5000.copy()
    cf5000["fixed_cost_arrears_count"] = 0
    cf5000_scored = svc.score_dataframe(cf5000)
    target5000["score_12m_after"] = cf5000_scored["score_12m"].values
    target5000["delta"] = target5000["score_12m_after"] - target5000["score_12m_before"]
    _loss_avoidance_by_grade(train, target5000, "5000명 학습셋 전체(모수 50배)")

    # ── 4) 매출 시나리오 스윕 — 매출 단독 한계효과 분리 (100명 D/C/B 중 미납>0 대상) ──
    # 주의: monthly_sales_10k뿐 아니라 sales_vs_area_pct(동네평균 대비)·sales_growth_yoy_pct(전년비)도
    #   모델 FEATURE_COLS에 포함된 별도 입력이다. 매출만 바꾸고 이 둘을 그대로 두면 "raw 매출은
    #   떨어졌는데 동네평균 대비/전년비는 그대로"라는 내적으로 모순된 입력이 되어 모델이 왜곡된
    #   반응을 보인다(1차 시도에서 방향조차 안 맞는 노이즈로 확인됨). area 벤치마크·전년 매출은
    #   고정한다고 가정하고 두 파생값을 함께 재계산해 일관된 시나리오를 만든다.
    print("\n=== 매출 시나리오 스윕 (미납은 baseline 유지, 매출+파생피처 함께 변화) — 100명 대상군 ===")
    sales_scenarios = {"하락(-30%)": -0.30, "하락(-15%)": -0.15, "무변화(0%)": 0.0,
                        "상승(+15%)": 0.15, "상승(+30%)": 0.30, "상승(+69%,박진철실측)": 0.69}
    rows = []
    for name, pct in sales_scenarios.items():
        variant = target100.copy()
        variant["monthly_sales_10k"] = variant["monthly_sales_10k"] * (1 + pct)
        # sales_vs_area_pct·sales_growth_yoy_pct는 %값(예: -29.0=-29%). area 벤치마크·전년매출을
        #   고정한다고 보고 (1+신규pct)*(1+기존pct/100)-1 형태로 함께 스케일링(내적 일관성 유지).
        variant["sales_vs_area_pct"] = ((1 + pct) * (1 + variant["sales_vs_area_pct"] / 100) - 1) * 100
        variant["sales_growth_yoy_pct"] = ((1 + pct) * (1 + variant["sales_growth_yoy_pct"] / 100) - 1) * 100
        scored = svc.score_dataframe(variant)
        d = (scored["score_12m"].values - target100["score_12m_before"].values)
        rows.append({"시나리오": name, "평균Δ(매출만)": d.mean(),
                     "D등급평균Δ": d[target100.triage.values == "D"].mean() if (target100.triage.values == "D").any() else float("nan"),
                     "C등급평균Δ": d[target100.triage.values == "C"].mean() if (target100.triage.values == "C").any() else float("nan")})
    sweep_df = pd.DataFrame(rows).set_index("시나리오")
    print(sweep_df.round(4))
    print("\n(참고) 같은 대상군 '미납만 0' 반사실 평균Δ:", target100["delta"].mean())
    print("→ 매출 단독 스윕과 미납 반사실을 비교하면 완전회복 서사(§3-D) 중 '매출 몫' vs '미납 몫'을 분리해서 볼 수 있음.")


if __name__ == "__main__":
    main()
