"""
RiskAssessment — ② ScoreService 출력에 위기유형(결정적 SHAP 룰)을 결합하는 오케스트레이터 레이어 어댑터.

설계 근거:
- AI에이전트아키텍처 §5-2/§7-1: 위기유형 결정은 **오케스트레이터 책임(결정적 코드)**.
  ScoreService(②)는 점수·SHAP만 책임지고 위기유형 규칙(crisis_type)을 모른다(관심사 분리).
- riskscore.md 결합 갭: score_service가 crisis_type를 미참조 → **본 모듈이 명시적 결합점**.
  "누가 local_shap_contribs → shap_to_crisis_type를 호출해 응답에 끼울지"를 코드 계약으로 박는다.
- crisis_type 입력은 반드시 **전체 기여**(ScoreService.contribs_borrower).
  top-N(ShapTopN)을 쓰면 버킷 합산이 왜곡됨(riskscore §4).

소비처: 이 함수가 `@orchestrator.tool`로 등록되거나 deps로 ⑥ 매칭엔진에 전달되는 단일 진입점.
crisis_type가 []이면(triage A 또는 +기여 전부 미매핑) 호출부가 '일반 경영안정 + 직원검토'로
폴백한다(지어낸 위기유형 금지, 환각 방지).
"""
from pydantic import BaseModel, Field

import crisis_type as CT
from score_service import (
    DataUnavailable,
    RiskScore,
    ScoreService,
    ShapItem,
    ShapTopN,
)


class RiskAssessment(BaseModel):
    """② 점수 계약 + 오케스트레이터 enrich(위기유형). RiskScore를 확장한 결합 응답."""

    borrower_id: str
    as_of_month: str | None = None
    score_3m: float
    score_6m: float
    score_12m: float
    default_score: float                 # 대표 점수 = 12개월
    triage: str                          # A/B/C/D
    expected_default_time: str
    crisis_type: list[str] = Field(default_factory=list)   # 0~2개. []=폴백 신호
    shap_top_n: list[ShapItem] = Field(default_factory=list)  # 직원용 근거(E3/E4)


def assess_borrower(
    service: ScoreService,
    borrower_id,
    *,
    top_n: int = 10,
) -> RiskAssessment | DataUnavailable:
    """차주 1명: 점수(②) + 위기유형(결정적 SHAP 룰) 결합 응답.

    흐름: score_borrower(점수·triage) → contribs_borrower(전체 기여)
          → crisis_type.shap_to_crisis_type(전체 기여, triage) → 결합.
    데이터 부족(미존재·결측·타입)은 위기유형 계산 없이 DataUnavailable로 전파한다.
    점수는 score_borrower 결과를 그대로 옮긴다(재유도 드리프트 방지).
    """
    rs = service.score_borrower(borrower_id)
    if isinstance(rs, DataUnavailable):
        return rs

    contribs = service.contribs_borrower(borrower_id)
    if isinstance(contribs, DataUnavailable):
        return contribs

    crisis = CT.shap_to_crisis_type(contribs, rs.triage)

    shap = service.explain_borrower(borrower_id, top_n=top_n)
    items = shap.items if isinstance(shap, ShapTopN) else []

    return RiskAssessment(
        borrower_id=rs.borrower_id,
        as_of_month=rs.as_of_month,
        score_3m=rs.score_3m,
        score_6m=rs.score_6m,
        score_12m=rs.score_12m,
        default_score=rs.default_score,
        triage=rs.triage,
        expected_default_time=rs.expected_default_time,
        crisis_type=crisis,
        shap_top_n=items,
    )


def assess_dataframe(service: ScoreService, df, *, top_n: int = 10) -> list[dict]:
    """배치: 전체 기여를 1회 산출해 위기유형까지 결합(대시보드 사전계산용).

    score_dataframe + local_shap_contribs를 각각 1회만 호출(차주별 재조회 없음).
    반환: borrower_id·as_of_month 키를 포함한 dict 리스트(build_artifacts/E2 큐 소비).
    """
    import model as M

    scored = service.score_dataframe(df).reset_index(drop=True)
    contribs = M.local_shap_contribs(df, service._result)  # 전체 기여(top-N 아님)
    id_col = service._id_col
    out: list[dict] = []
    for i in range(len(scored)):
        triage = str(scored.loc[i, "triage"])
        rec = {
            "borrower_id": str(scored.loc[i, id_col]) if id_col in scored.columns else None,
            "as_of_month": (str(scored.loc[i, "as_of_month"])
                            if "as_of_month" in scored.columns else None),
            "score_3m": float(scored.loc[i, "score_3m"]),
            "score_6m": float(scored.loc[i, "score_6m"]),
            "score_12m": float(scored.loc[i, "score_12m"]),
            "default_score": float(scored.loc[i, "default_score"]),
            "triage": triage,
            "expected_default_time": str(scored.loc[i, "expected_default_time"]),
            "crisis_type": CT.shap_to_crisis_type(contribs[i], triage),
        }
        out.append(rec)
    return out
