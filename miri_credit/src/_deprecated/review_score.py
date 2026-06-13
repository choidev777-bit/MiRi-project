# -*- coding: utf-8 -*-
# DEPRECATED 2026-06-13 (D1): 리뷰 1~5 운영건강도 폐기. 모델 미사용·이력 보존용.
# → 리뷰는 5개 이진신호(rv_*)로 모델에 직접 반영(review_llm_extract.py + model.py FEATURE_COLS).
"""리뷰 운영건강도 채점기 — 리뷰 1건 → 1~5점 + 신호태그.

역할: LLM이 리뷰 한 건을 읽고 "이 가게가 얼마나 건강하게 운영되는가"를
      1(위험) ~ 5(안정) 점수로 평가한다. 맛 평가가 아닌 운영건강도 평가.

산출물 계약:
  score: int 1~5      — 월별 평균 → 추세 곡선 (트렌드가 리스크 신호)
  reason: str         — 채점 근거 한 줄 (감사용)
  risk_signals: list  — 감지된 신호 어휘 (직원 화면 E3/E4 연동)
  confidence: float   — 정보 충분도 (모호한 리뷰 필터용)

이 모듈과 review_llm_extract.py 의 분업:
  review_llm_extract  → 이진 신호(0/1) 추출 → LightGBM rv_* 피처로 투입
  review_score (여기) → 1~5 점수 → 월별 평균 → 트렌드 차트 (화면 C2/E3)

⚠️ 실행 시 ANTHROPIC_API_KEY 환경변수 필요.
   Python 단독 호출 금지. 반드시 `uv run python` 사용.
"""
from __future__ import annotations

import asyncio
import csv
import os
import statistics
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field
from pydantic_ai import Agent

ROOT = Path(__file__).resolve().parent.parent.parent
REVIEWS = ROOT / "data" / "borrowers" / "heroes_reviews.csv"
OUT_SCORES = ROOT / "data" / "borrowers" / "heroes_reviews_scores_llm.csv"
OUT_MONTHLY = ROOT / "data" / "borrowers" / "heroes_monthly_health_score.csv"

MODEL = os.getenv("MIRI_LLM_MODEL", "anthropic:claude-sonnet-4-6")

# 통제 어휘 — 지어내기 방지. review_llm_extract 5신호 + 위생·폐업 2개 추가.
RiskSignal = Literal[
    "품질저하",    # rv_quality_decline  — "예전 같지 않다", 맛/품질 하락
    "양메뉴축소",  # rv_portion_menu_shrink — 양·반찬·메뉴 줄임 (현금경색 선행신호)
    "집객부진",    # rv_low_traffic      — 손님 없음·한산
    "경쟁심화",    # rv_competition      — 근처 신규/경쟁점 언급
    "긍정재방문",  # rv_positive_revisit — 단골·재방문·웨이팅 (완화신호)
    "위생문제",    # 신규 — 위생·청결 심각
    "폐업언급",    # 신규 — 문 닫음·장사 접음 언급
]


class ReviewScore(BaseModel):
    """리뷰 1건의 운영건강도 평가 결과."""
    score: int = Field(ge=1, le=5, description="1 매우나쁨 ~ 5 매우좋음 (운영 건강도, 맛 평가 아님)")
    reason: str = Field(description="채점 근거 한 줄 (한국어)")
    risk_signals: list[RiskSignal] = Field(
        default_factory=list,
        description="감지된 신호(없으면 빈 리스트). 정의된 어휘 외 지어내기 금지.",
    )
    confidence: float = Field(
        ge=0.0, le=1.0,
        description="정보 충분도. 리뷰가 모호하거나 정보 부족이면 낮게(0.3 이하).",
    )


# ────────────────────────────────────────────────
# 채점 지침 (시스템 프롬프트)
# 전문은 docs/리뷰채점_지침.md 참조.
# ────────────────────────────────────────────────
SYSTEM = """\
당신은 소상공인 부실 조기경보 시스템 '미리(Miri)'의 리뷰 분석가입니다.
음식점 리뷰 한 건을 읽고, "이 가게가 얼마나 건강하게 운영되고 있는가
(= 폐업·부실 위험이 낮은가)"를 1~5점으로 평가합니다.

⚠️ 핵심 원칙 — 이것은 '맛 평가'가 아니라 '운영 건강도 평가'입니다.
- 맛 칭찬만으로 5점을 주지 마세요. 운영이 흔들리는 신호가 같이 있으면 낮춥니다.
- 맛 불만이어도 부실과 무관한 단순 취향이면 과하게 낮추지 마세요.

[채점 기준]
5점 (매우 건강) : 단골·재방문·웨이팅·"항상 그대로 좋다" 등 안정·번성 신호
4점 (건강)      : 대체로 만족, 부정 신호 없음
3점 (보통/보류) : 긍·부정 혼재, 부실과 무관한 단순 감상, 또는 정보 부족
2점 (주의 신호) : 운영 악화 선행신호 — "예전 같지 않다", "양/반찬이 줄었다",
                  "손님이 없더라", "직원이 자주 바뀐다", 서비스 질 하락
1점 (위험 신호) : 강한 위험 — 위생 문제, "곧 문 닫는대요"·폐업 언급, 심각·연속 악화

[신호 태그] 감지된 신호를 risk_signals에 모두 표시:
  품질저하 · 양메뉴축소 · 집객부진 · 경쟁심화 · 긍정재방문 · 위생문제 · 폐업언급

[주의]
- 리뷰 한 건만 보고 판단합니다. 추측으로 위험을 지어내지 마세요.
- 정보가 부족하거나 모호하면 3점 + 빈 신호 + 낮은 confidence(0.3 이하).
- 한국어로 reason을 한 줄 작성합니다.
- 하나의 리뷰에 긍정·부정 신호가 공존할 수 있습니다. 점수는 운영위험 관점에서 종합 판단합니다.
"""

# Few-shot 예시는 사용자 메시지에 인라인 삽입 (SYSTEM에 넣으면 길이 낭비)
_FEW_SHOT_PREFIX = """\
[채점 예시]
리뷰: "오픈 때부터 단골인데 여전히 맛있어요. 점심엔 웨이팅도 있고."
→ score=5, signals=["긍정재방문"], reason="단골·웨이팅 등 안정 운영 신호"

리뷰: "예전엔 반찬도 푸짐했는데 요즘 양이 확 줄었네요. 사장님 바뀌었나?"
→ score=2, signals=["양메뉴축소","품질저하"], reason="양 축소·운영 변화 = 현금경색 선행신호"

리뷰: "맛은 그냥 그래요. 위치가 좀 애매."
→ score=3, signals=[], reason="부실과 무관한 단순 취향·정보 부족", confidence=0.4

리뷰: "두 번이나 갔는데 문 닫혀 헛걸음. 장사 접으셨나…"
→ score=1, signals=["폐업언급","집객부진"], reason="폐업 의심 언급 = 강한 위험 신호"

[채점 대상]
"""

agent = Agent(MODEL, output_type=ReviewScore, system_prompt=SYSTEM)


async def score_one(review_text: str) -> ReviewScore:
    """리뷰 1건 → ReviewScore."""
    res = await agent.run(f"{_FEW_SHOT_PREFIX}리뷰: {review_text}")
    return res.output


async def score_csv(limit: int | None = None) -> None:
    """heroes_reviews.csv 전체 채점 → 리뷰별 점수 CSV + 월별 평균 CSV 출력."""
    rows = list(csv.DictReader(open(REVIEWS, encoding="utf-8-sig")))
    if limit:
        rows = rows[:limit]

    sem = asyncio.Semaphore(8)

    async def work(r: dict) -> dict:
        async with sem:
            s = await score_one(r["review_text"])
        return {
            "review_id": r["review_id"],
            "borrower_id": r["borrower_id"],
            "as_of_month": r["as_of_month"],
            "score": s.score,
            "confidence": round(s.confidence, 3),
            "risk_signals": "|".join(s.risk_signals),
            "reason": s.reason,
        }

    scored = await asyncio.gather(*(work(r) for r in rows))

    # ── 리뷰별 CSV ──────────────────────────────
    score_cols = ["review_id", "borrower_id", "as_of_month", "score",
                  "confidence", "risk_signals", "reason"]
    with open(OUT_SCORES, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=score_cols)
        w.writeheader()
        w.writerows(scored)
    print(f"[score] {len(scored)}건 채점 → {OUT_SCORES.name}")

    # ── 월별 평균 CSV (트렌드용) ──────────────────
    _write_monthly(scored)


def _write_monthly(scored: list[dict]) -> None:
    """(borrower_id, as_of_month) 단위로 score 평균 집계 → 월별 추세 CSV."""
    from collections import defaultdict
    groups: dict[tuple, list[float]] = defaultdict(list)
    for r in scored:
        key = (r["borrower_id"], r["as_of_month"])
        groups[key].append(float(r["score"]))

    monthly = [
        {
            "borrower_id": bid,
            "as_of_month": month,
            "avg_score": round(statistics.mean(scores), 3),
            "review_count": len(scores),
        }
        for (bid, month), scores in sorted(groups.items())
    ]

    monthly_cols = ["borrower_id", "as_of_month", "avg_score", "review_count"]
    with open(OUT_MONTHLY, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=monthly_cols)
        w.writeheader()
        w.writerows(monthly)
    print(f"[score] 월별 평균 → {OUT_MONTHLY.name}")


if __name__ == "__main__":
    # 사용: ANTHROPIC_API_KEY 설정 후  uv run python miri_credit/src/review_score.py
    # 빠른 검증(10건): uv run python miri_credit/src/review_score.py --limit 10
    import sys
    limit = None
    if "--limit" in sys.argv:
        idx = sys.argv.index("--limit")
        limit = int(sys.argv[idx + 1])
    asyncio.run(score_csv(limit=limit))
