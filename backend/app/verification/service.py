"""검증뷰 빌더 — 배치 산출물(scores·intervention_tracking·manifest) → 화면 어휘 변환.

데이터 경계(중요):
  · 전후 점수/Δ는 intervention_cases 테이블(seed가 build_scores 실점수 병합본 적재)의
    저장값을 SSOT로 쓴다. (cases.csv의 intervention_at는 앵커 정합 이슈로 stale →
    개입일·분기추적은 intervention_tracking.csv를 별도 사용 — §아래 _load_tracking.)
  · 등급은 모델 triage_label(after 점수)로 패스스루(화면 임계 재정의 금지).
  · 개선/미개선 판정은 upstream outcome_status를 그룹핑만 한다(임계 신설 금지, SYS-21 소유).

인과분리(ITS): 미개입 대조군 패널이 없으므로(포트폴리오 단일 스냅샷) 개입 '시점'의
추세단절을 식별전략으로 쓴다 — scores.csv의 개입 전 상승추세 vs 개입 후 하락추세 비교.
"""
from __future__ import annotations

import csv
import json
import logging
import sqlite3

from app import config
from app import miri_credit_bridge as mc
from app.verification.schemas import (
    CaseTracking,
    CausalAnalysis,
    CausalCase,
    ModelStats,
    TrackingPoint,
    VerificationKpi,
    VerificationMeta,
    VerificationResponse,
    VerificationRow,
)

# recall·precision은 manifest에 없음(auc/ap만) → 데모 상수(합성데이터 시연치, over-claim 금지).
_DEMO_RECALL = 0.81
_DEMO_PRECISION = 0.74

logger = logging.getLogger("miri.verification")

# upstream outcome_status → 화면 result 3버킷. (임계 신설 아님 — 기존 판정 라벨 그룹핑)
OUTCOME_TO_RESULT: dict[str, str] = {
    "partial_recovery": "better",
    "improving": "better",
    "recovered": "better",
    "better": "better",
    "monitoring": "progress",
    "stable": "progress",
    "growth_candidate": "progress",
    "progress": "progress",
    "worse": "worse",
    "deteriorating": "worse",
    "escalated": "worse",
}
_PRE_WINDOW_MONTHS = 3  # ITS 개입 전 추세 산정 윈도우


def _ym(month: str) -> int:
    """'YYYY-MM' → 절대 개월 인덱스(정렬·차이 계산용)."""
    y, m = month[:7].split("-")
    return int(y) * 12 + int(m)


def _result_for(outcome: str | None, delta_12m: float | None) -> str:
    """outcome_status 우선. 미지의 값이면 Δ부호로 표시 분류(폴백, 위험판정 아님)."""
    if outcome and outcome in OUTCOME_TO_RESULT:
        return OUTCOME_TO_RESULT[outcome]
    if delta_12m is None:
        return "progress"
    if delta_12m <= -0.05:
        return "better"
    if delta_12m >= 0.05:
        return "worse"
    return "progress"


def _load_auc() -> float | None:
    """모델 manifest에서 12개월 AUC(조기경보 판별력)."""
    try:
        manifest = json.loads(config.MODEL_MANIFEST_JSON.read_text(encoding="utf-8"))
        return round(float(manifest["metrics"]["12m"]["auc"]), 4)
    except Exception as e:  # noqa: BLE001 — manifest 부재도 비치명(auc=None로 노출)
        logger.warning("manifest AUC 로드 실패: %s", e)
        return None


def _build_model_stats() -> ModelStats:
    """검증뷰 ModelCard(⑦ model{}) — manifest(auc·생성시각·lgbm버전) + 데모 상수(recall/precision)."""
    auc = _load_auc() or 0.0
    updated_at, version = "", "miri-lgbm"
    recall, precision = _DEMO_RECALL, _DEMO_PRECISION
    try:
        manifest = json.loads(config.MODEL_MANIFEST_JSON.read_text(encoding="utf-8"))
        created = str(manifest.get("created_at", ""))[:10]
        updated_at = created
        lgbm = manifest.get("lightgbm_version", "")
        version = f"miri-lgbm {lgbm}".strip() if lgbm else "miri-lgbm"
        m12 = manifest.get("metrics", {}).get("12m", {})
        recall = round(float(m12.get("recall", _DEMO_RECALL)), 4)
        precision = round(float(m12.get("precision", _DEMO_PRECISION)), 4)
    except Exception as e:  # noqa: BLE001 — manifest 부재도 비치명(상수 폴백)
        logger.warning("ModelStats manifest 로드 실패(상수 폴백): %s", e)
    return ModelStats(auc=auc, recall=recall, precision=precision,
                      updatedAt=updated_at, version=version)


def _load_scores() -> dict[str, list[tuple[str, float]]]:
    """scores.csv → {borrower_id: [(as_of_month, score_12m), ...] 정렬}."""
    series: dict[str, list[tuple[str, float]]] = {}
    with open(config.SCORES_CSV, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            try:
                series.setdefault(r["borrower_id"], []).append(
                    (r["as_of_month"], float(r["score_12m"]))
                )
            except (KeyError, ValueError):
                continue
    for bid in series:
        series[bid].sort(key=lambda t: _ym(t[0]))
    return series


def _load_tracking() -> dict[str, list[dict]]:
    """intervention_tracking.csv → {intervention_id: [추적행, ...] 정렬}.

    개입일·baseline이 앵커 정합(2026-03-15·2026-02)인 일관 소스. 분기추적·ITS 시점 기준.
    """
    rows: dict[str, list[dict]] = {}
    with open(config.INTERVENTION_TRACKING_CSV, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            rows.setdefault(r["intervention_id"], []).append(r)
    for iid in rows:
        rows[iid].sort(key=lambda r: _ym(r["as_of_month"]))
    return rows


def _borrower_names(conn: sqlite3.Connection) -> dict[str, str]:
    cur = conn.execute("SELECT borrower_id, business_name FROM borrowers")
    return {row["borrower_id"]: row["business_name"] for row in cur.fetchall()}


def _load_cases(conn: sqlite3.Connection) -> list[dict]:
    """intervention_cases 테이블(seed 병합본) → 개입 케이스 리스트."""
    cur = conn.execute(
        """SELECT intervention_id, borrower_id, outcome_status, next_action,
                  before_score_12m, after_score_12m, delta_score_12m
             FROM intervention_cases
            ORDER BY intervention_id"""
    )
    return [dict(row) for row in cur.fetchall()]


def _slope_points_per_month(series: list[tuple[str, float]], lo: int, hi: int) -> float | None:
    """[lo, hi] 개월 인덱스 구간의 월평균 위험변화(점/월, 0~100축). 양끝 점수로 산정."""
    window = [(m, s) for m, s in series if lo <= _ym(m) <= hi]
    if len(window) < 2:
        return None
    first_m, first_s = window[0]
    last_m, last_s = window[-1]
    span = _ym(last_m) - _ym(first_m)
    if span <= 0:
        return None
    return round((last_s - first_s) / span * 100, 2)


def _causal_case(
    case: dict, tracking: list[dict], series: list[tuple[str, float]]
) -> CausalCase | None:
    """개입 1건 ITS: baseline 전 추세 vs baseline 후 추세."""
    if not tracking:
        return None
    baseline_month = tracking[0]["baseline_month"]
    intervention_at = tracking[0]["intervention_at"]
    base_idx = _ym(baseline_month)
    latest_idx = max(_ym(r["as_of_month"]) for r in tracking)

    pre = _slope_points_per_month(series, base_idx - _PRE_WINDOW_MONTHS, base_idx)
    post = _slope_points_per_month(series, base_idx, latest_idx)
    if pre is None or post is None:
        return None
    return CausalCase(
        borrowerId=case["borrower_id"],
        interventionId=case["intervention_id"],
        interventionMonth=intervention_at[:7],
        preSlope=pre,
        postSlope=post,
        breakStrength=round(pre - post, 2),
        reversed=(pre > 0 and post < 0),
    )


def _build_causal(
    cases: list[dict], tracking_all: dict[str, list[dict]],
    scores: dict[str, list[tuple[str, float]]],
) -> CausalAnalysis:
    cc: list[CausalCase] = []
    for case in cases:
        c = _causal_case(
            case,
            tracking_all.get(case["intervention_id"], []),
            scores.get(case["borrower_id"], []),
        )
        if c is not None:
            cc.append(c)
    n = len(cc)
    avg_pre = round(sum(c.preSlope for c in cc) / n, 2) if n else 0.0
    avg_post = round(sum(c.postSlope for c in cc) / n, 2) if n else 0.0
    return CausalAnalysis(
        method=(
            "추세단절(Interrupted Time-Series): 개입 시점 전후의 월평균 위험변화 기울기를 "
            "비교해, 위험 상승추세가 개입 직후 하락으로 꺾였는지로 효과를 식별한다."
        ),
        cases=cc,
        reversedCount=sum(1 for c in cc if c.reversed),
        avgPreSlope=avg_pre,
        avgPostSlope=avg_post,
        limitation=(
            "동시기 미개입 대조군과의 직접 비교(경기·계절 완전분리)는 포트폴리오가 단일 "
            "스냅샷이라 예선 데이터로는 불가 — 매칭 대조군 패널 구축은 본선 과제."
        ),
    )


def build_verification(conn: sqlite3.Connection) -> VerificationResponse:
    """직원 검증뷰(E6) 전체 응답 빌드."""
    cases = _load_cases(conn)
    names = _borrower_names(conn)
    scores = _load_scores()
    tracking_all = _load_tracking()

    rows: list[VerificationRow] = []
    counts = {"better": 0, "progress": 0, "worse": 0}
    deltas: list[float] = []
    for case in cases:
        before = case["before_score_12m"]
        after = case["after_score_12m"]
        delta = case["delta_score_12m"]
        result = _result_for(case.get("outcome_status"), delta)
        counts[result] += 1
        if delta is not None:
            deltas.append(delta)
        rows.append(
            VerificationRow(
                borrowerId=case["borrower_id"],
                name=names.get(case["borrower_id"], case["borrower_id"]),
                grade=mc.model.triage_label(after) if after is not None else "—",
                before=round((before or 0) * 100),
                after=round((after or 0) * 100),
                result=result,
                next=case.get("next_action") or "정기 점검 유지",
            )
        )

    avg_change = round(sum(deltas) / len(deltas) * 100, 1) if deltas else 0.0
    kpi = VerificationKpi(
        intervened=len(cases),
        better=counts["better"],
        progress=counts["progress"],
        worse=counts["worse"],
        avgChange=avg_change,
        auc=_load_auc() or 0.0,          # 프론트가 auc.toFixed()로 포맷 → null 금지(manifest 부재 시 0.0)
    )
    causal = _build_causal(cases, tracking_all, scores)
    # 기준월 = 추적 최신월(2026-06). config.ANCHOR_MONTH(라이브 단건추론 절단점)과는 별개 —
    #   검증뷰는 개입 후 분기추적 배치라 그 시계열의 끝월이 'as of'다.
    as_of = max(
        (r["as_of_month"] for rows in tracking_all.values() for r in rows),
        default=config.ANCHOR_MONTH,
    )
    meta = VerificationMeta(
        asOfMonth=as_of,
        generatedFrom=[
            "intervention_cases(seed)",
            config.SCORES_CSV.name,
            config.INTERVENTION_TRACKING_CSV.name,
            config.MODEL_MANIFEST_JSON.name,
        ],
    )
    return VerificationResponse(
        kpi=kpi, rows=rows, model=_build_model_stats(), causal=causal, meta=meta
    )


def build_case_tracking(conn: sqlite3.Connection, intervention_id: str) -> CaseTracking | None:
    """개입 1건의 분기추적 곡선(curve B→D→C). 없으면 None."""
    tracking = _load_tracking().get(intervention_id)
    if not tracking:
        return None
    head = tracking[0]
    bid = head["borrower_id"]
    names = _borrower_names(conn)
    baseline = float(head["baseline_score_12m"])
    points = [
        TrackingPoint(
            asOfMonth=r["as_of_month"],
            monthsSince=int(r["months_since_intervention"]),
            quarter=int(r["quarter"]),
            score=round(float(r["score_12m"]) * 100),
            deltaFromBaseline=round(float(r["delta_from_baseline"]) * 100),
        )
        for r in tracking
    ]
    return CaseTracking(
        interventionId=intervention_id,
        borrowerId=bid,
        name=names.get(bid, bid),
        interventionAt=head["intervention_at"],
        baselineMonth=head["baseline_month"],
        baselineScore=round(baseline * 100),
        points=points,
    )
