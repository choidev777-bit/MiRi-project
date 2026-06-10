# Miri 데이터 작업 인수인계 문서

작성일: 2026-06-07  
작성 대상: 김설빈 데이터 담당 산출물  
작업 위치: `data/`

## 1. 결론

오늘 생성한 데이터는 김설빈 담당업무 문서의 범위 안에서 만들었다. 다만 `개입 케이스/이력`의 전후 점수는 문서 안에서 요구와 금지가 함께 존재한다.

- 요구: E6 화면에서 개입 전점수·후점수·결과·다음조치가 필요함
- 금지: 점수·SHAP·위기유형은 이재용 산출물임
- 처리: 실제 점수 컬럼이 아니라 `demo_before_score_12m`, `demo_after_score_12m`로 분리했고, `score_merge_status = pending_jaeyong_score`를 넣었다.
- 협업 필요: 이재용 점수 산출 후 `demo_*` 컬럼은 교체하거나 제거해야 한다.

## 2. 문서 가이드라인 준수 점검

| 기준 | 점검 결과 | 설명 |
|---|---:|---|
| 모든 차주 데이터 키는 `borrower_id` | 준수 | 차주 프로필, 시계열, 포트폴리오, 동의, 로그, 개입 이력에 연결 키 사용 |
| 시계열 데이터는 `as_of_month` 필수 | 준수 | `heroes_timeseries.csv`, `financial_timeseries.csv`, `external_signals.csv`, `market_comparison.csv`에 포함 |
| 지역은 전북·전남 | 준수 | 차주 데이터는 전북/전남 범위로 생성 |
| 업종은 음식점 9종 | 준수 | 한식, 중식, 일식, 양식, 패스트푸드, 분식, 커피음료, 치킨, 호프간이주점 범위 |
| 히어로 5명 A~D 분포 | 준수 | A 1명, B 1명, C 1명, D 2명 |
| 박진철 D등급 위기→개입→회복 | 준수 | 월매출·평잔 하락 후 회복, 고정비 미납 완화 |
| 리뷰 텍스트/감성/리뷰수 금지 | 준수 | 생성하지 않음 |
| 연락문구 금지 | 준수 | 생성하지 않음 |
| SHAP 금지 | 준수 | 생성하지 않음 |
| 점수 생성 금지 | 주의 필요 | 실제 점수는 만들지 않았지만 E6 데모용 `demo_*` 점수 존재. 이재용 산출 후 병합 전 임시값임 |
| 상품 한도/금리/자격 추정 금지 | 준수 | 확인 불가 값은 `TODO: 확인 필요` 또는 검증 상태로 남김 |
| D등급 일반 신규대출 자동권유 차단 | 준수 | `triage_policy.blocked_triage`에 D 차단 반영 |
| 한국어 UTF-8 | 준수 | Python UTF-8로 생성/수정 |
| main 직접 push 금지 | 준수 | git 저장소가 아니며 commit/push 수행하지 않음 |

## 3. 오늘 만든 데이터셋

### 3-1. 차주 데이터

| 파일 | 행 수 | 용도 | 주요 협업자 |
|---|---:|---|---|
| `data/borrowers/heroes_profile.csv` | 5 | 히어로 차주 5명 기본 프로필 | 안치수, 이재용 |
| `data/borrowers/heroes_timeseries.csv` | 60 | 히어로 5명 x 최근 12개월 x 23개 변수 | 이재용 |
| `data/borrowers/portfolio_dummy.csv` | 100 | E1/E2 포트폴리오 배경 차주 | 이재용, 안치수 |

히어로 차주:

| borrower_id | 대표자 | 매장명 | 지역 | 업종 | 데모 등급 | RM | 시나리오 |
|---|---|---|---|---|---|---|---|
| B-HERO-001 | 박진철 | 정읍 한식당 | 전북 정읍 | 한식 | D | 최연준 | 코로나 시기 개업 후 버팀, 최근 현금흐름 악화 후 개입·회복 |
| B-HERO-002 | 김민서 | 군산 카페온 | 전북 군산 | 커피음료 | C | 김설빈 | 업력 11개월 신생 카페, 초기 매출 둔화 |
| B-HERO-003 | 이성호 | 전주 치킨마루 | 전북 전주 | 치킨 | B | 최연준 | 프랜차이즈 치킨, 경쟁 심화 모니터링 |
| B-HERO-004 | 최은영 | 목포 분식집 | 전남 목포 | 분식 | D | 김설빈 | 팬데믹을 버틴 장기 업력, 부채 부담 |
| B-HERO-005 | 윤도현 | 여수 일식당 | 전남 여수 | 일식 | A | 최연준 | 안정 성장 |

### 3-2. 상품 데이터

| 파일 | 상품 수 | 용도 | 주요 협업자 |
|---|---:|---|---|
| `data/products.json` | 21 | 금융지원 옵션 DB, 추천 후보, RAG 원문 | 최연준, 이재용 |
| `data/products_quality_report.md` | - | 상품 DB 품질 고도화 요약 | 전 팀원 |

상품 고도화에서 추가한 필드:

| 필드 | 의미 |
|---|---|
| `source_url` | 확인에 사용한 공식 또는 준공식 출처 URL |
| `source_checked_at` | 출처 확인일 |
| `verification_status` | 검증 상태 |
| `quality_flags` | 추천 시 주의할 점 |
| `recommendation_guardrail` | 추천 에이전트가 지켜야 할 안전 문구 |

검증 상태 종류:

| 상태 | 의미 |
|---|---|
| `verified_core_terms` | 핵심 대상/조건/한도 일부를 공식 출처로 확인 |
| `verified_2026_restartup_notice` | 2026년 희망리턴패키지 공고 확인 |
| `verified_detail_from_policy_guide_pdf` | 정책 안내 PDF에서 세부 조건 확인 |
| `verified_program_family_needs_product_notice` | 상품군은 공식 확인, 개별 월별 공고 확인 필요 |
| `needs_official_detail_check` | 공식 세부 조건 추가 확인 필요 |
| `needs_jbbank_current_product_notice` | 전북은행 최신 상품설명서 확인 필요 |
| `inactive_or_current_operation_unverified` | 현재 시행 여부 불명확, 고객 자동추천 금지 |
| `legacy_program_reference` | 기존 제도 참고용. 현행 적용은 119Plus 기준 확인 필요 |

중요한 상품 정책:

- 일반 신규대출성 상품은 D등급 차주에게 자동권유하지 않는다.
- D등급에는 채무조정, 재기지원, 비부채 지원을 우선 노출한다.
- `일자리안정자금`은 2026년 공식 시행 여부를 확인하지 못했으므로 고객 자동추천에서 차단했다.
- 전북 시군 이차보전 상품은 전북 전체 공통으로 오인하지 않도록 무주군 예시 기준으로 표시했다.

### 3-3. 거버넌스 데이터

| 파일 | 행 수 | 용도 | 주요 협업자 |
|---|---:|---|---|
| `data/governance/consents.csv` | 120 | 차주별 필수 7 + 선택 1 동의 상태 | 최연준, 안치수 |
| `data/governance/audit_log.csv` | 48 | 누가·언제·왜 조회/개입했는지 감사로그 | 최연준, 안치수 |

주의:

- 동의 항목명은 고객앱 와이어프레임 기준으로 확정 반영했다.
- 필수 7개: 서비스 이용약관, 개인정보 수집·이용, 신용정보·여신정보 활용, 사업자·매장정보 활용, 운영·매출 데이터 활용, 상권·공공 데이터 분석, 외부 운영 신호 활용
- 선택 1개: 혜택·마케팅 알림 수신
- 필수 동의 철회는 단순 OFF가 아니라 서비스 이용 중단 플로우로 처리한다.

### 3-4. 화면 보조 더미

| 파일 | 행 수 | 용도 | 화면 |
|---|---:|---|---|
| `data/supporting/financial_timeseries.csv` | 60 | 매출·원가·순익 월별 시계열 | C2 |
| `data/supporting/market_comparison.csv` | 5 | 우리 가게 vs 상권 평균 비교 | C2, E3 |
| `data/supporting/external_signals.csv` | 60 | 별점 하락 숫자, 알바공고 빈도 | C2, C5 |
| `data/interventions/intervention_cases.csv` | 5 | 개입 케이스와 결과 | E6, E4-3 |
| `data/portfolio/portfolio_summary.json` | 1 | 포트폴리오 등급분포·지역·업종·KPI | E1 |

주의:

- `external_signals.csv`에는 리뷰 텍스트가 없다.
- `delivery_rating_drop_mag`는 배달앱 별점 하락 폭 숫자만 의미한다.
- `intervention_cases.csv`의 `demo_*` 점수는 실제 모델 점수가 아니다.

## 4. 협업자가 꼭 알아야 할 연결 관계

| 협업자 | 봐야 할 파일 | 필요한 작업 |
|---|---|---|
| 이재용 | `heroes_timeseries.csv`, `portfolio_dummy.csv`, `intervention_cases.csv` | 실제 score/triage/SHAP 산출 후 병합 |
| 최연준 | `products.json`, `consents.csv`, `audit_log.csv` | 추천 엔진, GovernanceService와 필드명 연결 |
| 안치수 | `heroes_profile.csv`, `portfolio_dummy.csv`, 화면 보조 더미 | E1/E2/E3/E6 화면 데이터 연결 |
| 김민기 | 히어로 프로필, 시계열, 개입 케이스 | 데모 영상 시나리오 구성 |
| 김설빈 | 전체 `data/` | 데이터 설명, 공식 출처 보강, 팀원 요청 대응 |

## 5. 공식 출처와 반영 내용

| 출처 | URL | 반영한 내용 |
|---|---|---|
| 소상공인정책자금 | https://ols.semas.or.kr/ols/man/SMAN010M/page.do | 정책자금 신청 채널, 대환대출 접수기간, 월별 공고 확인 필요성 |
| 중소벤처기업부 2026 소상공인 지원사업·융자 통합 공고 보도자료 | https://www.mss.go.kr/site/chungbuk/ex/bbs/View.do?bcIdx=1064402&cbIdx=180 | 2026년 소상공인 정책자금 체계와 지원 방향 |
| 은행권 소상공인 금융지원 | https://www.korea.kr/news/policyNewsView.do?newsId=148941457 | 소상공인119Plus, 햇살론119 핵심 조건 |
| 금융위원회 은행권 소상공인 금융지원 방안 | https://www.fsc.go.kr/no010101/83694?curPage=59&srchBeginDt=&srchCtgry=&srchEndDt=&srchKey=&srchText= | 119Plus, 햇살론119 대상·한도·금리·보증비율 |
| 희망리턴패키지 2026 재기사업화 공고 | https://www.sbiz.or.kr/nhrp/pblanc/pblancView.do?cMenuNo=101504&directCall=Y&pMenuNo=101500&pblancNo=BB00000516 | 희망리턴패키지 재기사업화 신청기간과 대상 |
| 희망리턴패키지 사업 소개 | https://www.sbiz.or.kr/nhrp/intro/bizIntroduce.do | 재기 사업화, 점포철거, 폐업·재기 지원 성격 |
| 두루누리 사회보험료 지원 | https://insurancesupport.or.kr/durunuri/intro.php | 10인 미만, 월평균보수 270만원 미만, 80% 지원, 최대 36개월 |
| 전북신용보증재단 | https://www.jbcredit.or.kr/site/main.do | 전북신보 희망채움 특례보증 핵심 조건 |
| 기업마당 무주군 특례보증·이차보전 | https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000117495 | 전북 시군 이차보전 예시 조건 |
| 기업마당 전북 온라인 판로 지원 | https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000122385 | 전북 온라인 판로·상세페이지 제작 지원 |
| 전북은행 소상공인정책자금 안내 PDF | https://m.jbbank.co.kr/img/etc/down_semas_info.pdf | 재도전특별자금 세부 조건 일부 |

## 6. 품질 고도화에서 실제 반영한 내용

| 항목 | 반영 전 | 반영 후 |
|---|---|---|
| 출처 관리 | 상품별 출처명 중심 | `source_url`, `source_checked_at` 추가 |
| 검증 상태 | 구분 없음 | `verification_status`로 검증 수준 표시 |
| 추천 주의사항 | 일부 문구만 존재 | `quality_flags`, `recommendation_guardrail` 추가 |
| 일자리안정자금 | 일반 지원상품처럼 남아 있음 | 시행 여부 미확인으로 고객 자동추천 차단 |
| 전북 이차보전 | 전북 전체처럼 보일 위험 | 무주군 예시 기준으로 명확화 |
| D등급 상품 | D등급 지원상품 포함 | D등급 노출 상품 8개 유지, 신규대출 D 차단 검증 |
| TODO | 123개 | 84개 |

## 7. 검증 결과

검증 명령:

```bash
python3 work/validate_products_quality.py
```

결과 요약:

| 항목 | 결과 |
|---|---|
| JSON 상품 수 | OK, 21개 |
| 중복 product_id | 없음 |
| 기존 필수 필드 누락 | 없음 |
| 품질 필드 누락 | 없음 |
| 일반 신규대출 D 차단 | OK |
| D등급 노출 상품 | 8개 |
| 핵심상품 verified | OK |
| 일자리안정자금 고객 자동추천 차단 | OK |
| TODO 잔여 | 84개 |

실행 환경 주의:

- 사용자 지침은 `uv run python`이지만, 현재 작업 환경에 `uv`가 없어 `python3`로 검증했다.
- 현재 `python3`는 3.14.5였다.
- 팀 저장소 환경에서는 `uv + Python 3.11`로 재검증해야 한다.

## 8. 남은 TODO와 리스크

| TODO | 이유 | 담당/협업 |
|---|---|---|
| 소진공 정책자금 세부 금리·한도·접수기간 | 월별/자금별 최신 공고 확인 필요 | 김설빈, 이재용 |
| 전북은행 개별 상품 URL/상품설명서 | 공식 최신 상품설명서 확인 필요 | 최연준, 김설빈 |
| 새출발기금 세부 대상채무·감면조건 | 공식 최신 신청 조건 확인 필요 | 김설빈 |
| `일자리안정자금` 유지 여부 | 2026년 공식 시행 여부 미확인 | 팀 합의 |
| 동의 항목명 확정 | 담당업무 문서에 항목명 미고정 | 최연준 |
| `demo_*` 점수 처리 | 실제 점수는 이재용 산출물 | 이재용 |
| 파일 경로 합의 | 구버전 문서와 업데이트 문서의 파일 경로가 일부 다름 | 전 팀 |

## 9. 팀원에게 전달할 한 줄 요약

김설빈 데이터는 데모 구동에 필요한 차주·상품·거버넌스·화면 보조 더미를 만들었고, `products.json`은 추천 안전장치와 출처 관리까지 보강했다. 단, 실제 score/SHAP은 아직 이재용 산출물로 병합 전이며, 일부 상품 조건은 공식 공고 확인 전까지 `TODO`로 유지한다.
