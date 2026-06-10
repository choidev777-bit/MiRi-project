# -*- coding: utf-8 -*-
"""방식 A — 비정형 리뷰 신호를 월별 정형 피처로 집계·병합 (하이브리드 PoC).

입력:
  data/borrowers/heroes_reviews_signals.csv  (리뷰별 5신호 0/1 — 운영=LLM 추출기 출력, PoC=ground-truth)
  data/borrowers/heroes_timeseries.csv       (24개월 19+범주형 피처)
출력:
  data/borrowers/heroes_timeseries_plus.csv  (기존 + rv_* 5컬럼)

설계:
  · 각 (차주, as_of_month)에 대해 '직전 3개월 윈도우'[m-2 .. m] 리뷰의 신호 평균(0~1)을 피처로.
    (스냅샷 24개월 윈도우 설계와 정합 + 희소월 평활. 리뷰 0건 윈도우 → 0)
  · 추가 피처는 5개 고정 — 리뷰 개수와 무관(피처 폭발 없음).
  · 002 pre_open(개업 전) 월은 리뷰가 없으므로 자동 0.
"""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent  # repo root
SIG = ROOT / "data" / "borrowers" / "heroes_reviews_signals.csv"
TS  = ROOT / "data" / "borrowers" / "heroes_timeseries.csv"
OUT = ROOT / "data" / "borrowers" / "heroes_timeseries_plus.csv"

SIGNALS = ["quality_decline", "portion_menu_shrink", "low_traffic",
           "competition", "positive_revisit"]
RV_COLS = ["rv_" + s for s in SIGNALS]   # 모델 피처명
WINDOW = 3                                # 직전 3개월 평활


def _mkey(ym: str) -> int:
    y, m = int(ym[:4]), int(ym[5:]); return y * 12 + (m - 1)


def monthly_review_features(sig_rows: list[dict], borrower_id: str, as_of: str) -> dict:
    """차주 1명, 기준월의 직전 3개월 리뷰 신호 평균(0~1)을 rv_* dict로."""
    hi = _mkey(as_of); lo = hi - (WINDOW - 1)
    win = [r for r in sig_rows
           if r["borrower_id"] == borrower_id and lo <= _mkey(r["as_of_month"]) <= hi]
    if not win:
        return {c: 0.0 for c in RV_COLS}
    n = len(win)
    return {("rv_" + s): round(sum(int(r[s]) for r in win) / n, 4) for s in SIGNALS}


def build():
    sig_rows = list(csv.DictReader(open(SIG, encoding="utf-8-sig")))
    ts_rows = list(csv.DictReader(open(TS, encoding="utf-8-sig")))
    cols = list(ts_rows[0].keys()) + RV_COLS
    out = []
    for r in ts_rows:
        feats = monthly_review_features(sig_rows, r["borrower_id"], r["as_of_month"])
        out.append({**r, **feats})
    with open(OUT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader(); w.writerows(out)
    # LF 정규화
    b = open(OUT, "rb").read().replace(b"\r\n", b"\n"); open(OUT, "wb").write(b)
    return out, cols


if __name__ == "__main__":
    out, cols = build()
    print("rows:", len(out), "| 추가 rv_ 피처:", RV_COLS)
    # 아크 정렬 검증: 001(현금경색)·003(경쟁) 월별 추세
    for hid in ["B-HERO-001", "B-HERO-003"]:
        print("==", hid, "(rv_portion_menu_shrink / rv_competition / rv_positive_revisit) ==")
        for r in out:
            if r["borrower_id"] == hid:
                print("  ", r["as_of_month"], r["intervention_phase"][:8].ljust(8),
                      "shrink=%.2f comp=%.2f pos=%.2f" %
                      (r["rv_portion_menu_shrink"], r["rv_competition"], r["rv_positive_revisit"]))
