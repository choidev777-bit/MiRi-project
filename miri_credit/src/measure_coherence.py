"""
코히어런스 측정(2번 미해결, 일회성 진단) — fold-0 SHAP vs 5-fold 평균 SHAP 위기유형 불일치율.

배경: 점수·triage = 5-fold 평균(model.score), 위기유형 = fold-0 단일모델 SHAP(local_shap_contribs).
이 스크립트는 build_scores와 **동일 입력·동일 dedup**으로 각 행의 위기유형을
(A) fold-0 SHAP  (B) 5-fold 평균 SHAP  두 방식으로 산출해 갈리는 건수를 센다.
산출물 없음(stdout 리포트만). 모델·인코더 무수정(읽기 전용).

실행: uv run python src/measure_coherence.py
"""
from __future__ import annotations

import numpy as np
import pandas as pd
import shap

import model as M
import crisis_type as CT
from score_service import ScoreService
from assessment import assess_dataframe
from borrower_adapter import adapt_frame
from build_scores import dedup_by_key, DEFAULT_IN, DEFAULT_INPUTS, DEFAULT_ART


def avg_contribs(df: pd.DataFrame, result: dict) -> list[dict]:
    """5-fold 모델 각각의 12m SHAP을 평균한 행별 기여 dict 리스트(점수와 같은 앙상블 베이스)."""
    df2, _ = M.preprocess(df.copy(), result["encoders"])
    X = df2[M.FEATURE_COLS]
    models = result["horizons"][M.PRIMARY_HORIZON]["models"]
    acc = None
    for m in models:
        sv = shap.TreeExplainer(m).shap_values(X)
        if isinstance(sv, list):
            sv = sv[1] if len(sv) > 1 else sv[0]
        acc = sv if acc is None else acc + sv
    acc = acc / len(models)
    return [{f: float(v) for f, v in zip(M.FEATURE_COLS, acc[i])} for i in range(len(X))]


def main() -> None:
    svc = ScoreService.load_model(str(DEFAULT_ART))
    rows: list[dict] = []
    for name in DEFAULT_INPUTS:
        raw = pd.read_csv(DEFAULT_IN / name)
        adf = adapt_frame(raw)
        records = assess_dataframe(svc, adf)                 # triage + fold-0 위기유형
        avg_c = avg_contribs(adf, svc._result)               # 5-fold 평균 기여
        for i, rec in enumerate(records):
            triage = rec["triage"]
            crisis_avg = CT.shap_to_crisis_type(avg_c[i], triage)
            rows.append({
                "borrower_id": rec["borrower_id"],
                "as_of_month": rec["as_of_month"],
                "triage": triage,
                "crisis_fold0": rec["crisis_type"],          # list
                "crisis_avg": crisis_avg,                    # list
            })

    # build_scores와 동일 dedup(키 유일화, heroes 우선)
    rows, _ = dedup_by_key(rows, rows)

    total = len(rows)
    diff_set = [r for r in rows if set(r["crisis_fold0"]) != set(r["crisis_avg"])]
    diff_order = [r for r in rows
                  if set(r["crisis_fold0"]) == set(r["crisis_avg"])
                  and r["crisis_fold0"] != r["crisis_avg"]]

    print(f"총 {total}행 (build_scores와 동일 입력·dedup)")
    print(f"위기유형 집합 불일치: {len(diff_set)}행 ({len(diff_set)/total:.1%})")
    print(f"집합 동일·순서만 차이: {len(diff_order)}행")
    if diff_set:
        print("\n[집합 불일치 상세]")
        print(f"{'borrower_id':<14}{'triage':<7}{'fold0':<22}{'5-avg'}")
        for r in diff_set:
            print(f"{r['borrower_id']:<14}{r['triage']:<7}"
                  f"{'/'.join(r['crisis_fold0']) or '-':<22}{'/'.join(r['crisis_avg']) or '-'}")
    else:
        print("\n→ 집합 불일치 0건: fold-0와 5-fold 평균 위기유형이 전부 동일.")


if __name__ == "__main__":
    main()
