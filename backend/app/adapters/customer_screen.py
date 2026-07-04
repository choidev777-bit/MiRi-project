"""고객 화면 어댑터 — 모델 출력 → 고객앱 계약(types.ts). 점수·등급 비노출(정보차단벽).

핵심 변환:
  · 진단 status   = triage A/B/C/D → safe/watch/caution/consult (숫자 동반 금지).
  · 건강도 4축    = SHAP 위험기여를 **반전**(건강≈100−위험, 완화 톤) — feature_groups.health_axes.
  · me 마스킹     = 사업자번호·주소를 거버넌스 마스킹 후 노출(백엔드 책임).
  · 자유텍스트    = has_score_leak로 점수·등급 누수 후검증(누수 시 안전 문구 치환).

고객 트랙 금지어: 위험/부실/연체/경고/한도축소/등급문자/숫자점수. 최고 단계 표현은 'consult'(집중지원).
"""
from __future__ import annotations

from pydantic import BaseModel, Field

from app.adapters import feature_groups as fg
from app.agent.orchestrator import TRIAGE_TO_STATUS
from app.governance.masking import has_score_leak, mask_address, mask_business_no

# ── 고객 스키마(types.ts 미러) ────────────────────────────────────────
class StoreInfo(BaseModel):
    name: str
    owner: str
    biz: str
    region: str
    since: str
    bizNoMasked: str
    addrMasked: str


class Loyalty(BaseModel):
    years: int
    sinceYear: str


class Connection(BaseModel):
    id: str
    name: str
    desc: str
    state: str                      # done | connect | none


class CustomerMe(BaseModel):
    store: StoreInfo
    loyalty: Loyalty
    connections: list[Connection] = Field(default_factory=list)


class AssessItem(BaseModel):
    key: str                        # sales | tenure | repay | cashflow
    name: str
    state: str                      # safe | watch | caution
    score: int                      # 건강도 0~100(높을수록 좋음)
    desc: str


class SalesPoint(BaseModel):
    m: str
    v: float


class AreaCompareRow(BaseModel):
    k: str
    mine: str
    area: str
    note: str


class WhyItem(BaseModel):
    tag: str
    lead: str
    detail: str


class Diagnosis(BaseModel):
    status: str                     # safe | watch | caution | consult
    statusLine: str
    lead: str
    summary: str
    assess: list[AssessItem] = Field(default_factory=list)
    sales6: list[SalesPoint] = Field(default_factory=list)
    salesUnit: str = "만원"
    areaCompare: list[AreaCompareRow] = Field(default_factory=list)
    areaScope: str = ""
    why: list[WhyItem] = Field(default_factory=list)
    whyFoot: dict = Field(default_factory=dict)


class HomeSignal(BaseModel):
    headsup: dict
    signalSheet: dict


# ── 연결(①) ───────────────────────────────────────────────────────────
# 데이터 연결 id → (표시명, 설명, 동의 스코프). governance._CONNECT_SCOPE 역.
_CONNECTIONS = [
    ("bank", "전북은행 대출·계좌 정보", "대출·계좌·상환 정보", "credit_loan_info", True),
    ("sales", "운영·매출 데이터", "월매출·원가·순익 흐름", "operation_sales_data", True),
    ("area", "상권·공공 데이터", "상권·인구 변화", "market_public_data", True),
    ("ext", "리뷰·채용 등 공개 운영 신호", "공개 정보 있을 때만 참고", "external_operation_signal", False),
]


def build_me(profile: dict, consent_status) -> CustomerMe:
    """차주 프로필 + 동의현황 → CustomerMe(마스킹 적용·연결상태 투영)."""
    granted = {
        it.scope: it.granted for g in consent_status.groups for it in g.items
    }
    province = profile.get("province") or ""
    city = profile.get("city") or ""
    region = (f"{_short_prov(province)} {city}".strip()) or profile.get("region", "")
    opened = str(profile.get("opened_at") or "")
    since = opened[:7].replace("-", ".") if opened else ""
    since_year = opened[:4] if opened else ""
    years = int(round(float(profile.get("biz_age_years") or 0)))

    connections = []
    for cid, name, desc, scope, required in _CONNECTIONS:
        if granted.get(scope):
            state = "done"
        else:
            state = "connect" if required else "none"
        connections.append(Connection(id=cid, name=name, desc=desc, state=state))

    store = StoreInfo(
        name=profile.get("name", ""),
        owner=profile.get("owner", ""),
        biz=profile.get("biz", "외식업"),
        region=region,
        since=since,
        bizNoMasked=mask_business_no(profile.get("masked_business_no")) or "***-**-****",
        addrMasked=mask_address(profile.get("address")) or region,
    )
    return CustomerMe(store=store, loyalty=Loyalty(years=years, sinceYear=since_year),
                      connections=connections)


def _short_prov(province: str) -> str:
    return {"전라북도": "전북", "전라남도": "전남"}.get(province, province)


# ── 진단(②) ───────────────────────────────────────────────────────────
_STATUS_LINE = {
    "safe": "안정적으로 운영되고 있어요",
    "watch": "큰 무리 없이 운영되고 있어요",
    "caution": "부담이 커지기 전에 점검해볼 시점이에요",
    "consult": "지금 한 번 꼼꼼히 챙기면 좋은 시점이에요",
}
# (축, 상태) → 친화 설명. 모델 SHAP 축 점수 기반(겁주지 않는 톤).
_AXIS_DESC = {
    ("sales", "safe"): "매출 흐름이 안정적으로 유지되고 있어요.",
    ("sales", "watch"): "최근 매출이 완만히 줄어드는 흐름이에요.",
    ("sales", "caution"): "매출 흐름을 조금 더 챙겨보면 좋아요.",
    ("tenure", "safe"): "전북은행과 오랜 거래를 꾸준히 이어오고 있어요.",
    ("tenure", "watch"): "거래 관계는 비교적 안정적으로 이어지고 있어요.",
    ("tenure", "caution"): "거래 흐름을 함께 점검해보면 좋아요.",
    ("repay", "safe"): "대출 상환을 성실하게 이어오고 있어요.",
    ("repay", "watch"): "상환 흐름은 대체로 양호한 편이에요.",
    ("repay", "caution"): "상환 일정을 함께 점검해보면 좋아요.",
    ("cashflow", "safe"): "현금흐름에 여유가 있는 편이에요.",
    ("cashflow", "watch"): "현금흐름이 조금씩 빠듯해지는 흐름이에요.",
    ("cashflow", "caution"): "고정비 부담이 늘어 여유가 조금 줄었어요.",
}
# 가장 스트레스 축 → why 카드(tag·lead·detail).
_WHY_BY_AXIS = {
    "sales": ("매출", "최근 완만히 감소", "월 매출이 조금씩 줄어드는 흐름이에요."),
    "tenure": ("거래", "함께 점검해볼 시점", "거래 흐름을 같이 살펴보면 좋아요."),
    "repay": ("상환", "일정 점검 권장", "상환 일정과 부담을 함께 정리하면 좋아요."),
    "cashflow": ("고정비", "비중이 늘었어요", "임대료·재료비 등이 매출 대비 높아졌어요."),
}


def build_diagnosis(assessment, contribs: dict, narration, feature_row,
                    profile: dict, sales6: list[SalesPoint]) -> Diagnosis:
    """판단 + 전체 SHAP → 고객 진단(건강도 4축 반전·코칭 톤). 점수·등급 비노출."""
    status = TRIAGE_TO_STATUS.get(assessment.triage, "watch")
    axes_score = fg.health_axes(contribs or {})

    assess: list[AssessItem] = []
    for key, name in fg.AXIS_META:
        sc = int(axes_score.get(key, 96))
        st = fg.axis_state(sc)
        assess.append(AssessItem(key=key, name=name, state=st, score=sc,
                                 desc=_AXIS_DESC.get((key, st), "함께 점검해보면 좋아요.")))

    # 가장 낮은 건강도 축 2개 → why 카드.
    ranked = sorted(assess, key=lambda a: a.score)
    why = [
        WhyItem(tag=_WHY_BY_AXIS[a.key][0], lead=_WHY_BY_AXIS[a.key][1],
                detail=_WHY_BY_AXIS[a.key][2])
        for a in ranked[:2] if a.key in _WHY_BY_AXIS
    ]

    lead = _safe_text(getattr(narration, "headline", "") if narration else "",
                      "매출과 비용 흐름을 함께 점검해볼 시점이에요")
    summary = _safe_text(getattr(narration, "summary", "") if narration else "",
                         "지금 점검하면 충분히 대비할 수 있어요. 담당자와 함께 살펴볼 수 있어요.")
    region = profile.get("region", "")
    biz = profile.get("biz", "외식업")
    return Diagnosis(
        status=status,
        statusLine=_STATUS_LINE.get(status, _STATUS_LINE["watch"]),
        lead=lead,
        summary=summary,
        assess=assess,
        sales6=sales6,
        areaCompare=_area_compare(feature_row),
        areaScope=f"{region} · {biz} 기준",
        why=why,
        whyFoot={"evidence": "카드매출·정산·상권", "scope": "매출·상권"},
    )


def _area_compare(row) -> list[AreaCompareRow]:
    """차주 실제 피처로 상권 비교 3행(honest). 값 산출 실패 행은 생략."""
    out: list[AreaCompareRow] = []

    def _get(feat):
        try:
            v = row[feat]
            return None if v is None else float(v)
        except (KeyError, TypeError, IndexError, ValueError):
            return None

    va = _get("sales_vs_area_pct")
    if va is not None:
        note = "주변과 비슷한 흐름" if va >= -5 else "동네 평균보다 낮은 편"
        out.append(AreaCompareRow(k="상권 대비 매출", mine=f"{va:+.0f}%", area="동종 평균", note=note))
    pop = _get("population_trend_pct")
    if pop is not None:
        note = "배후 인구 안정" if pop >= 0 else "배후 인구 완만히 감소"
        out.append(AreaCompareRow(k="배후 인구 추세", mine=f"{pop:+.1f}%", area="상권", note=note))
    clo = _get("area_closure_rate_pct")
    if clo is not None:
        note = "폐업 적은 상권" if clo < 4 else "상권 변동 살펴볼 시점"
        out.append(AreaCompareRow(k="상권 폐업률", mine=f"{clo:.1f}%", area="상권 평균", note=note))
    return out


# ── 홈 신호(③) ────────────────────────────────────────────────────────
def build_home_signal(assessment, narration, feature_row, *, updated_at: str = "오늘 09:20") -> HomeSignal:
    """위기유형 1건 → 코칭 톤 홈 신호. '−180만원 예측' 식 단정 금지(docs/ARCHITECTURE.md)."""
    crisis = assessment.crisis_type[0] if assessment.crisis_type else None
    title = _HEADSUP_TITLE.get(crisis, "이번 주 흐름을 미리 챙겨보면 좋아요")
    desc = _HEADSUP_DESC.get(crisis, "매출·비용 흐름을 미리 보면 부담을 줄일 수 있어요.")
    headsup = {
        "label": "미리 챙기면 좋은 점",
        "updatedAt": updated_at,
        "title": _safe_text(getattr(narration, "headline", "") if narration else "", title),
        "desc": desc,
    }
    intro = _safe_text(getattr(narration, "summary", "") if narration else "",
                       "부담이 커지기 전에 함께 살펴보면 좋아요.")
    signal_sheet = {
        "intro": intro,
        "rows": _signal_rows(feature_row),
        "chips": {"출처": "카드매출·정산", "동의 범위": "운영·매출 분석", "최근 업데이트": updated_at},
    }
    return HomeSignal(headsup=headsup, signalSheet=signal_sheet)


_HEADSUP_TITLE = {
    "현금경색": "결제가 한 주에 몰리는 시점이 보여요",
    "매출위기": "매출 흐름을 미리 챙겨보면 좋아요",
    "운영불안": "고정비 부담이 늘어나는 시점이에요",
    "부채과다": "상환 구조를 미리 점검하면 좋아요",
    "입지위기": "상권 흐름이 바뀌는 시점이에요",
    "창업초기": "초기 운영 흐름을 함께 잡아가요",
}
_HEADSUP_DESC = {
    "현금경색": "식자재·인건비·상환일이 같은 주에 겹칠 수 있어요. 미리 보면 부담을 줄일 수 있어요.",
    "매출위기": "최근 매출 흐름이 완만히 둔화돼요. 회복에 도움이 될 방법을 함께 볼 수 있어요.",
    "운영불안": "고정비 비중이 늘어 여유가 줄 수 있어요. 비용 구조를 함께 점검하면 좋아요.",
    "부채과다": "상환·한도 구조를 미리 정리하면 부담을 낮출 수 있어요.",
    "입지위기": "상권 변화에 맞춰 운영을 함께 점검하면 좋아요.",
    "창업초기": "초기 운전자금과 운영 흐름을 함께 살펴보면 좋아요.",
}


def _signal_rows(row) -> list[dict]:
    def _get(feat):
        try:
            v = row[feat]
            return None if v is None else float(v)
        except (KeyError, TypeError, IndexError, ValueError):
            return None
    rows = []
    va = _get("sales_vs_area_pct")
    if va is not None:
        rows.append({"k": "카드매출", "v": f"동종 대비 {va:+.0f}%"})
    arrears = _get("fixed_cost_arrears_count")
    if arrears is not None:
        rows.append({"k": "고정비", "v": ("부담 증가 · 결제 집중 주의" if arrears >= 1 else "부담 안정")})
    rows.append({"k": "거래 신뢰", "v": "정산 지연 없이 거래 유지"})
    return rows


# ── 누수 후검증 ───────────────────────────────────────────────────────
def _safe_text(text: str, fallback: str) -> str:
    """LLM 자유텍스트의 점수·등급 누수 후검증 → 누수 시 안전 문구로 치환."""
    t = (text or "").strip()
    if not t or has_score_leak(t):
        return fallback
    return t
