"""
build_scores — SYS-12 월별 시계열 스코어링 배치 (Phase 1).

김설빈 차주 시계열(heroes_timeseries·portfolio_dummy)에 학습된 모델을 적용해
(borrower_id, as_of_month)별 점수·triage·예상부실시점·위기유형(scores.csv)과
로컬 SHAP Top-N(shap_topn.jsonl)을 산출한다. E3 그래프·E6 검증·E2 큐의 입력.

설계(이재용 고정규칙 준수):
- 모델·인코더·점수 로직 재구현 0. ScoreService.score_dataframe + assessment.assess_dataframe +
  model.local_shap_contribs를 **재사용**(wrap만).
- 입력은 반드시 borrower_adapter.adapt_frame로 정규화(설빈 라벨→학습어휘). 안 하면 범주 전량 -1.
- 코히어런스(0607_score_logic §4 #6): score·crisis·shap을 **같은 result**에서 산출.
  local_shap_contribs는 전체 기여(top-N 아님)로 위기유형 합산 → 그 후 top-N 절단해 jsonl.
- 점수는 부실확률(0~1)이고 신용등급 아님. crisis_type []는 폴백 신호(환각 금지).

실행:
  uv run python src/build_scores.py                 # artifacts/model_latest로 설빈 시계열 스코어링
  uv run python src/build_scores.py --top-n 5       # SHAP 상위 5개만
  → data/scores.csv (행=차주×월) + data/shap_topn.jsonl (행=차주×월의 SHAP Top-N)
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import pandas as pd

import model as M
from score_service import ScoreService, ShapItem
from assessment import assess_dataframe
from borrower_adapter import adapt_frame

DEFAULT_ART = M.ROOT / "artifacts" / "model_latest"
DEFAULT_IN = M.ROOT.parent / "data" / "borrowers"   # 김설빈 차주 데이터(06-07/data/borrowers)
DEFAULT_OUT = M.ROOT / "data"
DEFAULT_INPUTS = ["heroes_timeseries_plus.csv", "portfolio_dummy.csv"]

# scores.csv 출력 계약(명령프롬프트 §5) — crisis_type은 csv에서 '|' 직렬화
SCORE_COLS = ["borrower_id", "as_of_month", "score_3m", "score_6m", "score_12m",
              "default_score", "triage", "expected_default_time", "crisis_type"]


def _shap_topn(contribs: dict, top_n: int) -> list[dict]:
    """행 전체 SHAP 기여 dict → |기여| 상위 top_n ShapItem(부호=direction) dict 리스트."""
    ranked = sorted(contribs.items(), key=lambda kv: -abs(kv[1]))[:top_n]
    return [
        ShapItem(feature=f, shap_value=round(float(v), 6),
                 direction="위험" if v > 0 else "완화", rank=i + 1).model_dump()
        for i, (f, v) in enumerate(ranked)
    ]


def build_scores(svc: ScoreService, df: pd.DataFrame, *, top_n: int = 10
                 ) -> tuple[list[dict], list[dict]]:
    """정규화된 시계열 df → (scores 레코드, shap_topn 레코드). 둘 다 같은 result·같은 df 기준.

    df는 이미 adapt_frame을 통과한(학습어휘) DataFrame이어야 한다.
    """
    records = assess_dataframe(svc, df, top_n=top_n)     # score+triage+crisis_type (같은 result)
    contribs = M.local_shap_contribs(df, svc._result)    # 전체 기여(top-N 아님), 같은 result
    shap_records = []
    for rec, c in zip(records, contribs):
        shap_records.append({
            "borrower_id": rec["borrower_id"],
            "as_of_month": rec["as_of_month"],
            "horizon": M.PRIMARY_HORIZON,
            "items": _shap_topn(c, top_n),
        })
        rec["crisis_type"] = "|".join(rec["crisis_type"])   # csv 직렬화(빈 리스트→"")
    return records, shap_records


def dedup_by_key(scores: list[dict], shap: list[dict]) -> tuple[list[dict], list[dict]]:
    """(borrower_id, as_of_month) 키 유일화. 히어로가 portfolio_dummy에도 들어있어 중복 →
    입력 순서상 먼저 온 것(heroes 시계열)을 유지(keep first). scores·shap을 같은 마스크로."""
    seen: set[tuple] = set()
    u_scores, u_shap = [], []
    for s_rec, sh_rec in zip(scores, shap):
        key = (s_rec["borrower_id"], s_rec["as_of_month"])
        if key in seen:
            continue
        seen.add(key)
        u_scores.append(s_rec)
        u_shap.append(sh_rec)
    return u_scores, u_shap


def _print_hero_curve(scores: list[dict], hero_id: str = "B-HERO-001") -> None:
    """검증: 박진철(위기→개입→회복)의 월별 score_12m 곡선을 출력."""
    rows = sorted((r for r in scores if r["borrower_id"] == hero_id),
                  key=lambda r: r["as_of_month"])
    if not rows:
        return
    print(f"\n[검증] {hero_id} 월별 score_12m (위기→개입→회복 곡선):")
    for r in rows:
        bar = "#" * int(r["score_12m"] * 40)
        print(f"  {r['as_of_month']}  {r['score_12m']:.3f} {r['triage']}  {bar}")
    peak = max(rows, key=lambda r: r["score_12m"])
    last = rows[-1]
    print(f"  → 피크 {peak['as_of_month']}={peak['score_12m']:.3f} / "
          f"최종 {last['as_of_month']}={last['score_12m']:.3f} "
          f"({'회복(OK)' if last['score_12m'] < peak['score_12m'] else '미회복'})")


def main() -> None:
    ap = argparse.ArgumentParser(description="SYS-12 월별 시계열 스코어링 (Phase 1)")
    ap.add_argument("--artifacts", default=str(DEFAULT_ART), help="학습 아티팩트 디렉터리")
    ap.add_argument("--in-dir", default=str(DEFAULT_IN), help="차주 CSV 디렉터리(설빈)")
    ap.add_argument("--out-dir", default=str(DEFAULT_OUT), help="scores.csv/shap_topn.jsonl 출력")
    ap.add_argument("--inputs", nargs="+", default=DEFAULT_INPUTS, help="입력 CSV 파일명")
    ap.add_argument("--top-n", type=int, default=10, help="SHAP Top-N 개수")
    args = ap.parse_args()

    svc = ScoreService.load_model(args.artifacts)   # 배치는 df 직접 → feature_store 불필요
    in_dir = Path(args.in_dir)
    all_scores: list[dict] = []
    all_shap: list[dict] = []
    for name in args.inputs:
        raw = pd.read_csv(in_dir / name)
        adf = adapt_frame(raw)                      # 설빈 라벨 → 학습어휘(필수)
        # 리뷰 신호 rv_* 없는 차주(portfolio_dummy 등) = 신호 없음 → 0.0 채움(LightGBM 견고).
        for rc in ["rv_quality_decline", "rv_portion_menu_shrink", "rv_low_traffic",
                   "rv_competition", "rv_positive_revisit"]:
            if rc not in adf.columns:
                adf[rc] = 0.0
        s, sh = build_scores(svc, adf, top_n=args.top_n)
        all_scores += s
        all_shap += sh
        print(f"[스코어링] {name}: {len(s)}행")

    # (borrower_id, as_of_month) 키 유일화 — 히어로가 portfolio_dummy에도 들어있어 중복.
    n_before = len(all_scores)
    all_scores, all_shap = dedup_by_key(all_scores, all_shap)
    if n_before != len(all_scores):
        print(f"[dedup] 중복 (borrower_id, as_of_month) {n_before - len(all_scores)}행 제거(heroes 우선)")

    out = Path(args.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    scores_df = pd.DataFrame(all_scores)[SCORE_COLS]
    scores_path = out / "scores.csv"
    scores_df.to_csv(scores_path, index=False, encoding="utf-8-sig")
    shap_path = out / "shap_topn.jsonl"
    with open(shap_path, "w", encoding="utf-8") as f:
        for rec in all_shap:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    print(f"\n[저장] {scores_path.relative_to(M.ROOT)} ({len(scores_df)}행) "
          f"+ {shap_path.relative_to(M.ROOT)} ({len(all_shap)}행)")
    print("[triage 분포]", scores_df["triage"].value_counts().sort_index().to_dict())
    _print_hero_curve(all_scores)


if __name__ == "__main__":
    main()
