"""matcher — 이재용 결정적 매칭엔진 wrap + fail-closed 차단 surface.

원칙(roadmap §0·시스템아키텍처 §8): 점수·자격·차단 결정을 **재구현하지 않는다**. matching.py의
eligibility_filter / triage_gate / rank를 그대로 호출하고, 그 결과를 ①노출 후보 ②차단 후보로
가른다. '차단됨'은 직원 화면 투명성(roadmap STAGE 2) — 차단 사유는 엔진의 룰을 그대로 설명할 뿐
새로 판정하지 않는다.
"""
from __future__ import annotations

from dataclasses import dataclass

from app import miri_credit_bridge as mc


def borrower_row(score_service, borrower_id: str):
    """매칭엔진 입력용 차주 프로필 행(앵커월 최신). 없으면 None.

    ScoreService._lookup(시계열 최신 1행)을 단일 관문으로 재사용 — 매칭엔진은 dict/Series 모두
    수용(matching._bf). 별도 프로필 로더를 두지 않아 점수와 같은 행(드리프트 방지)을 본다.
    """
    df = score_service._lookup(borrower_id)
    if df is None or df.empty:
        return None
    return df.iloc[0]


@dataclass
class MatchResult:
    visible: list                        # 노출 후보(정렬됨) — list[Product]
    blocked: list[tuple]                 # 차단 후보 [(Product, 사유)]


def _block_reason(triage: str, p) -> str | None:
    """차주 triage에서 이 상품이 **차단**되는 결정적 사유(없으면 None=노출 가능).

    matching.triage_gate(audience='employee')와 동일 술어. 안전규칙을 **먼저** 본다:
      1) D + new_debt           → D등급 신규대출 자동권유 차단(fail-closed, 안전규칙) ★헤드라인
      2) triage ∈ blocked_triage → 등급 비권유 정책
    순서 이유: 신규대출 차단은 설빈이 blocked_triage를 빠뜨려도 작동해야 하는 방어선이므로,
    new_debt면 그 사유를 우선 노출해 '왜 막혔나'를 투명히 보인다(roadmap STAGE 2 데모 포인트).
    (customer_visible 필터는 직원엔 미적용 — 직원은 차단분까지 투명하게 본다.)
    """
    t = str(triage).strip().upper()
    if t == "D" and p.debt_category == "new_debt":
        return "D등급 신규대출 자동권유 차단(fail-closed 안전규칙)"
    if t in p.triage_policy.blocked_triage:
        return f"{t}등급 비권유 정책 상품"
    return None


def match_for_borrower(row, triage: str, crisis_types: list[str], products: list,
                       *, audience: str = "employee") -> MatchResult:
    """차주 1명 → (노출 후보 정렬, 차단 후보+사유).

    노출 = matching.match_for_borrower(엔진의 eligibility→gate→§6 rank 그대로).
    차단 = eligibility 통과했으나 게이트에서 빠진 것(직원 투명성). 자격 미달(eligibility 탈락)은
           '차단'이 아니라 '대상 아님'이므로 surface하지 않는다.
    """
    eligible = mc.matching.eligibility_filter(row, products)
    visible = mc.matching.match_for_borrower(
        row, triage, crisis_types, products, audience=audience
    )
    visible_ids = {p.product_id for p in visible}

    blocked: list[tuple] = []
    for p in eligible:
        if p.product_id in visible_ids:
            continue
        reason = _block_reason(triage, p)
        if reason is not None:          # 게이트 차단(설명 가능) — customer_visible 탈락은 제외
            blocked.append((p, reason))
    return MatchResult(visible=visible, blocked=blocked)
