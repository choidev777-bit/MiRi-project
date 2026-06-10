"""
ScoreService — miri_credit 모델을 API에서 호출 가능한 추론 계약으로 감싼다.

설계 [하이브리드]:
- 모델·인코더는 프로세스 기동 시 1회 load_model()로 메모리 상주(요청마다 로드 금지).
- 대시보드용 대량 점수는 배치(build_artifacts)에서 사전계산, 본 서비스는 단건/실시간(what-if) 담당.
- 모델 동작 기준은 model.py. 본 모듈은 wrap만 하고 점수 로직을 재구현하지 않는다.

계약(Pydantic) — 백엔드 API/프론트가 그대로 쓰는 스키마:
- RiskScore       : 호라이즌 점수 + triage + 예상부실시점
- ShapTopN        : 로컬 SHAP 상위 N (feature/shap_value/direction/rank)
- DataUnavailable : 차주 미존재·데이터 부족 (점수 대신 사유 반환)
"""
import logging
from pathlib import Path

import numpy as np
import pandas as pd
import shap
from pydantic import BaseModel

import model as M
import persist

logger = logging.getLogger("miri.score_service")

DEFAULT_ID_COL = "borrower_id"
TIME_COL = "as_of_month"


# ── 계약 ──────────────────────────────────────────────────────────────
class RiskScore(BaseModel):
    borrower_id: str
    as_of_month: str | None = None
    score_3m: float
    score_6m: float
    score_12m: float
    default_score: float            # 대표 점수 = 12개월
    triage: str                     # A/B/C/D
    expected_default_time: str


class ShapItem(BaseModel):
    feature: str
    shap_value: float
    direction: str                  # "위험"(부실확률↑) / "완화"(↓)
    rank: int


class ShapTopN(BaseModel):
    borrower_id: str
    as_of_month: str | None = None
    horizon: str
    items: list[ShapItem]


class DataUnavailable(BaseModel):
    borrower_id: str
    reason: str


# 수치 피처(범주형 제외) — 타입 검증 대상
_NUMERIC_COLS = [c for c in M.FEATURE_COLS if c not in M.CATEGORICAL_COLS]


def _feature_issue(row: pd.DataFrame) -> str | None:
    """
    차주 행이 모델 입력 계약을 만족하는지 검사. 문제 있으면 사유 문자열, 없으면 None.
    스코어링 전 호출 → 컬럼/타입/결측 불일치를 KeyError 대신 DataUnavailable로 변환.
    """
    missing = [c for c in M.FEATURE_COLS if c not in row.columns]
    if missing:
        return f"피처 컬럼 누락: {missing}"
    try:
        row[_NUMERIC_COLS].apply(pd.to_numeric)   # 수치 피처에 비수치 값 섞이면 ValueError
    except (ValueError, TypeError) as e:
        return f"수치 피처 타입 불일치: {e}"
    na = [c for c in M.FEATURE_COLS if row[c].isna().any()]
    if na:
        return f"피처 결측: {na}"
    return None


# ── 서비스 ────────────────────────────────────────────────────────────
class ScoreService:
    def __init__(self, result: dict, feature_store: pd.DataFrame | None = None,
                 id_col: str = DEFAULT_ID_COL):
        self._result = result
        self._id_col = id_col
        self._store = feature_store
        self._primary = M.PRIMARY_HORIZON
        if feature_store is not None:
            self._warn_unseen_categories()

    @classmethod
    def load_model(cls, artifacts_dir: str | Path,
                   feature_store: pd.DataFrame | None = None,
                   id_col: str = DEFAULT_ID_COL) -> "ScoreService":
        """디스크 아티팩트에서 모델·인코더를 로드(기동 시 1회)."""
        result = persist.load_artifacts(artifacts_dir)
        return cls(result, feature_store=feature_store, id_col=id_col)

    # 모델 핵심 — 임의 DataFrame 스코어링(배치/실시간 공용)
    def score_dataframe(self, df: pd.DataFrame) -> pd.DataFrame:
        return M.score(df, self._result)

    # 단건 — feature store에서 차주 행 조회 후 스코어링
    def score_borrower(self, borrower_id) -> RiskScore | DataUnavailable:
        row = self._lookup(borrower_id)
        if row is None:
            return DataUnavailable(borrower_id=str(borrower_id),
                                   reason="feature store에 해당 차주 없음")
        issue = _feature_issue(row)
        if issue:
            return DataUnavailable(borrower_id=str(borrower_id), reason=issue)
        scored = M.score(row, self._result).iloc[0]
        return RiskScore(
            borrower_id=str(borrower_id),
            as_of_month=self._as_of(row),
            score_3m=float(scored["score_3m"]),
            score_6m=float(scored["score_6m"]),
            score_12m=float(scored["score_12m"]),
            default_score=float(scored["default_score"]),
            triage=str(scored["triage"]),
            expected_default_time=str(scored["expected_default_time"]),
        )

    # 단건 설명 — 로컬 SHAP 상위 N (기본 12개월 모델 기준)
    def explain_borrower(self, borrower_id, top_n: int = 10,
                         horizon: str | None = None) -> ShapTopN | DataUnavailable:
        h = horizon or self._primary
        if h not in self._result["horizons"]:
            raise ValueError(f"알 수 없는 horizon: {h!r} (가능: {list(self._result['horizons'])})")
        row = self._lookup(borrower_id)
        if row is None:
            return DataUnavailable(borrower_id=str(borrower_id),
                                   reason="feature store에 해당 차주 없음")
        issue = _feature_issue(row)
        if issue:
            return DataUnavailable(borrower_id=str(borrower_id), reason=issue)
        df2, _ = M.preprocess(row.copy(), self._result["encoders"])
        X = df2[M.FEATURE_COLS]
        explainer = shap.TreeExplainer(self._result["horizons"][h]["models"][0])
        sv = explainer.shap_values(X)
        if isinstance(sv, list):
            sv = sv[1] if len(sv) > 1 else sv[0]
        contribs = sorted(zip(M.FEATURE_COLS, sv[0]), key=lambda c: -abs(c[1]))[:top_n]
        items = [
            ShapItem(feature=f, shap_value=round(float(v), 6),
                     direction="위험" if v > 0 else "완화", rank=i + 1)
            for i, (f, v) in enumerate(contribs)
        ]
        return ShapTopN(borrower_id=str(borrower_id), as_of_month=self._as_of(row),
                        horizon=h, items=items)

    # 단건 전체 기여 — 위기유형 결정규칙(crisis_type) 입력 전용
    def contribs_borrower(self, borrower_id) -> dict | DataUnavailable:
        """차주 1명의 전체 로컬 SHAP 기여 {피처: signed_shap}(PRIMARY_HORIZON=12m 기준).

        explain_borrower(top-N)와 달리 **절대 자르지 않는다** — 위기유형 버킷 합산이
        왜곡되지 않도록 model.local_shap_contribs의 전체 기여를 그대로 노출한다
        (riskscore.md §4 경고: ShapTopN으로 위기유형 산출 금지).
        crisis_type.shap_to_crisis_type의 입력 진입점(오케스트레이터/assessment가 호출).
        score 로직은 재구현하지 않고 model 함수를 wrap만 한다."""
        row = self._lookup(borrower_id)
        if row is None:
            return DataUnavailable(borrower_id=str(borrower_id),
                                   reason="feature store에 해당 차주 없음")
        issue = _feature_issue(row)
        if issue:
            return DataUnavailable(borrower_id=str(borrower_id), reason=issue)
        return M.local_shap_contribs(row, self._result)[0]

    # ── 내부 ──
    def _lookup(self, borrower_id) -> pd.DataFrame | None:
        """차주 단일 행 반환. 시계열이면 최신 as_of_month(서빙=최신)."""
        if self._store is None or self._id_col not in self._store.columns:
            return None
        rows = self._store[self._store[self._id_col].astype(str) == str(borrower_id)]
        if rows.empty:
            return None
        if TIME_COL in rows.columns and len(rows) > 1:
            # #4 방어: 문자열 정렬은 0패딩 안 된 "2026-2">"2026-12" 오선택 → 시간으로 정렬.
            key = pd.to_datetime(rows[TIME_COL], format="%Y-%m", errors="coerce")
            if key.isna().any():
                bad = sorted(rows.loc[key.isna(), TIME_COL].astype(str).unique())
                logger.warning(
                    "as_of_month 포맷 위반(YYYY-MM 기대) %s → 차주 %s, 문자열 정렬 폴백",
                    bad, borrower_id,
                )
                rows = rows.sort_values(TIME_COL).tail(1)
            else:
                rows = rows.assign(_t=key).sort_values("_t").tail(1).drop(columns="_t")
        return rows.head(1).reset_index(drop=True)

    def _warn_unseen_categories(self) -> None:
        """#5 방어: feature_store의 범주형 값 중 학습 어휘 밖(→ -1 처리)을 1회 경고.

        -1 처리 자체는 의도된 설계(미지 카테고리 대응)지만 조용해서 점수 왜곡을
        놓치기 쉬움 → 적재 시점에 비율·예시를 로깅해 가시화한다(막지는 않음).
        """
        for col in M.CATEGORICAL_COLS:
            if col not in self._store.columns:
                continue
            known = set(self._result["encoders"][col].classes_)
            vals = self._store[col].astype(str)
            unseen = ~vals.isin(known)
            if unseen.any():
                sample = sorted(vals[unseen].unique())[:5]
                logger.warning(
                    "미지 %s %.1f%% (%d/%d행) → -1 처리, 점수 왜곡 가능. 예: %s",
                    col, unseen.mean() * 100, int(unseen.sum()), len(vals), sample,
                )

    @staticmethod
    def _as_of(row: pd.DataFrame) -> str | None:
        if TIME_COL in row.columns:
            return str(row.iloc[0][TIME_COL])
        return None
