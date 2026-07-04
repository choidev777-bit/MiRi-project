"""
products_adapter — 김설빈 products.json(서술형 표기) → 모델/매칭 canonical 스키마로 정규화.

배경(borrower_adapter와 동일 철학):
- 김설빈 products.json은 서술형 fund_purpose(`운전자금`,`상환부담완화`,`재기`…)와 미상값 TODO 문자열,
  화면/출처 메타필드를 담는다. 모두 정당한 큐레이션 산출이다.
- 매칭 로직(funding/§6 join)은 canonical 7종(products.FundPurpose)만 안다.
- 한쪽을 재작성하지 않고 **로더 경계에서 1:1 정규화**로 흡수한다.
  (products.py 스키마는 canonical-strict 유지 — '운전자금' 직접 입력은 여전히 거부.
   정규화는 오직 이 어댑터를 통과한 입력에만 적용된다.)

사용처:
    from products_adapter import load_normalized
    products = load_normalized("../data/products.json")   # 김설빈 21개 → 검증된 Product 리스트

정규화 내용:
  1) fund_purpose: 설빈 어휘 → canonical(FUND_PURPOSE_ALIAS). 매핑 후 dedup.
  2) 숫자 필드의 TODO 문자열(`limit_max_10k`·`guarantee_ratio`·eligibility.`max_annual_sales_10k`)
     → None (지어내기 금지, 미상은 None).
  3) 그 외 필드(eligibility·triage_policy·화면 메타)는 products.py가 그대로 검증.

⚠️ FUND_PURPOSE_ALIAS의 부채/재기 클러스터(채무조정·상환부담완화·재기·폐업·이차보전)는 §6 의미로 canonical에
   매핑했으나(부채과다=대환 / 입지위기=사업전환 등) **설빈/팀 확인 권장**(TODO). 단 해당 상품들은
   이미 명확 canonical 값(대환·사업전환 등)을 함께 가져, 잘못 매핑돼도 join 누락 위험은 낮다.
"""
from __future__ import annotations

import json
from pathlib import Path

import products as P

# 설빈 서술형 fund_purpose → canonical(products.FundPurpose §6·§7). 1:N 후 dedup.
#   [명확] 동의어 / [설계] §6 의미 매핑(부채·재기 클러스터, 설빈 확인 권장)
FUND_PURPOSE_ALIAS: dict[str, str] = {
    # 운전 (경영안정·긴급·이자보전 운영지원)
    "운전자금": "운전",
    "위기대응": "운전",      # 특별경영안정=긴급 운전
    "이차보전": "운전",      # 이자 보전형 운영지원
    # 시설
    "성장": "시설",          # 성장기반자금=시설 투자
    # 대환/저금리/채무 상환부담 (§6 부채과다=대환)
    "저금리": "대환",
    "채무조정": "대환",      # [설계] 설빈 확인 권장
    "상환부담완화": "대환",  # [설계] 설빈 확인 권장
    # 고용/인건비 (§6 운영불안=고용)
    "인건비": "고용",
    # 사업전환/재기/폐업 (§6 입지위기=사업전환·전환/재기)
    "재기": "사업전환",      # [설계] 설빈 확인 권장
    "폐업": "사업전환",      # [설계] 설빈 확인 권장
    # 비금융 (컨설팅·마케팅·판로)
    "마케팅": "비금융",
    "매출회복": "비금융",
    # 이미 canonical인 값은 항등(명시)
    "운전": "운전", "시설": "시설", "창업": "창업",
    "대환": "대환", "고용": "고용", "사업전환": "사업전환", "비금융": "비금융",
}

# 미상값 sentinel — 숫자/bool 필드에 든 'TODO …' 문자열
def _is_todo(v) -> bool:
    return isinstance(v, str) and v.strip().upper().startswith("TODO")


_ELI_FIELDS = set(P.Eligibility.model_fields)            # 합의된 자격필드(§5)
_CREDIT_TARGETS = {"일반", "저신용전용", "무관"}          # CreditTarget 통제어휘


def normalize_fund_purpose(values: list[str]) -> list[str]:
    """설빈 fund_purpose 리스트 → canonical 리스트(순서 보존 dedup). 미지 값은 그대로 통과
    (→ products.py 검증에서 비canonical로 거부되어 오타가 드러남)."""
    out: list[str] = []
    for v in values:
        c = FUND_PURPOSE_ALIAS.get(v, v)
        if c not in out:
            out.append(c)
    return out


def normalize_product_raw(d: dict, report: list | None = None) -> dict:
    """상품 dict 1건 → canonical 스키마 입력으로 정규화(원본 불변).

    흡수 규칙(원본 json은 보존, Product 객체만 정규화):
      - fund_purpose: 설빈 어휘 → canonical
      - 숫자/bool 필드의 TODO sentinel → 키 제거(스키마 기본값 적용 = 미상)
      - interest_rate_pct None → 키 제거("" 기본값)
      - credit_target 통제어휘 밖 값 → '무관'(미상=무제한) + report 기록
      - eligibility의 §5 밖 필드(설빈 연구 필드) → 드롭 + report 기록
    report: (product_id, 이슈) 튜플을 누적할 리스트(설빈 피드백용). None이면 미수집.
    """
    pid = d.get("product_id")

    def _log(msg: str):
        if report is not None:
            report.append((pid, msg))

    out = dict(d)
    if isinstance(out.get("fund_purpose"), list):
        out["fund_purpose"] = normalize_fund_purpose(out["fund_purpose"])

    # 최상위 숫자 TODO / interest None·TODO → 키 제거(기본값 적용)
    #   interest_rate_pct·apply_period는 문자열 필드라 'TODO …'가 스키마를 통과한다 — 여기서
    #   함께 흡수하지 않으면 다운스트림(챗봇 조건 안내)에 'TODO: 확인 필요'가 그대로 노출된다.
    for k in ("limit_max_10k", "guarantee_ratio", "interest_rate_pct", "apply_period"):
        if _is_todo(out.get(k)):
            out.pop(k, None)
            _log(f"{k} TODO→미상(기본값)")
    if out.get("interest_rate_pct") is None:
        out.pop("interest_rate_pct", None)

    eli = out.get("eligibility")
    if isinstance(eli, dict):
        clean: dict = {}
        for k, v in eli.items():
            if k not in _ELI_FIELDS:
                _log(f"eligibility.{k} 드롭(§5 밖 필드)")
                continue
            if _is_todo(v):
                _log(f"eligibility.{k} TODO→미상(기본값)")
                continue
            if k == "credit_target" and v not in _CREDIT_TARGETS:
                _log(f"credit_target={v!r}→'무관'(통제어휘 위반)")
                v = "무관"
            clean[k] = v
        out["eligibility"] = clean
    return out


def normalize_products_raw(raw: list[dict], report: list | None = None) -> list[dict]:
    return [normalize_product_raw(d, report) for d in raw]


def load_normalized(path: str | Path, report: list | None = None) -> list[P.Product]:
    """김설빈 products.json을 정규화 후 검증된 Product 리스트로 반환.
    report 리스트를 넘기면 흡수한 이슈(설빈 피드백용)를 (product_id, 메시지)로 채운다."""
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(raw, list):
        raise ValueError(f"최상위는 상품 배열이어야 함 (현재 {type(raw).__name__})")
    return P.validate_products(normalize_products_raw(raw, report))
