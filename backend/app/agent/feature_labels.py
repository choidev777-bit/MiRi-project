"""SHAP 영문 피처명 → 한글 라벨. grounding 시 LLM이 근거를 사람 어휘로 읽게 한다.

SSOT = 이재용 `model.REASON_TEMPLATES`(reason code 템플릿). 라벨을 백엔드에서 따로
관리하면 모델이 피처를 바꿀 때 어긋나므로, 템플릿에서 값 플레이스홀더(`{v:...}`)와
뒤따르는 단위만 떼어내 라벨로 재사용한다(한 곳만 고치면 동기화 유지).

  "주계좌 평잔 {v:.0f}만원(현금여력)" → "주계좌 평잔(현금여력)"
  "대출 {v:.0f}건(다중채무)"        → "대출(다중채무)"

※ docs/ARCHITECTURE.md의 adapters/feature_labels.py 역할을 STAGE 1 grounding용으로 선반영.
   STAGE 4 화면 어댑터도 이 함수를 공유한다(중복 라벨표 금지).
"""
from __future__ import annotations

import re

from app import miri_credit_bridge as mc

# `{v:.0f}만원` 처럼 플레이스홀더 + 직후 단위 토큰을 통째로 제거.
_PLACEHOLDER_UNIT = re.compile(r"\s*\{[^}]*\}(?:만원|원|건|점|%|개)?")


def feature_label(feature: str) -> str:
    """피처명 → 한글 라벨. 템플릿이 없으면 원문 피처명을 그대로 반환(지어내지 않음)."""
    template = mc.model.REASON_TEMPLATES.get(feature)
    if not template:
        return feature
    label = _PLACEHOLDER_UNIT.sub("", template)
    label = re.sub(r"\s{2,}", " ", label).replace(" (", "(").strip()
    return label or feature
