# 0607 RiskScore — 변경점·핸드오프·TODO (이재용 / 모델·백엔드 로직)

> 작성: 2026-06-07 · 갱신: 2026-06-07(세션2) · 범위: 미리(Miri) 조기경보 스코어 엔진 —
> **Phase 2 전체 완료**: 2-a(SHAP→위기유형) + 결합(assessment) + 2-b(자금용도 funding) + 2-c(매칭엔진 matching) + 설빈 products reconcile.
> 대상 독자: 이재용(본인) · 최연준(팀장/오케스트레이터) · 김설빈(products.json·히어로) · 화면 담당

---

## 0. 한눈에

- **이번 세션(2)에 한 것:** Phase 2-a 결합 갭을 닫고(assessment), 자금용도 매핑(funding)·결정적 매칭엔진(matching, 자격필터+triage 게이트)을 구현. 설빈 products.json(21개)을 로더 경계 정규화로 흡수. **전체 97 테스트 통과**(세션2 시점; 이후 Phase1·개입작업 추가로 **현재 125 passed/skip1** — score_logic §8·§9).
- **완성된 체인:** `score_borrower → contribs_borrower(전체 기여) → crisis_type → funding(fund_purpose) → matching(eligibility→triage_gate→§6 정렬)`. 결정적(LLM 아님).
- **헤드라인 합격기준:** 박진철(D) → 위기유형 **현금경색**, 매칭 시 **일반 신규대출 0건 + 채무조정/재기 노출**(이중 차단: blocked_triage + new_debt fail-closed).
- **남은 결정:** 설빈 products.json 수정 83건(credit_target 통제어휘·TODO값·§5 밖 eligibility 필드) + §5보다 풍부한 eligibility 스키마 채택 여부(아래 §7).

---

## 1. 프로젝트 배경 변경점 (0605 → 0607, 요약)

지역 피벗: **서울 → 전북·전남** (서울 상권분석 공개데이터를 **proxy 벤치마크**로 주입).
- `synthetic_data.py`: `SEOUL_GUS`(25) → `JEONBUK_CITIES`(14)+`JEONNAM_CITIES`(22)=36개 시군, `PROVINCE_MAP`. 인구증감률 인과 재설계.
- 벤치마크 폴백: 서울 `자치구×업종`은 서울 city일 때만 → 전북·전남은 `(area_type×업종)→업종` 폴백.
- 데이터: `synthetic_food_jeonbuk_jeonnam_proxy.csv`, `scored_jeonbuk_jeonnam_proxy.csv`.
- 성능(AUC): 3m 0.734 · 6m 0.743 · 12m 0.733 (서울 자치구 앵커링 상실로 소폭↓, 의미차 미미).
- **모델 인과구조·핵심 함수(train/score/preprocess/explain_*)는 동결.** 바뀐 건 지역 라벨 + 매출/상권 모수 주입 방식뿐.

---

## 2. 이번 세션 변경점 (Phase 2-a 위기유형)

| 파일 | 변경 | 비고 |
|---|---|---|
| `src/crisis_type.py` | **신규** | lookup(14피처→6유형) + `shap_to_crisis_type()` + `crisis_bucket_scores()` |
| `tests/test_crisis_type.py` | **신규** | 단위(결정성·경계·공백) + proxy 분포 통합 + 히어로 케이스 `@skip` |
| `src/model.py` | `local_shap_contribs()` **추가만** | 기존 함수 수정 0 (코드 동결 규칙 준수). `explain_row`의 SHAP 계산부 재사용, 자연어 변환 없이 `{피처: signed_shap}` dict 반환 |

### 2-1. 위기유형 결정규칙 스펙 (확정, 데이터설계 §4-1·§4-2 구현)

규칙:
1. 12m 로컬 SHAP의 **+기여(부실확률↑)** 피처만 추출
2. 피처→위기유형 lookup (1피처=1유형, 표 미존재 피처는 무시)
3. 유형별 |기여| 합산
4. 합 최대 1개 + 근소차 이내 2위까지(최대 2개)
5. `triage == A` 면 위기유형 미부여(`[]`)

확정 파라미터(팀 합의 2026-06-07):

| 항목 | 값 | 의미 |
|---|---|---|
| `margin` | 0.15 | 2위합 ≥ 1위합 × 0.85 이면 둘 다(복합위기) |
| `floor` | 0.02 | 버킷합 < 0.02 유형 제외(과민 방지) |
| `top_k` | 2 | 최대 위기유형 수 |
| 밀집도 2종 | **미매핑** | `same/diff_category_density` 부호 모호 → §4-1 표대로 제외 |
| `city`·범주형 | **미매핑** | 지역 차별 억제(model.SUPPRESS와 일관) |
| B/C/D 공백 | `[]` 반환 | 호출부에서 "일반 경영안정+직원검토" 폴백(환각 금지) |

피처→위기유형 매핑(14개):

| 위기유형 | 피처 |
|---|---|
| 현금경색 | `fixed_cost_arrears_count`, `avg_account_balance_10k` |
| 매출위기 | `monthly_sales_10k`, `sales_vs_area_pct`, `sales_growth_yoy_pct`, `delivery_rating_drop_flag`, `delivery_rating_drop_mag` |
| 부채과다 | `loan_balance_10k`, `loan_count`, `overdue_history_count` |
| 창업초기 | `biz_age_years` |
| 운영불안 | `hiring_post_freq_12m` |
| 입지위기 | `area_closure_rate_pct`, `population_trend_pct` |

미매핑(9): `is_franchise`, `floor_area_sqm`, `employee_count`, `same_category_density_500m`, `diff_category_density_500m`, `province`, `city`, `area_type`, `food_subtype`.

### 2-2. 검증 결과

- `uv run python -m unittest tests.test_crisis_type` → **19 통과, 1 skip(히어로)**. 회귀 `test_proxy_generation` **OK**.
- proxy 5000건 실측 분포(triage별 위기유형):
  - **A(669명): 전부 공백** ← rule5 정상
  - B(2387): 현금경색973·매출위기653·부채과다499·운영불안163·창업초기145·입지위기97 (공백 54)
  - C(1505): 현금경색1067·매출위기503·부채과다193… (공백 0)
  - **D(439): 현금경색377·매출위기115·부채과다34 (공백 0)** ← 설계상 D 주유형=현금경색·매출위기 재현
- 복합위기 포착 예: `구례군/양식 s12=0.67 → [매출위기, 현금경색]`(0.549/0.549).

---

## 2bis. 세션2 변경점 (결합 + 자금용도 + 매칭엔진 + products reconcile)

| 파일 | 변경 | 비고 |
|---|---|---|
| `src/score_service.py` | `contribs_borrower()` **추가만** | 차주 전체 로컬 SHAP 기여(`model.local_shap_contribs`) 노출. top-N 아님(합산 왜곡 방지). 기존 메서드 무수정 |
| `src/assessment.py` | **신규** | `RiskAssessment`(②계약+`crisis_type`) + `assess_borrower()`/`assess_dataframe()`. **결합 갭 #1을 닫는 오케스트레이터 어댑터** |
| `src/funding.py` | **신규** | 위기유형→`fund_purpose` 매핑(§6). `fund_purposes_for`/`product_types_for`/`funding_plan` + 폴백 |
| `src/matching.py` | **신규** | **결정적 매칭엔진**: `eligibility_filter`(§5)+`triage_gate`(§5-1)+`rank_candidates`(§6)+`match_for_borrower` |
| `src/products.py` | 설빈 확장필드 15개 흡수 + `validate_products` 분리 | 스키마는 canonical-strict 유지(`'운전자금'` 직접입력 여전히 거부) |
| `src/products_adapter.py` | **신규** | 설빈 products.json→canonical 정규화(어휘맵·TODO→기본값·credit_target→무관·§5밖 필드 드롭) + 피드백 리포트 |
| `tests/` | `test_assessment`·`test_funding`·`test_matching`·`test_products_adapter` 신규 | 신규 합계 +59, **전체 97 통과(skip 1)** |
| (참고) `src/borrower_adapter.py` | 타 세션 산출, 본 세션은 **사용만** | 설빈 히어로 CSV 라벨(골목→골목상권)·`closure_rate_pct` 리네임 흡수 |

### 2bis-1. 결합 갭 해결 (assessment) — B안

② `ScoreService`는 점수만(계약 순수성 유지), 위기유형 결합은 **오케스트레이터 레이어 어댑터**가 담당(아키텍처 §7-1과 정합).
```
assess_borrower(service, borrower_id):
  rs       = service.score_borrower(id)        # 점수+triage (DataUnavailable 전파)
  contribs = service.contribs_borrower(id)     # 전체 기여(top-N 금지)
  crisis   = crisis_type.shap_to_crisis_type(contribs, rs.triage)
  → RiskAssessment(점수 + triage + crisis_type + shap_top_n)
```
- 검증: 어댑터 출력 `crisis_type` == 직접 계산과 일치, A→[], 미상→DataUnavailable 전파, 배치==단건.

### 2bis-2. 위기유형 → 자금용도 (funding, §6)

`CRISIS_TO_FUND_PURPOSE`(canonical 7종): 현금경색=운전 / 매출위기=운전+비금융 / 부채과다=대환 / 창업초기=창업+시설 / 운영불안=고용 / 입지위기=사업전환+시설.
- 빈 위기유형(A·공백) → `[]` → `funding_plan`이 `FALLBACK_FUND_PURPOSE=["운전"]`로 폴백(`is_fallback=True`).
- 어휘는 `products.FundPurpose` enum과 테스트로 강제 일치.

### 2bis-3. 결정적 매칭엔진 (matching, §5·§5-1·§6)

`match_for_borrower` = **eligibility_filter → triage_gate → rank_candidates** 순서 고정.
- 자격필터(§5): industry·region(전북↔전라북도 alias)·연매출(월×12)·업력(×12개월)·현재연체·credit_target(저신용전용). 미상=통과(과도배제 방지). target_business는 피처 부재로 미적용(TODO).
- triage 게이트(§5-1): `blocked_triage` 차단 + **안전규칙(fail-closed): D등급 + `new_debt` 무조건 차단**(설빈이 정책 빠뜨려도 D 일반 신규대출 자동권유 금지). audience: customer=`customer_visible_triage`만 / employee=차단 외 전부.
- §6 정렬: `fund_purpose` 일치 우선 → `product_type` 힌트 → product_id(결정성).

### 2bis-4. 설빈 products.json reconcile (21개)

설빈이 20+ 목표로 채웠으나 합의 스키마와 충돌 → **로더 경계에서 정규화로 흡수**(borrower_adapter와 동일 철학, 원본 json 불변):
- fund_purpose 18종 서술형 → canonical 7종 (운전자금→운전, 채무조정/상환부담완화→대환, 재기/폐업→사업전환 등).
- 숫자/bool TODO sentinel → 키 제거(기본값). 잘못된 `credit_target`(위기대응 등) → `무관`. §5 밖 eligibility 필드 ~19종 → 드롭.
- 결과: **21개 전부 로드, fund_purpose 100% canonical, new_debt 3개 모두 D차단**. 흡수 이슈 83건은 설빈 피드백으로 수집(§7).

---

## 3. 알아둬야 할 점 — 위기유형 핸드오프 아키텍처

**핵심: "API 호출"이 아니라 Pydantic AI 에이전트 오케스트레이션의 in-process 함수/도구 전달.**

흐름(`AI에이전트아키텍처_미리.md` §6 시퀀스 · §7 RAG 그래프):
```
② ScoreService ──score+SHAP──▶ ① 오케스트레이터
                                 └─ SHAP→위기유형 산출(결정적)  ← crisis_type.shap_to_crisis_type
                                 └─ triage+위기유형을 deps/프롬프트로 ⑥에 위임
⑥ 매칭 LLM ──위기유형→자금용도(§6)→RAG→Top2~3──▶ ⑧ 검증 ──▶ 지원카드(C3 고객/E4 직원)
```
- §5-2: ② = `ScoreService` 계약, `@orchestrator.tool`로 등록(함수 인터페이스, 외부 API 아님).
- §5-3: `recommend_funding` 도구가 `recommend_agent.run("...triage와 위기유형에 맞는...", deps=ctx.deps)`로 **함수 위임**. 위기유형은 프롬프트·deps로 전달.
- §7-1 책임표: **"위기유형 결정 / 결정적 / 코드(SHAP lookup)"** = 본 작업.
- 소비자: ⑥ 매칭 엔진(위기유형→fund_purpose 매핑) + 화면 E2/E3/E4. 단 고객 대면은 ⑨ 정보차단벽으로 원시 점수·불이익·D등급 신규대출 권유 **차단**.

**외부 노출 계약은 미구현(데이터설계 §9-1):** prototype CSV는 있으나 *"추천/화면 연동용 `borrower_id`·`as_of_month`·월별 시계열·DB/API 계약 필요"* = 선행 미구현 항목. 매칭 엔진은 항상 `products.json`만 읽음(기업마당 API는 그 파일을 채우는 백엔드 작업).

### 위기유형 → 자금용도 매핑 (§6 — `funding.py`로 구현 완료, 참고용 원표)

| 위기유형 | fund_purpose | 우선 상품유형 |
|---|---|---|
| 현금경색 | 운전자금 | 정책융자·보증부 운전 |
| 매출위기 | 운전자금 + 비금융 | 경영안정 + 컨설팅·마케팅 |
| 부채과다 | 대환/저금리 | 대환·채무조정 |
| 창업초기 | 창업·시설 | 창업자금 |
| 운영불안 | 고용/인건비 | 고용지원 |
| 입지위기 | 사업전환/시설 | 전환·재기 |

---

## 4. 고쳐야 할 점 / 결합 갭

1. ✅ **[해결] 위기유형이 ScoreService에 미연결** — `assessment.assess_borrower`(B안 어댑터)로 닫음. `score_service`는 무수정, `contribs_borrower`만 추가. 결합점이 코드 계약(`RiskAssessment`)으로 박힘.
2. ✅ **[규칙 강제] `ShapTopN`(top-N)으로 위기유형 산출 금지** — `contribs_borrower`가 **전체 기여**만 노출하고 `assess_borrower`가 그것만 쓰도록 결선. 테스트로 top-N≠전체 가드.
3. ✅ **[해결] 소유권** — `score_service.py`는 확정본 존재(무수정), `products.py`/`matching.py`/`funding.py`/`products_adapter.py`는 본 세션에서 완성. products.json **내용**은 설빈.
4. **밀집도 미매핑은 잠정.** 합성 SHAP에서 밀집도 기여 작아 실익 적지만, 실데이터 전환 시 `diff_category_density→매출위기` 등 재검토 여지.
5. **자격필터 미적용 룰(TODO).** `target_business`(사업자구분)는 차주 피처에 없어 미적용. `requires_no_current_overdue`/`credit_target 저신용전용`은 현재 `overdue_history_count>0`을 저신용 프록시로 사용(실데이터의 '현재연체' 필드로 교체 필요).

---

## 5. TODO (우선순위)

- [x] **(P1) 위기유형 핸드오프 코드화** — B안으로 완료(`assessment.assess_borrower`, score_service 무수정 + `contribs_borrower`).
- [x] **(P1) 위기유형 → fund_purpose 매핑 코드화 (§6)** — `funding.py` 완료.
- [x] **(P2) 자격필터 + triage 정책 게이트(§5·§5-1)** — `matching.py` 완료. D등급 일반 신규대출 차단(이중) 테스트 포함.
- [ ] (P1.5) **설빈 products.json 수정 반영** — §7 83건(credit_target·TODO값·§5밖 필드). 현재 어댑터가 임시 흡수 중이라 동작은 하나 원본 정합 필요.
- [ ] (P2) 외부 DB/API 계약 정의 — `borrower_id`·`as_of_month` 키로 score+SHAP+위기유형 저장/서빙 스키마(데이터설계 §9-1).
- [ ] (P2) 오케스트레이터 단일 진입점 `recommend_for_borrower`(assess→funding→matching 묶음) — 최연준 ⑥ 위임/LLM Top2~3 압축과 연결.
- [~] (P3) 히어로 통합테스트 — 박진철=`B-HERO-001`(현금경색) 도착·연결 확인됨. `HeroCaseIntegrationTest`(crisis_type) `@skip` 해제는 잔여.
- [ ] (P3) §5보다 풍부한 eligibility 스키마(설빈 19필드) 채택 여부 팀 결정(§7).
- [ ] (P3) 밀집도 2종 매핑·`margin`/`floor` 데모 후 튜닝.

---

## 6. 참조

- 코드(스코어·설명): `src/model.py:local_shap_contribs`, `src/crisis_type.py`, `src/score_service.py:contribs_borrower`
- 코드(결합·매칭): `src/assessment.py`, `src/funding.py`, `src/matching.py`, `src/products.py`, `src/products_adapter.py` (+ 타 세션 `src/borrower_adapter.py`)
- 테스트: `tests/test_{crisis_type,assessment,funding,matching,products_adapter,products,score_service}.py` (세션2 시점 97 · 현재 125 passed/skip1)
- 설계: `데이터설계_정책자금대출추천_미리.md` §4(위기유형)·§5(자격필터)·§6(자금용도)·§9(미구현)
- 아키텍처: `AI에이전트아키텍처_미리.md` §5-2(ScoreService 계약)·§5-3(⑥ 위임)·§6(호출흐름)·§7(매칭 RAG)
- 담당/규칙: `task/이재용-담당업무.md`, `task/이재용-AI명령프롬프트.md`, `task/김설빈-담당업무.md`

---

## 7. 설빈 products.json 피드백 (83건, 정규화로 임시 흡수)

`products_adapter`가 로드되도록 흡수했으나 **원본 수정 필요**(원본 json은 불변, Product 객체만 정규화):

| 분류 | 건수 | 임시 조치 | 설빈 수정 방향 |
|---|---|---|---|
| `credit_target` 통제어휘 위반 | 11 | `무관`으로 강제 | `일반/저신용전용/무관`. **구제상품(새출발·119·대환)은 `저신용전용`** — 지금 무관 처리로 의미 손실 |
| 숫자/bool TODO sentinel | ~50 | 키 제거(기본값) | 실제 한도·금리·매출상한·업력·연체요건 입력 또는 `null` |
| §5 밖 eligibility 필드 ~19종 | 19 | **드롭**(원본 보존) | min_credit_score·max_total_assets·industry_exclude 등 → 스키마 채택 여부 **팀 결정** |
| `interest_rate_pct=null` | 5 | `""` | 금리 문구/확인 |

> 추출 방법: `products_adapter.load_normalized(path, report)` 의 `report` 리스트에 (product_id, 메시지) 전체 누적.
