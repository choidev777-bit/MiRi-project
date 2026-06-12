"""차주 평가(점수·SHAP) 캐시 — 상세 모달의 마지막 라이브 비용(LightGBM+SHAP)을 제거한다.

mc.assess_borrower는 요청당 ~0.5–1s(특히 SHAP). 앵커월 고정 데모에선 차주별 평가가 불변이라
borrower_id로 캐시한다. precompute가 채워 스냅샷에 싣고 부팅 시 prime → 상세 엔드포인트가
SHAP를 라이브로 돌리지 않아 모달이 ~200ms(어떤 부하에도 3초 천장에 큰 여유). 미스는 즉석
계산 후 캐시(안전 폴백). 본선 실시간이면 TTL/무효화로 교체(narration 캐시와 동일 철학).
"""
from __future__ import annotations

from app import miri_credit_bridge as mc

_ASSESS_CACHE: dict[str, "mc.RiskAssessment"] = {}


def get(score_service, borrower_id: str):
    """캐시된 RiskAssessment 반환(없으면 계산 후 캐시). DataUnavailable은 캐시하지 않음."""
    cached = _ASSESS_CACHE.get(borrower_id)
    if cached is not None:
        return cached
    a = mc.assess_borrower(score_service, borrower_id)
    if not isinstance(a, mc.DataUnavailable):
        _ASSESS_CACHE[borrower_id] = a
    return a


def clear_assess_cache() -> None:
    _ASSESS_CACHE.clear()


def assess_cache_items() -> list[dict]:
    """캐시 → 직렬화 리스트(스냅샷 저장용). [{borrower_id, assessment}]."""
    return [{"borrower_id": k, "assessment": v.model_dump()} for k, v in _ASSESS_CACHE.items()]


def prime_assess_cache(items: list[dict]) -> int:
    """스냅샷 리스트 → 캐시 적재(부팅 로드용). 적재 건수 반환. 손상 엔트리는 건너뜀."""
    n = 0
    for it in items or []:
        try:
            _ASSESS_CACHE[it["borrower_id"]] = mc.RiskAssessment.model_validate(it["assessment"])
            n += 1
        except Exception:  # noqa: BLE001 — 손상 엔트리는 라이브 계산으로 폴백(비치명)
            continue
    return n
