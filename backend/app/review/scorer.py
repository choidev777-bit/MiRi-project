"""리뷰 채점/추출 (STAGE 7) — 운영 컴포넌트. LLM(이재용 모듈 재사용) + 결정적 폴백.

두 운영 경로(리뷰하이브리드_README §2):
  · score_review  : 리뷰 1건 → 운영건강도 1~5 (review_score.py 재사용).
  · extract_signals: 리뷰 1건 → 5 이진 선행신호 (review_llm_extract.py 재사용).

degrade 철학(LLM_ENABLED·RAG와 동일): 키 있으면 LLM, 없거나 실패하면 **결정적 키워드 규칙**으로
폴백 → 오프라인 데모에서도 항상 동작. 통제 어휘 밖은 만들지 않는다(지어내기 금지).
"""
from __future__ import annotations

import logging

from app import config
from app import miri_credit_bridge as mc  # noqa: F401 — sys.path 부트스트랩(review_* import 전)
from app.review.schemas import ReviewBinarySignals, ReviewHealthScore

logger = logging.getLogger("miri.review.scorer")

# 통제 어휘 키워드(결정적 폴백). 부분일치. review_score.py SYSTEM 예시와 정합.
_KW = {
    "폐업언급": ["문 닫", "폐업", "장사 접", "접으", "닫혀", "닫았", "헛걸음"],
    "위생문제": ["위생", "더럽", "벌레", "머리카락", "청결", "비위생"],
    "양메뉴축소": ["양이 줄", "양 줄", "양이 확 줄", "줄었", "줄어", "반찬 줄", "반찬이 줄",
                 "메뉴 줄", "양이 적", "재료 아", "양이 적어"],
    # 바닥 토큰 '별로'는 '주차가 별로' 같은 비품질 불만에 오탐 → 음식 맥락 앵커만 사용.
    "품질저하": ["예전 같지", "예전만", "맛이 없", "맛없", "맛이 떨어", "품질 저하", "맛이 별로", "음식이 별로"],
    "집객부진": ["손님 없", "손님이 없", "한산", "파리", "텅텅", "자리 많"],
    "경쟁심화": ["근처 새", "새로 생긴", "옆에 생긴", "경쟁", "대체"],
    # 바닥 토큰 '맛있'은 '안 맛있'에 substring 오탐(부정→긍정 역전) → 강한 긍정 앵커만 사용.
    "긍정재방문": ["단골", "재방문", "또 가", "또 방문", "웨이팅", "줄 서", "여전히", "항상 그대로"],
}
# 한글 태그 → 이진 신호명(extract용). 위생/폐업은 5신호에 없음(건강도 점수에만 반영).
_TAG_TO_SIGNAL = {
    "품질저하": "quality_decline",
    "양메뉴축소": "portion_menu_shrink",
    "집객부진": "low_traffic",
    "경쟁심화": "competition",
    "긍정재방문": "positive_revisit",
}


def _detect_tags(text: str) -> list[str]:
    t = text or ""
    return [tag for tag, kws in _KW.items() if any(k in t for k in kws)]


def _deterministic_health(text: str) -> ReviewHealthScore:
    """키워드 규칙 운영건강도(1~5). LLM 없이 항상 — 지어내지 않고 어휘 매칭만."""
    tags = _detect_tags(text)
    tagset = set(tags)
    risk = tagset & {"품질저하", "양메뉴축소", "집객부진", "경쟁심화"}
    if "폐업언급" in tagset or "위생문제" in tagset:
        score, reason = 1, "폐업/위생 등 강한 위험 신호 감지"
    elif risk:
        score, reason = 2, f"운영 악화 선행신호: {'·'.join(sorted(risk))}"
    elif "긍정재방문" in tagset:
        score, reason = 5, "단골·재방문 등 안정 운영 신호"
    else:
        score, reason = 3, "부실과 무관한 단순 감상·정보 부족"
    confidence = 0.6 if tags else 0.3
    return ReviewHealthScore(score=score, reason=reason, signals=tags,
                             confidence=confidence, method="deterministic", llmEnabled=False)


def _deterministic_extract(text: str) -> ReviewBinarySignals:
    """키워드 규칙 5 이진 신호. LLM 없이 항상."""
    tags = set(_detect_tags(text))
    flags = {sig: (tag in tags) for tag, sig in _TAG_TO_SIGNAL.items()}
    return ReviewBinarySignals(method="deterministic", llmEnabled=False, **flags)


async def score_review(text: str) -> ReviewHealthScore:
    """리뷰 1건 운영건강도. LLM 가용 시 review_score.py 재사용, 실패 시 결정적 폴백."""
    if config.LLM_ENABLED:
        try:
            from review_score import score_one  # noqa: PLC0415 — 키 있을 때만 지연 import

            s = await score_one(text)
            return ReviewHealthScore(
                score=s.score, reason=s.reason, signals=list(s.risk_signals),
                confidence=round(s.confidence, 3), method="llm", llmEnabled=True,
            )
        except Exception as e:  # noqa: BLE001 — LLM 실패 → 결정적 폴백(데모 안전)
            logger.warning("리뷰 채점 LLM 실패 → 결정적 폴백: %s", e)
    return _deterministic_health(text)


async def extract_signals(text: str) -> ReviewBinarySignals:
    """리뷰 1건 → 5 이진 선행신호. LLM 가용 시 review_llm_extract.py 재사용, 실패 시 폴백."""
    if config.LLM_ENABLED:
        try:
            from review_llm_extract import extract_one  # noqa: PLC0415

            sig = await extract_one(text)
            return ReviewBinarySignals(
                quality_decline=sig.quality_decline,
                portion_menu_shrink=sig.portion_menu_shrink,
                low_traffic=sig.low_traffic,
                competition=sig.competition,
                positive_revisit=sig.positive_revisit,
                method="llm", llmEnabled=True,
            )
        except Exception as e:  # noqa: BLE001 — 폴백
            logger.warning("리뷰 신호추출 LLM 실패 → 결정적 폴백: %s", e)
    return _deterministic_extract(text)
