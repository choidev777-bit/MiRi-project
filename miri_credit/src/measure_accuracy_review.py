"""agent 추출(_llm) vs 김설빈 정답 일치율 — 하이브리드 작동 증거 리포트 (Phase 5).

목적: 우리 Pydantic AI agent(review_llm_extract.py)가 리뷰글을 읽고 0/1 신호 5개를
      정답(heroes_reviews_signals.csv)과 N% 일치로 재현하는지 측정 = "비정형→수치화" 증명.

전제(데모 무관, D4): 데모는 김설빈 정답값을 쓴다. 본 스크립트는 agent '능력 테스트' 전용이며
      heroes_reviews_signals.csv(데모 정답)는 절대 수정하지 않는다(읽기 전용).

실행:
  1) (ANTHROPIC_API_KEY 필요) agent 표본 추출:
       # PowerShell:  $env:ANTHROPIC_API_KEY="..."
       # bash:        export ANTHROPIC_API_KEY=...
       uv run python src/review_llm_extract.py        # → heroes_reviews_signals_llm.csv
       # API 절약: review_llm_extract의 extract_csv(limit=N)로 표본만.
  2) 일치율 리포트:
       uv run python src/measure_accuracy_review.py
"""
from __future__ import annotations

import csv
import sys
from pathlib import Path

BORROWERS = Path(__file__).resolve().parent.parent.parent / "data" / "borrowers"
TRUTH = BORROWERS / "heroes_reviews_signals.csv"          # 김설빈 정답(데모) — 읽기 전용
PRED = BORROWERS / "heroes_reviews_signals_llm.csv"        # agent 출력(능력 테스트)
SIGNALS = ["quality_decline", "portion_menu_shrink", "low_traffic",
           "competition", "positive_revisit"]


def _load(path: Path) -> dict[str, dict]:
    with open(path, encoding="utf-8-sig", newline="") as f:
        return {r["review_id"]: r for r in csv.DictReader(f)}


def main() -> None:
    if not PRED.exists():
        print(f"[안내] agent 출력이 아직 없습니다: {PRED.name}")
        print("  → ANTHROPIC_API_KEY 설정 후 `uv run python src/review_llm_extract.py`로 먼저 생성하세요")
        print("    (표본만 뽑으려면 extract_csv(limit=N)). 데모 정답(heroes_reviews_signals.csv)은 불변.")
        sys.exit(0)

    truth, pred = _load(TRUTH), _load(PRED)
    ids = [i for i in pred if i in truth]
    if not ids:
        print("[경고] 공통 review_id가 없습니다 — _llm.csv의 review_id가 정답과 정합인지 확인하세요.")
        sys.exit(1)

    print(f"=== agent 0/1 추출 정확도 (n={len(ids)} 리뷰 · 정답=heroes_reviews_signals.csv) ===")
    total = 0.0
    for s in SIGNALS:
        acc = sum(str(truth[i][s]) == str(pred[i][s]) for i in ids) / len(ids)
        total += acc
        print(f"  {s:20s} 일치율 {acc:6.1%}")
    print(f"  {'-' * 34}")
    print(f"  {'평균':18s} 일치율 {total / len(SIGNALS):6.1%}")
    print("\n→ 하이브리드 증명: agent가 비정형 리뷰를 0/1 신호로 재현(이 수치를 발표 근거로).")


if __name__ == "__main__":
    main()
