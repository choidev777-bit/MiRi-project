"""위기유형 6종 → arche 8종 매핑 (docs/ARCHITECTURE.md SSOT).

방향: 모델 crisis_type을 SSOT로, 화면 arche(types.ts union 고정)로 단방향 흡수.
화면에 신규 arche 추가 ❌ — 어댑터가 매핑만 부담(라벨 텍스트는 김민기 협의 여지).

| crisis_type | arche | 비고 |
|-------------|-------|------|
| 현금경색 | cashgap | 직접 |
| 매출위기 | sales | 직접 |
| 부채과다 | card | 한도근접 흡수 |
| 창업초기 | newstore | 직접 |
| 운영불안 | cost | 고정비 흡수 |
| 입지위기 | seasonal | ⚠️ 임시흡수(김민기 라벨 협의) |
| (triage A · 위기 []) | stable | 안정 |

`settle`(정산지연)은 6종에 직접 대응 없음 → 매핑 미사용(필요 시 운영불안 분기).
"""
from __future__ import annotations

# arche 8종 (types.ts union 고정)
ARCHE_TYPES = (
    "cashgap", "sales", "cost", "settle", "seasonal", "card", "newstore", "stable",
)

CRISIS_TO_ARCHE: dict[str, str] = {
    "현금경색": "cashgap",
    "매출위기": "sales",
    "부채과다": "card",
    "창업초기": "newstore",
    "운영불안": "cost",
    "입지위기": "seasonal",
}

# 대표 위기유형 선택 우선순위 — 복합 위기일 때 더 시급한 신호를 화면 대표값으로.
#   현금경색(즉시 유동성) > 부채과다 > 매출위기 > 운영불안 > 입지위기 > 창업초기.
_ARCHE_PRIORITY = ["cashgap", "card", "sales", "cost", "seasonal", "newstore", "settle", "stable"]


def arche_of(crisis_types: list[str] | None, triage: str | None = None) -> str:
    """위기유형 리스트(0~2개) → 화면 대표 arche 1개.

    - triage A 또는 위기유형 비어 있음 → 'stable'(안정/예방).
    - 복수면 _ARCHE_PRIORITY로 더 시급한 신호를 대표값으로.
    - 매핑 미상 유형은 무시(없으면 stable).
    """
    if triage and str(triage).strip().upper().startswith("A"):
        return "stable"
    if not crisis_types:
        return "stable"
    mapped = [CRISIS_TO_ARCHE[c] for c in crisis_types if c in CRISIS_TO_ARCHE]
    if not mapped:
        return "stable"
    return min(mapped, key=lambda a: _ARCHE_PRIORITY.index(a) if a in _ARCHE_PRIORITY else 99)
