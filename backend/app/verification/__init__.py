"""STAGE 4 — 검증(Verify) 서비스.

개입 전후 효과 추적(intervention_tracking) + 모델 성능(AUC)을 직원 검증뷰(E6) API로
노출하고, 개입 효과를 경기·계절 교란요인과 분리하는 인과분리(ITS) 보강을 담는다.

경계: 점수·등급의 결정적 산출은 이재용 배치(build_scores/build_intervention_tracking)가
이미 끝낸 산출물(scores.csv·intervention_tracking.csv)을 읽어 **화면 어휘로 변환만** 한다.
임계 판정(개선/미개선)은 upstream outcome_status를 재사용(중복정의 금지).
"""
from app.verification.service import build_case_tracking, build_verification

__all__ = ["build_verification", "build_case_tracking"]
