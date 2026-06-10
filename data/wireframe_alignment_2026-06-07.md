# 와이어프레임 기준 데이터 업데이트 기록

작성일: 2026-06-07

## 반영 기준

- `miri_customer_app_flowmap.md`
- `miri_customer_app_wireframe.md`
- `miri_employee_app_flowmap.md`
- `miri_employee_app_wireframe.md`

## 반영 내용

| 영역 | 변경 내용 |
|---|---|
| 히어로 매장명 | 화면 md 기준으로 `정읍 한식당`, `군산 카페온`, `전주 치킨마루`, `목포 분식집`, `여수 일식당` 반영 |
| 동의 상태 | C0-3/C4 기준 필수 7개 + 선택 1개로 `consents.csv` 재구성 |
| 데이터 연동 | C6/C4용 `data_connections.csv` 추가 |
| 데이터 사용내역 | C4용 `customer_data_usage_log.csv` 추가 |
| 상품 표시 | C3/C3-A용 고객 표시 필드 `support_type_label`, `customer_summary`, `customer_reason_templates`, `expected_help`, `required_documents`, `process_steps`, `customer_display_policy` 추가 |
| 감사로그 | E4-3용 `validation_result`, `case_status`, `data_used` 보조 컬럼 추가 |

## 주의

- 직원앱의 `score_3m`, `score_6m`, `score_12m`, `expected_default_time`, SHAP은 이재용 산출 후 병합한다.
- 고객앱에는 원시 점수, D등급, 부실확률, 한도축소, 대출회수, 불이익 표현을 노출하지 않는다.
- 외부 운영 신호는 리뷰 텍스트가 아니라 별점 하락 폭과 알바공고 빈도 같은 숫자 신호만 사용한다.
