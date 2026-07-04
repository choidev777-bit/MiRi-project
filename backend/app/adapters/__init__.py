"""스키마 어댑터 (STAGE 4) — 모델 어휘 ↔ 화면 어휘 변환 레이어.

이재용 모델 출력(`RiskAssessment`·`Recommendation`, 0~1·triage·crisis_type 6종)과
안치수 프론트(`api/types.ts`, 0~100·grade·arche 8종)는 **다른 어휘**를 쓴다. 이 패키지가
둘을 잇는 단방향 변환 완충재다 — 팀원이 산출물을 바꿔도 여기만 고치면 화면 계약은 불변.

원칙(docs/ARCHITECTURE.md 정합):
  · 점수로직·차단판정은 절대 재구현/우회하지 않는다(이재용 결정엔진이 최종).
  · 어댑터는 '이미 결정된 값'을 화면 enum/단위로 옮기고 라벨만 붙인다.
  · 고객 트랙 출력은 점수·등급 누수를 후검증한다(거버넌스 정보차단벽).

모듈:
  crisis_arche    위기유형 6종 → arche 8종 (대표 1개)
  product_catalog product_type/id → 화면 카탈로그 key 8종 + FinanceType
  feature_groups  피처 → evidence 그룹(매출/상권/금융) · 건강도 4축
  schemas_screen  프론트 types.ts 미러(Pydantic)
  screen          직원 BorrowerSummary/Detail 변환
  customer_screen 고객 me/diagnosis/home-signal 변환
"""
from __future__ import annotations
