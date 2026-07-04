"""
whatif — 페르소나 수치 튜닝용 what-if 스코어링 CLI.

차주 시계열 CSV(김설빈 표기 그대로)를 학습된 모델(artifacts/model_latest)로 채점해
월별 점수·triage·위기유형·SHAP 위험사유(한글)를 표로 출력한다. 파일 저장 없음(눈 확인 전용).

리뷰 신호(rv_*): CSV에 rv_* 컬럼이 없으면 heroes_reviews_signals.csv에서 자동 집계해 병합
(review_features와 동일 로직 = 배치 파이프라인 _plus와 같은 점수). --no-reviews면 0 처리.

이재용 고정규칙 준수: 점수 로직 재구현 0 — adapt_frame → ScoreService → assess_dataframe wrap만.
사유는 local_shap_contribs(5-fold 평균, 위기유형과 같은 근거)에서 도출해 코히어런스 유지.

사용 (기본값: 원본 heroes_timeseries.csv 전체 차주 + 리뷰신호 자동 병합):
  uv run python src/whatif.py
  uv run python src/whatif.py --borrower B-HERO-001
  uv run python src/whatif.py my_draft.csv --no-reviews
"""
from __future__ import annotations

import argparse
import csv as _csv
import sys

import pandas as pd

import model as M
import review_features as RF
from assessment import assess_dataframe
from borrower_adapter import adapt_frame, REVIEW_SIGNAL_COLS
from build_scores import DEFAULT_ART
from score_service import ScoreService

DEFAULT_CSV = M.ROOT.parent / "data" / "borrowers" / "heroes_timeseries.csv"


def _merge_review_signals(raw: pd.DataFrame) -> pd.DataFrame:
    """rv_* 없는 CSV에 heroes_reviews_signals.csv 월별 집계를 병합(_plus 재현). 파일 없으면 skip."""
    if all(c in raw.columns for c in REVIEW_SIGNAL_COLS):
        return raw
    if not RF.SIG.exists():
        print(f"[경고] 리뷰신호 파일 없음({RF.SIG.name}) → rv_*=0 처리")
        return raw
    sig_rows = list(_csv.DictReader(open(RF.SIG, encoding="utf-8-sig")))
    feats = [RF.monthly_review_features(sig_rows, str(r["borrower_id"]), str(r["as_of_month"]))
             for _, r in raw.iterrows()]
    out = raw.copy()
    for c in REVIEW_SIGNAL_COLS:
        out[c] = [f[c] for f in feats]
    print(f"[리뷰신호] {RF.SIG.name} 병합(직전 3개월 평균) — 배치 _plus와 동일 로직")
    return out


def _reasons(contribs: dict, row: pd.Series, top_k: int = 3) -> str:
    """5-fold 평균 SHAP +기여 상위 top_k → 한글 위험사유(model 템플릿·억제규칙 재사용)."""
    risks = sorted(((f, v) for f, v in contribs.items()
                    if v > 0 and f not in M.RISK_SUPPRESS), key=lambda x: -x[1])[:top_k]
    return " · ".join(r for f, _ in risks if (r := M._format_reason(f, row.get(f))))


def run(csv_path: str, borrower: str | None, artifacts: str, top_k: int,
        use_reviews: bool = True) -> pd.DataFrame:
    raw = pd.read_csv(csv_path)
    if borrower:
        raw = raw[raw["borrower_id"].astype(str) == borrower].reset_index(drop=True)
        if raw.empty:
            raise SystemExit(f"CSV에 {borrower} 행 없음")
    if use_reviews:
        raw = _merge_review_signals(raw)
    df = adapt_frame(raw)   # 설빈 표기→학습어휘, rv_* 결측이면 0 채움

    svc = ScoreService.load_model(artifacts)
    records = assess_dataframe(svc, df)                    # score+triage+crisis (같은 result)
    contribs = M.local_shap_contribs(df, svc._result)      # 사유도 같은 5-fold 평균 근거

    rows = []
    # 사유 값 조회는 정규화된 df(모델 피처명) 기준 — raw는 설빈 컬럼명이라 조회 실패함.
    for rec, c, (_, r) in zip(records, contribs, df.iterrows()):
        rows.append({
            "borrower_id": rec["borrower_id"],
            "as_of_month": rec["as_of_month"],
            "score_3m": rec["score_3m"], "score_6m": rec["score_6m"],
            "score_12m": rec["score_12m"],
            "triage": rec["triage"],
            "expected_default": rec["expected_default_time"],
            "crisis_type": "|".join(rec["crisis_type"]) or "(없음→폴백)",
            "risk_reasons": _reasons(c, r, top_k),
        })
    return pd.DataFrame(rows).sort_values(["borrower_id", "as_of_month"]).reset_index(drop=True)


def main() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8")   # PowerShell 파이프 한글 깨짐 방지
    except Exception:
        pass
    ap = argparse.ArgumentParser(description="what-if 스코어링(페르소나 수치 튜닝 확인)")
    ap.add_argument("csv", nargs="?", default=str(DEFAULT_CSV),
                    help=f"차주 시계열 CSV (기본: {DEFAULT_CSV.name})")
    ap.add_argument("--borrower", default=None, help="특정 borrower_id만 (기본: 전체)")
    ap.add_argument("--artifacts", default=str(DEFAULT_ART), help="모델 아티팩트 디렉터리")
    ap.add_argument("--top-k", type=int, default=3, help="위험사유 개수")
    ap.add_argument("--no-reviews", action="store_true", help="리뷰신호 병합 생략(rv_*=0)")
    args = ap.parse_args()

    out = run(args.csv, args.borrower, args.artifacts, args.top_k,
              use_reviews=not args.no_reviews)
    pd.set_option("display.max_colwidth", 80)
    pd.set_option("display.width", 200)
    print(out.to_string(index=False))

    # 차주별 score_12m 추이 막대(등급 임계 감각용)
    for bid, g in out.groupby("borrower_id"):
        print(f"\n[{bid}] score_12m 추이  (A<0.15 / B<0.40 / C<0.65 / D)")
        for _, r in g.iterrows():
            bar = "#" * int(r["score_12m"] * 40)
            print(f"  {r['as_of_month']}  {r['score_12m']:.3f} {r['triage']}  {bar}")


if __name__ == "__main__":
    main()
