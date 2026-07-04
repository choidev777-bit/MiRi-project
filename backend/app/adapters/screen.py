"""직원 화면 어댑터 — RiskAssessment(+Recommendation+narration) → BorrowerSummary/Detail.

judge(판단)와 recommendation(행동)을 **하나로 합쳐** 프론트 `BorrowerDetail` 계약을 만든다
(docs/ARCHITECTURE.md ★최대 작업). 점수·차단은 이재용 결정엔진이 산출한 값을 옮길 뿐 재판정하지 않는다.
"""
from __future__ import annotations

from app.adapters import crisis_arche, product_catalog
from app.adapters import feature_groups as fg
from app.adapters.schemas_screen import (
    BorrowerDetail,
    BorrowerSummary,
    CareActionOut,
    ChecklistItem,
    Evidence,
    FinanceRec,
    Forecast,
    PrimaryAction,
    ShapFactor,
)
from app.agent.feature_labels import feature_label


# ── SHAP 위험요인 → 화면 막대 ──────────────────────────────────────────
def shap_factors(shap_top_n, *, limit: int = 5) -> list[ShapFactor]:
    """ShapItem(top-N) → ShapFactor[]. impact=|shap| 최대값 기준 0~100 정규화, dir=up/down."""
    items = list(shap_top_n)[:limit]
    if not items:
        return []
    max_abs = max(abs(it.shap_value) for it in items) or 1.0
    out: list[ShapFactor] = []
    for it in items:
        out.append(ShapFactor(
            name=feature_label(it.feature),
            impact=round(min(100.0, abs(it.shap_value) / max_abs * 100)),
            dir="up" if it.direction == "위험" else "down",
        ))
    return out


def _risk_labels(shap_top_n, limit: int = 3) -> list[str]:
    return [feature_label(it.feature) for it in shap_top_n if it.direction == "위험"][:limit]


_STABLE_REASON = "거래·정산 흐름이 안정적으로 유지 · 특이 위험 신호 없음"


def reasons(shap_top_n, crisis_types: list[str], *, stable: bool = False) -> list[str]:
    """핵심 사유 1~2줄(카드/상세 공용). 위험 SHAP 라벨 기반 — 지어내지 않음.

    stable=True(arche stable·triage A)면 약한 +기여를 위험으로 과장하지 않고 안정 메시지 고정.
    """
    if stable:
        return [_STABLE_REASON]
    labels = _risk_labels(shap_top_n, 3)
    if not labels:
        return [_STABLE_REASON]
    out = [" · ".join(labels[:2]) + " 부담 가중"]
    if len(labels) >= 3:
        out.append(f"{labels[2]} 신호 동반")
    return out


# 목록 배치(차주별 SHAP 미보유) 카드용 — arche → 핵심 사유 1줄(mock reasons 첫 줄 정합).
REASON_LEAD_BY_ARCHE: dict[str, str] = {
    "cashgap": "결제·상환이 특정 주에 겹쳐 단기 자금 공백 임박",
    "sales": "카드매출 추세 하락 · 저녁·주말 매출 비중 감소",
    "cost": "고정비(임대·인건비) 비중 상승으로 이익여력 축소",
    "settle": "정산 입금 지연 반복으로 현금흐름 변동 확대",
    "seasonal": "계절·비수기 진입으로 매출 둔화",
    "card": "카드 한도 사용률이 한도에 근접 · 단기 차입 의존 상승",
    "newstore": "개업 초기 매출 변동성 큼 · 상권 경쟁 밀집",
    "stable": "거래·정산 흐름이 안정적으로 유지 · 특이 위험 신호 없음",
}


def reason_lead_for(arche: str) -> str:
    return REASON_LEAD_BY_ARCHE.get(arche, REASON_LEAD_BY_ARCHE["stable"])


def evidence_blocks(feature_row) -> Evidence:
    """차주 피처 행 → evidence{sales,market,finance}([지표,값,출처])."""
    rows = fg.evidence_rows(feature_row)
    return Evidence(sales=rows["sales"], market=rows["market"], finance=rows["finance"])


# ── 추천(행동) → 화면 finance/care ─────────────────────────────────────
def finance_recs(recommendation, *, limit: int = 3) -> list[FinanceRec]:
    """Recommendation.finance(FinanceCard) → FinanceRec[]. key=카탈로그8종(중복 제거), type=4종."""
    out: list[FinanceRec] = []
    seen: set[str] = set()
    for card in recommendation.finance:
        key = product_catalog.catalog_key(card.product_id, card.product_type)
        if key in seen:                       # 같은 카탈로그 key 중복 → 상위만(Top2~3)
            continue
        seen.add(key)
        out.append(FinanceRec(
            key=key,
            type=product_catalog.finance_type_of(key, card.product_type),
            title=card.title,
            tag=card.tag,
            reason=card.reason,
            lead=card.lead,
        ))
        if len(out) >= limit:
            break
    if out:                                   # lead 1개 보장
        if not any(f.lead for f in out):
            out[0].lead = True
    return out


def care_actions_out(recommendation) -> list[CareActionOut]:
    return [
        CareActionOut(key=c.key, title=c.title, desc=c.desc, basis=c.basis, on=c.on)
        for c in recommendation.care_actions
    ]


# ── 결정적 파생(mock careData 재현, 모델값 기반) ───────────────────────
def primary_action(grade: str, arche: str, score: int) -> PrimaryAction:
    g = (grade or "").upper()
    if g == "A":
        return PrimaryAction(key="monitor", label="정기 점검")
    if g == "D" and score >= 82:
        return PrimaryAction(key="restart", label="재기지원 검토")
    if arche in ("cost", "card"):
        return PrimaryAction(key="extend", label="만기연장 검토")
    if arche in ("cashgap", "sales", "newstore"):
        return PrimaryAction(key="loan", label="맞춤 금융지원")
    if arche == "seasonal":
        return PrimaryAction(key="gov", label="정부지원 안내")
    return PrimaryAction(key="prep", label="상담 준비")


def checklist(crisis_types: list[str]) -> list[ChecklistItem]:
    """HITL 승인 전 확인 4문항(mock verifyChecklist 정합)."""
    scope = "운영·매출·상권" if any(c in ("운영불안", "입지위기", "창업초기") for c in crisis_types) else "운영·매출"
    return [
        ChecklistItem(key="consent", text=f"고객 동의 범위({scope} 분석) 내에서 활용했습니다."),
        ChecklistItem(key="manual", text="추천은 보조 자료이며, 연락·제안은 담당자가 직접 진행합니다."),
        ChecklistItem(key="eligible", text="추천 대출·정부지원의 자격 요건을 상담에서 확인하겠습니다."),
        ChecklistItem(key="nostigma", text="위험 점수는 자동 판정이 아닌 케어 우선순위 지표임을 인지했습니다."),
    ]


# 위기유형(한글) → 고객 안내 초안 본문(mock draftMessage 톤).
_DRAFT_BODY: dict[str, str] = {
    "현금경색": "결제가 한 주에 몰리는 것 같아 자금 흐름을 함께 살펴보면 좋겠습니다. 상환일 조정이나 단기 운영자금으로 부담을 덜 수 있는 방법을 준비해 두었어요.",
    "매출위기": "최근 매출 흐름을 함께 보고, 부담을 덜 수 있는 운영자금과 이자비용 지원을 안내드리려 합니다. 매출 회복에 도움이 될 부분도 같이 정리했어요.",
    "부채과다": "상환·한도 구조를 함께 정리하면 부담을 낮출 수 있어 안내드리려 합니다. 대환·만기연장 여지도 같이 봐두었어요.",
    "창업초기": "개업 초기라 매출 변동이 있을 수 있어, 초기 운영자금과 정책자금을 안내드리려 합니다. 운영 흐름이 자리 잡도록 함께 살펴볼게요.",
    "운영불안": "고정비 부담이 커진 것 같아 비용 구조를 함께 점검해보면 좋겠습니다. 만기연장이나 정책자금으로 월 부담을 낮출 방법을 준비했어요.",
    "입지위기": "상권 흐름이 바뀌는 시점이라 함께 점검해보면 좋겠습니다. 사업 안정과 부담완화에 도움이 될 지원을 준비해 두었어요.",
}
_DRAFT_DEFAULT = "도움이 될 만한 지원이 있어 정기 점검 차 안내드리려 합니다. 편하신 시간에 짧게 통화하면 좋겠어요."


def draft_message(crisis_types: list[str], owner: str, rm: str) -> str:
    body = next((_DRAFT_BODY[c] for c in crisis_types if c in _DRAFT_BODY), _DRAFT_DEFAULT)
    who = owner or "사장님"
    return f"{who} 사장님, 안녕하세요. 전북은행 {rm or '담당자'}입니다. {body} 편하신 시간에 연락 주시면 자세히 안내드리겠습니다."


def _ai_summary(narration, recommendation, crisis_types: list[str]) -> str:
    """LLM 케어 톤 요약(있으면) → 추천 요약 → 결정적 폴백 순."""
    if narration is not None and getattr(narration, "summary", "").strip():
        return narration.summary.strip()
    if recommendation is not None and recommendation.summary.strip():
        return recommendation.summary.strip()
    focus = "·".join(crisis_types) if crisis_types else "경영안정"
    return f"{focus} 관점에서 선제 케어가 권장됩니다. 점수보다 맥락을 함께 보는 것이 중요합니다."


# ── 진입점 ─────────────────────────────────────────────────────────────
def to_borrower_summary(assessment, profile: dict, *, delta: int = 0,
                        reason_lead: str | None = None) -> BorrowerSummary:
    """RiskAssessment + 프로필 → BorrowerSummary(목록 카드)."""
    score = round(assessment.score_12m * 100)
    grade = assessment.triage
    arche = crisis_arche.arche_of(assessment.crisis_type, grade)
    lead = reason_lead or reasons(
        assessment.shap_top_n, assessment.crisis_type, stable=(arche == "stable")
    )[0]
    return BorrowerSummary(
        id=assessment.borrower_id,
        name=profile.get("name", assessment.borrower_id),
        owner=profile.get("owner", ""),
        store=profile.get("store", ""),
        biz=profile.get("biz", "외식업"),
        region=profile.get("region", ""),
        rm=profile.get("rm", ""),
        score=score,
        delta=int(delta),
        grade=grade,
        arche=arche,
        status=profile.get("status", "new"),
        reasonLead=lead,
        action=primary_action(grade, arche, score),
    )


def to_borrower_detail(assessment, recommendation, narration, profile: dict,
                       feature_row, *, trend: list[int], delta: int = 0) -> BorrowerDetail:
    """판단+행동 통합 → BorrowerDetail. (judge+recommendation 합침 ★)"""
    summary = to_borrower_summary(assessment, profile, delta=delta)
    crisis = list(assessment.crisis_type)
    is_stable = summary.arche == "stable"
    blocked = [
        {"product_id": b.product_id, "title": b.title, "product_type": b.product_type,
         "reason": b.reason}
        for b in (recommendation.blocked if recommendation else [])
    ]
    return BorrowerDetail(
        **summary.model_dump(),
        forecast=Forecast(
            m3=round(assessment.score_3m * 100),
            m6=round(assessment.score_6m * 100),
            m12=round(assessment.score_12m * 100),
        ),
        trend=trend,
        horizon=assessment.expected_default_time,
        shap=shap_factors(assessment.shap_top_n),
        reasons=reasons(assessment.shap_top_n, crisis, stable=is_stable),
        evidence=evidence_blocks(feature_row),
        ai=_ai_summary(narration, recommendation, crisis),
        finance=finance_recs(recommendation) if recommendation else [],
        careActions=care_actions_out(recommendation) if recommendation else [],
        draft=draft_message(crisis, profile.get("owner", ""), profile.get("rm", "")),
        checklist=checklist(crisis),
        blocked=blocked,
    )
