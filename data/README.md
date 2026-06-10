# Miri 데이터 산출물 README

작성자: seolvin  
작성일: 2026-06-07  
목적: 미리(Miri) 데모와 화면 연결에 필요한 더미데이터 설명

## 1. 이 폴더는 무엇인가

이 `data/` 폴더는 미리 데모가 돌아가도록 만든 데이터 산출물이다.

담당업무 문서 기준으로는 크게 4개 묶음이다.

| 묶음 | 위치 | 설명 |
|---|---|---|
| 차주 데이터 | `data/borrowers/` | 히어로 차주 5명, 12개월 시계열, 포트폴리오 100명 |
| 금융지원 상품 DB | `data/products.json` | D등급 상품 포함 금융지원·정책자금·부담완화 상품 21개 |
| 거버넌스 데이터 | `data/governance/` | 동의 상태, 감사로그, 데이터 연동 상태, 고객 데이터 사용내역 |
| 화면 보조 더미 | `data/supporting/`, `data/interventions/`, `data/portfolio/` | 그래프·상권 비교·외부 신호·개입 케이스·포트폴리오 집계 |

중요: 이 데이터는 실제 고객 데이터가 아니라 데모용 더미데이터다.

## 2. 전체 파일 목록

| 파일 | 설명 | 주로 쓰는 화면/기능 |
|---|---|---|
| `borrowers/heroes_profile.csv` | 대표 히어로 차주 5명의 기본 프로필 | C0-2, C4, E3 |
| `borrowers/heroes_timeseries.csv` | 히어로 5명의 최근 12개월 23개 변수 시계열 | C2, E3, E6, 이재용 모델 입력 |
| `borrowers/portfolio_dummy.csv` | 포트폴리오 배경 차주 100명 | E1, E2 |
| `products.json` | 금융지원 상품 DB 21개 | C3, C3-A, E4, 추천 에이전트/RAG |
| `governance/consents.csv` | 차주별 필수 7개 + 선택 1개 동의 상태 | C0-3, C4 |
| `governance/audit_log.csv` | 직원/RM/시스템 조회·개입 감사로그 | E4-3, SYS |
| `governance/data_connections.csv` | 데이터 연동 상태 | C6, C4 |
| `governance/customer_data_usage_log.csv` | 고객에게 보여줄 데이터 사용내역 | C4 |
| `supporting/financial_timeseries.csv` | 매출·원가·순익 월별 시계열 | C2 |
| `supporting/market_comparison.csv` | 우리 가게 vs 상권 평균 비교 | C2, E3 |
| `supporting/external_signals.csv` | 별점 하락 폭, 알바공고 빈도 등 외부 운영 신호 | C2, C5 |
| `interventions/intervention_cases.csv` | 개입 케이스와 결과 | E4, E6 |
| `portfolio/portfolio_summary.json` | 포트폴리오 등급분포·지역·업종·KPI 집계 | E1 |
| `data_handoff_2026-06-07.md` | 전체 데이터 인수인계 문서 | 팀원 참고 |
| `products_quality_report.md` | `products.json` 품질 고도화 보고서 | 팀원 참고 |
| `wireframe_alignment_2026-06-07.md` | 화면 md 기준 업데이트 기록 | 팀원 참고 |

## 3. data 폴더 안의 폴더별 설명

### 3-1. `borrowers/`

차주, 즉 음식점 사장님과 매장에 대한 데이터다.

포함 파일:

| 파일 | 의미 |
|---|---|
| `heroes_profile.csv` | 데모에서 깊게 보여줄 대표 차주 5명 |
| `heroes_timeseries.csv` | 대표 차주 5명의 12개월 변화 데이터 |
| `portfolio_dummy.csv` | 직원앱 E1/E2에서 보여줄 배경 차주 100명 |

대표 히어로 5명:

| borrower_id | 대표자 | 매장명 | 지역 | 업종 | 데모 상태 |
|---|---|---|---|---|---|
| B-HERO-001 | 박진철 | 정읍 한식당 | 전북 정읍시 | 한식 | D |
| B-HERO-002 | 김민서 | 군산 카페온 | 전북 군산시 | 커피음료 | C |
| B-HERO-003 | 이성호 | 전주 치킨마루 | 전북 전주시 | 치킨 | B |
| B-HERO-004 | 최은영 | 목포 분식집 | 전남 목포시 | 분식 | D |
| B-HERO-005 | 윤도현 | 여수 일식당 | 전남 여수시 | 일식 | A |

### 3-2. `governance/`

동의, 데이터 사용, 감사로그처럼 신뢰·관리와 관련된 데이터다.

포함 파일:

| 파일 | 의미 |
|---|---|
| `consents.csv` | 고객이 어떤 데이터 활용에 동의했는지 |
| `audit_log.csv` | 누가, 언제, 왜 데이터를 조회하거나 개입했는지 |
| `data_connections.csv` | C6/C4에서 보여줄 데이터 연동 상태 |
| `customer_data_usage_log.csv` | C4에서 고객에게 보여줄 데이터 사용내역 |

### 3-3. `supporting/`

화면에 그래프나 카드로 보여주기 위한 보조 데이터다.

포함 파일:

| 파일 | 의미 |
|---|---|
| `financial_timeseries.csv` | 매출, 원가, 순익 월별 변화 |
| `market_comparison.csv` | 우리 가게와 동네 평균 비교 |
| `external_signals.csv` | 배달앱 별점 하락 폭, 알바공고 빈도 |

주의: 외부 운영 신호는 리뷰 텍스트나 감성분석이 아니다. 숫자 신호만 사용한다.

### 3-4. `interventions/`

직원 또는 AI가 어떤 지원 개입을 했는지 보여주는 데이터다.

포함 파일:

| 파일 | 의미 |
|---|---|
| `intervention_cases.csv` | 개입유형, 추천상품, 승인 여부, 결과, 다음조치 |

이 파일에는 `demo_before_score_12m`, `demo_after_score_12m`가 있다.

이 값은 실제 모델 점수가 아니다. E6 화면 데모용 임시값이며, 실제 점수는 이재용 산출 후 병합해야 한다.

### 3-5. `portfolio/`

직원앱 E1 포트폴리오 홈에 쓰는 집계 데이터다.

포함 파일:

| 파일 | 의미 |
|---|---|
| `portfolio_summary.json` | A/B/C/D 분포, 지역·업종 분포, KPI 요약 |

## 4. 왜 `products.json`은 폴더 안이 아니라 data 바로 아래에 있는가

`products.json`은 특정 화면 하나에만 쓰는 데이터가 아니다.

여러 기능이 같이 사용하는 공통 금융지원 상품 DB다.

쓰는 곳:

| 사용처 | 설명 |
|---|---|
| C3 금융 | 고객에게 맞춤 지원 카드 표시 |
| C3-A 금융지원 상세 | 상품 설명, 추천 이유, 준비서류 표시 |
| E4 AI 개입안 추천 | RM에게 개입안 후보 제공 |
| 추천 에이전트/RAG | 상품 지식베이스로 사용 |
| 자격 필터 | 업종, 지역, 등급, 조건에 맞는 상품 후보 필터링 |
| D등급 안전장치 | 일반 신규대출 자동권유 차단 |

그래서 `borrowers/`, `governance/`, `supporting/` 같은 특정 폴더에 넣지 않고 `data/products.json`으로 둔다.

## 5. 주요 컬럼 설명

### 5-1. 업주 프로필 주요 컬럼

| 컬럼 | 쉬운 뜻 | 예시 |
|---|---|---|
| `borrower_id` | 차주를 연결하는 고유 ID | B-HERO-001 |
| `business_name` | 매장명 | 정읍 한식당 |
| `borrower_name` | 대표자명 | 박진철 |
| `masked_business_no` | 마스킹된 사업자번호 | 402-**-**** |
| `food_subtype` | 음식점 세부 업종 | 한식 |
| `city` | 시군구 | 정읍시 |
| `province` | 도 | 전라북도 |
| `opened_at` | 개업일 | 2021-04-15 |
| `biz_age_years` | 업력, 년 단위 | 5.1 |
| `loan_balance_10k` | 대출잔액, 만원 단위 | 8500 |
| `rm_name` | 담당 RM 이름 | 최연준 |
| `is_franchise` | 프랜차이즈 여부. 1이면 프랜차이즈, 0이면 개인매장 | 0 |
| `floor_area_sqm` | 매장 면적, 제곱미터 단위 | 82 |
| `employee_count` | 직원 수 | 4 |
| `intended_triage` | 데모용 상태 등급 | D |

`intended_triage` 주의:

- 실제 모델이 계산한 등급이 아니다.
- 데모 시나리오를 위해 미리 정한 상태값이다.
- 실제 score, SHAP, 최종 triage는 이재용 산출 후 병합한다.

### 5-2. 시계열 주요 컬럼

| 컬럼 | 쉬운 뜻 |
|---|---|
| `borrower_id` | 차주 연결 키 |
| `as_of_month` | 기준 월 |
| `monthly_sales_10k` | 월매출, 만원 단위 |
| `avg_account_balance_10k` | 평균 계좌잔액, 만원 단위 |
| `fixed_cost_arrears_count` | 고정비 미납 횟수 |
| `closure_rate_pct` | 주변 폐업률 |
| `population_trend_pct` | 인구 변화율 |
| `delivery_rating_drop_flag` | 배달앱 별점 급락 여부 |
| `delivery_rating_drop_mag` | 별점 하락 폭 |
| `hiring_post_freq_12m` | 최근 12개월 알바공고 빈도 |

단위:

- `_10k`는 만원 단위다.
- `_pct`는 퍼센트 숫자다.
- flag는 1이면 예, 0이면 아니오다.

## 6. 동의 항목

`governance/consents.csv`에는 필수 동의 7개, 선택 동의 1개가 있다.

| 구분 | consent_scope | consent_name |
|---|---|---|
| 필수 | `terms` | 서비스 이용약관 |
| 필수 | `privacy` | 개인정보 수집·이용 |
| 필수 | `credit_loan_info` | 신용정보·여신정보 활용 |
| 필수 | `business_store_info` | 사업자·매장정보 활용 |
| 필수 | `operation_sales_data` | 운영·매출 데이터 활용 |
| 필수 | `market_public_data` | 상권·공공 데이터 분석 |
| 필수 | `external_operation_signal` | 외부 운영 신호 활용 |
| 선택 | `marketing_notifications` | 혜택·마케팅 알림 수신 |

필수 동의는 단순 OFF가 아니라 서비스 이용 중단 플로우로 처리한다.

## 7. 지켜야 할 주의사항

1. 고객앱에는 원시 점수, D등급, 부실확률을 노출하지 않는다.
2. 고객앱에는 한도축소, 대출회수, 불이익 표현을 쓰지 않는다.
3. 리뷰 텍스트, 리뷰 감성분석, 리뷰 수는 사용하지 않는다.
4. 외부 평판 신호는 별점 하락 폭 같은 숫자만 사용한다.
5. `products.json`의 TODO는 공식 확인 전이라 일부러 남긴 값이다.
6. 점수, SHAP, 실제 triage는 이재용 산출 후 병합한다.
7. `demo_*` 점수는 데모 화면용 임시값이다.

## 8. 팀원별로 보면 좋은 파일

| 팀원 | 먼저 볼 파일 | 이유 |
|---|---|---|
| 이재용 | `borrowers/heroes_timeseries.csv`, `borrowers/portfolio_dummy.csv`, `interventions/intervention_cases.csv` | 실제 score/SHAP 산출 및 병합 |
| 최연준 | `products.json`, `governance/consents.csv`, `governance/audit_log.csv`, `governance/data_connections.csv` | 추천 엔진, 거버넌스, 감사로그 |
| 안치수 | `borrowers/heroes_profile.csv`, `supporting/`, `portfolio/portfolio_summary.json` | 고객앱/직원앱 화면 연결 |
| 김민기 | `borrowers/heroes_profile.csv`, `interventions/intervention_cases.csv`, `data_handoff_2026-06-07.md` | 데모 스토리와 발표 흐름 |
| seolvin | 전체 `data/` | 데이터 설명, 품질 보강, 팀원 요청 대응 |

## 9. 현재 남은 일

| 남은 일 | 이유 |
|---|---|
| 실제 score/SHAP 병합 | 이재용 담당 |
| 전북은행 개별 상품 최신 URL 확인 | 일부 상품은 공식 상품설명서 확인 필요 |
| 소진공 월별 정책자금 금리·한도 확인 | 최신 공고별로 달라질 수 있음 |
| 화면 연결 후 컬럼명 매핑 확인 | 프론트/백엔드 구현 과정에서 필드명이 달라질 수 있음 |

## 10. 문서 기준과 우리가 구체화한 부분

이 데이터셋은 담당업무 md, 고객앱/직원앱 와이어프레임, 모델링 요약을 기준으로 만들었다.

다만 문서가 모든 파일명, 컬럼명, 더미값, 화면 표시 문구를 세세하게 정해준 것은 아니기 때문에, 일부는 seolvin과 Codex가 데모가 돌아가도록 구체화했다.

### 10-1. 원래 문서에 있던 핵심 가이드라인

| 항목 | 문서 기준 |
|---|---|
| 차주 데이터 | 히어로 5명, 월별 시계열, 포트폴리오 50~100명 필요 |
| 상품 데이터 | `products.json`에 D등급 상품 포함 20개 이상 필요 |
| D등급 정책 | D등급 일반 신규대출 자동권유 차단 |
| D등급 추천 방향 | 채무조정, 개인사업자대출119, 소상공인119Plus, 새출발기금, 폐업·재기지원 우선 |
| 거버넌스 | 필수 동의 7개 + 선택 동의 1개, 감사로그 필요 |
| 화면 보조 더미 | 재무 시계열, 상권 비교, 외부 운영 신호, 개입 케이스, 포트폴리오 집계 필요 |
| 금지 데이터 | 리뷰 텍스트, 리뷰 감성분석, 리뷰 수, 연락 문구, SHAP 생성 금지 |
| 점수/SHAP | 이재용 산출 후 병합 |
| 상품 조건 | 모르는 한도·금리·자격은 지어내지 말고 TODO 유지 |

### 10-2. 오늘 작업에서 우리가 구체화한 부분

| 구체화한 부분 | 설명 |
|---|---|
| 23개 변수 기준 | 구버전 19피처 표현 대신 최신 모델링 요약 기준 23개 변수로 차주 시계열 구성 |
| 히어로 시나리오 | 박진철 위기→개입→회복, 김민서 신생 카페, 최은영 팬데믹 이후 부채 부담 등 스토리 구체화 |
| 포트폴리오 100명 | 문서의 50~100명 범위 안에서 100명으로 생성 |
| 등급 분포 | A 30명, B 35명, C 20명, D 15명으로 구성 |
| RM 배정 | 최연준, 김설빈 두 명으로 배정 |
| 히어로 매장명 | 화면 md 기준으로 정읍 한식당, 군산 카페온, 전주 치킨마루, 목포 분식집, 여수 일식당 반영 |
| 동의 항목명 | 고객앱 와이어프레임 기준 필수 7개 + 선택 1개로 확정 반영 |
| `data_connections.csv` | C6/C4 데이터 연동 상태를 보여주기 위해 추가 |
| `customer_data_usage_log.csv` | C4 고객용 데이터 사용내역을 보여주기 위해 추가 |
| 상품 품질 필드 | `source_url`, `verification_status`, `quality_flags`, `recommendation_guardrail` 추가 |
| 상품 화면 표시 필드 | `support_type_label`, `customer_summary`, `customer_reason_templates`, `expected_help`, `required_documents`, `process_steps`, `customer_display_policy` 추가 |
| 일자리안정자금 처리 | 2026년 공식 시행 여부 미확인으로 고객 자동추천 차단 |
| `demo_*` 점수 | E6 화면 데모용 임시값. 실제 점수는 이재용 산출 후 병합 |
| README | 팀원이 데이터셋을 바로 이해하도록 추가한 설명 문서 |

### 10-3. 해석 기준

이 작업은 가이드라인을 벗어나 새 기능을 만든 것이 아니라, 문서에 있던 방향을 실제 화면과 데모가 돌아가도록 데이터 구조로 구체화한 것이다.

특히 아래 항목은 팀원과 공유해야 한다.

- `intended_triage`는 실제 모델 결과가 아니라 데모용 상태값이다.
- `demo_before_score_12m`, `demo_after_score_12m`는 실제 모델 점수가 아니다.
- 실제 `score_3m`, `score_6m`, `score_12m`, SHAP은 이재용 산출 후 병합한다.
- `products.json`의 TODO는 공식 확인 전이라 일부러 남긴 값이다.
- 고객 화면에서는 D등급, 부실확률, 한도축소, 대출회수 같은 표현을 쓰지 않는다.

## 11. 한 줄 요약

이 `data/` 폴더는 미리 데모용 차주·상품·거버넌스·화면 보조 데이터를 모아둔 곳이다. 실제 모델 점수와 SHAP은 아직 붙지 않았고, 이재용 산출 후 병합해야 한다.
