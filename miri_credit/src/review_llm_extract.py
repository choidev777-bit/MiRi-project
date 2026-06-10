# -*- coding: utf-8 -*-
"""방식 A — 비정형 리뷰 → 설명가능한 정형 신호 5종 (LLM 추출기 / 운영 컴포넌트).

역할: 리뷰 1건 텍스트 → boolean 신호 5개(JSON). 임베딩(블랙박스) 대신 **명시적·감사가능한 신호**만
      추출해 LightGBM+SHAP 설명가능성을 보존한다. (기능명세 ⑤ 도구의 비정형 확장)

산출물 계약: heroes_reviews_signals.csv 와 동일 스키마
  review_id, borrower_id, as_of_month, quality_decline, portion_menu_shrink,
  low_traffic, competition, positive_revisit   (각 0/1)
→ 이 파일을 review_features.py 가 월별 rv_* 피처로 집계한다.

⚠️ PoC 단계에선 heroes_reviews_signals.csv 를 정답 라벨로 동봉했다(합성 리뷰 저자 라벨).
   이 모듈은 **그 라벨을 실데이터에서 재현하는 운영 경로**다. 실행엔 ANTHROPIC_API_KEY 필요.

의존: pydantic-ai (backend 스택과 동일). 모델 id는 환경변수 MIRI_LLM_MODEL 로 주입.
"""
from __future__ import annotations
import os
import csv
import asyncio
from pathlib import Path

from pydantic import BaseModel, Field
from pydantic_ai import Agent

ROOT = Path(__file__).resolve().parent.parent.parent
REVIEWS = ROOT / "data" / "borrowers" / "heroes_reviews.csv"
OUT_SIG = ROOT / "data" / "borrowers" / "heroes_reviews_signals_llm.csv"  # 운영 출력(정답과 비교용)

MODEL = os.getenv("MIRI_LLM_MODEL", "anthropic:claude-sonnet-4-5")  # 팀 설정값으로 교체


class ReviewSignals(BaseModel):
    """리뷰 1건에서 추출한 부실 선행신호(있으면 true). 근거 없으면 반드시 false(환각 금지)."""
    quality_decline: bool = Field(description="맛·품질 저하, '예전 같지 않다' 등 품질 악화 언급")
    portion_menu_shrink: bool = Field(description="양 줄음·반찬/메뉴 축소·재료 아낌 등 (현금경색 선행신호)")
    low_traffic: bool = Field(description="손님 없음·한산·집객 부진·입지/주차 불편 등 매출기반 약화")
    competition: bool = Field(description="근처 신규/경쟁점·대체 언급 등 경쟁 심화 신호")
    positive_revisit: bool = Field(description="호평·재방문 의사·단골·웨이팅 등 긍정 신호")


SYSTEM = (
    "너는 음식점 리뷰에서 '부실 선행신호'만 보수적으로 추출하는 분류기다. "
    "주어진 리뷰 텍스트에 명시적 근거가 있을 때만 해당 신호를 true로 한다. "
    "추측·확대해석 금지. 별점 절대값/감성 점수는 만들지 말고, 정의된 5개 신호만 판정한다. "
    "여러 신호가 동시에 참일 수 있고, 신호가 하나도 없으면 모두 false다."
)

agent = Agent(MODEL, output_type=ReviewSignals, system_prompt=SYSTEM)


@agent.output_validator
def _no_empty_hallucination(sig: ReviewSignals) -> ReviewSignals:
    # 출력 검증 자리(SYS-20 철학): 스키마 강제는 pydantic이, 정책 검증은 여기서 확장.
    return sig


async def extract_one(review_text: str) -> ReviewSignals:
    res = await agent.run(f"리뷰: {review_text}")
    return res.output


async def extract_csv(limit: int | None = None) -> None:
    rows = list(csv.DictReader(open(REVIEWS, encoding="utf-8-sig")))
    if limit:
        rows = rows[:limit]
    out = []
    # 동시성 제한(레이트리밋 보호)
    sem = asyncio.Semaphore(8)

    async def work(r):
        async with sem:
            sig = await extract_one(r["review_text"])
        return {"review_id": r["review_id"], "borrower_id": r["borrower_id"],
                "as_of_month": r["as_of_month"],
                "quality_decline": int(sig.quality_decline),
                "portion_menu_shrink": int(sig.portion_menu_shrink),
                "low_traffic": int(sig.low_traffic),
                "competition": int(sig.competition),
                "positive_revisit": int(sig.positive_revisit)}

    out = await asyncio.gather(*(work(r) for r in rows))
    cols = ["review_id", "borrower_id", "as_of_month", "quality_decline",
            "portion_menu_shrink", "low_traffic", "competition", "positive_revisit"]
    with open(OUT_SIG, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader(); w.writerows(out)
    print(f"[LLM] {len(out)}건 추출 → {OUT_SIG.name}")


if __name__ == "__main__":
    # 사용: ANTHROPIC_API_KEY 설정 후  uv run python miri_credit/src/review_llm_extract.py
    asyncio.run(extract_csv())
