"""마스킹 / 정보차단벽 — 순수함수 모음 (STAGE 6 거버넌스).

두 가지 보호를 한 곳에서 정의(SSOT):
  1) PII 마스킹: 사업자번호·주소·이름을 화면/권한에 맞게 가린다.
  2) 정보차단벽(info barrier): **고객 트랙엔 점수·등급·부실확률 같은 모델 내부값을 절대
     싣지 않는다**(고객앱 명세 §0). 오케스트레이터 output_validator가 자연어를 막는다면,
     여기선 **구조화 payload(dict)**의 금지 키를 떼어내고, 누수 검증(assert)을 제공한다.

순수함수라 DB·요청과 무관 → 단위테스트로 고정한다. 점수로직·모델은 건드리지 않는다.
"""
from __future__ import annotations

import re

# 정보차단벽: 고객 트랙에 나가면 안 되는 모델 내부 키(중첩 dict도 재귀 제거).
CUSTOMER_BLOCKED_KEYS = frozenset({
    "score", "score_3m", "score_6m", "score_12m", "default_score",
    "triage", "grade", "risk_score_100", "forecast_100", "forecast",
    "expected_default_time", "horizon", "shap", "shap_top_n", "delta",
    "before", "after", "auc",
})
# 자연어에 섞여 나오면 안 되는 금지 어휘(고객이 봐선 안 될 모델 내부 표현 — 숫자 없이도 누수).
#   substring 판정 유지: 고객 트랙엔 '부실확률' 같은 단어 자체가 나와선 안 됨(test_stage6 고정).
_CUSTOMER_BANNED_TOKENS = ("triage", "부실확률", "연체확률", "부도확률", "신용점수", "등급")
_SCORE_PAT = re.compile(r"\d{1,3}\s*점")                        # 점수값(예: 83점)
_PROB_PAT = re.compile(r"\d{1,3}\s*%\s*(?:부실|연체|위험|부도)")  # % 뒤 위험개념(부도 추가)
_PCTL_PAT = re.compile(r"상위\s*\d{1,3}\s*%")                   # 백분위(등급 대체표현: 상위 15%)
_PD_PAT = re.compile(r"\bPD\b", re.IGNORECASE)                 # probability of default 약어


def mask_business_no(value: str | None) -> str | None:
    """사업자/사업장 번호 마스킹 — 앞 그룹만 남기고 뒤를 가린다. '402-12-34567' → '402-**-****'."""
    if not value:
        return value
    parts = str(value).split("-")
    if len(parts) >= 3:
        return f"{parts[0]}-**-****"
    digits = re.sub(r"\D", "", str(value))
    return (digits[:3] + "-**-****") if digits else value


def mask_address(value: str | None) -> str | None:
    """주소 마스킹 — 읍/면/동(법정동)까지 남기고 상세(번지)를 *** 처리.

    '전북 정읍시 수성동 123-4' → '전북 정읍시 수성동 ***'. 동 단위가 없으면 앞 2토큰만.
    """
    if not value:
        return value
    s = str(value).strip()
    m = re.search(r"^(.*?[동읍면리])(\s|$)", s)
    if m:
        return m.group(1) + " ***"
    tokens = s.split()
    return (" ".join(tokens[:2]) + " ***") if len(tokens) > 2 else s


def mask_name(value: str | None) -> str | None:
    """이름 가운데 글자 마스킹 — '박진철' → '박*철'(타 차주를 비권한 노출할 때)."""
    if not value:
        return value
    s = str(value).strip()
    if len(s) <= 1:
        return s
    if len(s) == 2:
        return s[0] + "*"
    return s[0] + "*" * (len(s) - 2) + s[-1]


def strip_internal_fields(payload: dict) -> dict:
    """정보차단벽: 모델 내부값(점수·등급·SHAP …)을 dict에서 재귀 제거(고객 트랙 전용).

    리스트/중첩 dict까지 훑어 금지 키를 떼어낸다. 키 자체를 없애 '값 0' 오해도 막는다.
    """
    def _clean(obj):
        if isinstance(obj, dict):
            return {k: _clean(v) for k, v in obj.items() if k not in CUSTOMER_BLOCKED_KEYS}
        if isinstance(obj, list):
            return [_clean(v) for v in obj]
        return obj

    return _clean(payload)


def has_score_leak(text: str) -> bool:
    """자연어에 점수·등급·부실/부도확률·백분위가 새는지 검사(True=누수). 고객 응답 후검증용.

    두 층: (1) 금지 어휘 substring — 숫자 없이도 누수(고객이 봐선 안 될 모델 내부 표현),
    (2) 값 패턴 — 점수(83점)·'% 위험개념'·상위 백분위(상위 15%)·PD 약어.
    orchestrator L1과 동일 철학의 강화판(부도확률·신용점수·상위%·PD를 추가로 잡는다).
    """
    if not text:
        return False
    low = text.lower()
    if any(tok.lower() in low for tok in _CUSTOMER_BANNED_TOKENS):
        return True
    return bool(
        _SCORE_PAT.search(text) or _PROB_PAT.search(text)
        or _PCTL_PAT.search(text) or _PD_PAT.search(text)
    )
