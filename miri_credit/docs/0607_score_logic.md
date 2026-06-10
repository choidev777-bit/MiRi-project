# 0607 — Score Logic 작업 기록 (이재용 / 모델·백엔드)

> 대상: `miri_credit/` (0607 proxy 버전)
> 범위: A-1 ScoreService + 영속화, products.json 스키마 확정, SHAP→위기유형 연계, 방어 가드
>      (세션 후속) §4 #4·#5·#7 해결 + 김설빈 0607 데이터 정합 어댑터(`borrower_adapter`)
>      (A-3 후속, §7) 결정적 매칭엔진 완성 — `crisis_type`+`funding`+`matching`+`assessment` + 실데이터 전처리 P0 골격 + products 어댑터
>      (Phase 1, §8) SYS-12 월별 시계열 스코어링 — `build_scores.py` → `data/scores.csv`·`data/shap_topn.jsonl`
>      (작업1-2·작업3, §9) 개입 전후 실점수 병합(`merge_intervention_scores`) + 분기 추적(`build_intervention_tracking`) — demo_* 소거
> 테스트: `uv run python -m unittest discover -s tests` → **125 passed (skip 1)** (§9 개입 병합·추적 포함)

---

## 1. 변경점 (What changed)

### 신규 파일
| 파일 | 역할 |
|------|------|
| `src/persist.py` | 모델 영속화. `save_artifacts()` = Booster `save_model()` 텍스트 ×15 + `joblib`(encoders+meta) + `manifest.json` / `load_artifacts()` = `model.score`/`explain` 호환 result 복원 |
| `src/score_service.py` | `ScoreService` (load_model/score_dataframe/score_borrower/explain_borrower) + Pydantic 계약 `RiskScore`·`ShapTopN`·`DataUnavailable` + 입력 방어 가드 |
| `src/build_artifacts.py` | 배치 CLI: `load_dataset → train → save_artifacts` (하이브리드의 배치 측) |
| `src/products.py` | `products.json` 스키마 계약 `Product`·`Eligibility`·`TriagePolicy` + `load_products()` 검증 로더 |
| `src/crisis_type.py` | SHAP→위기유형 6종 결정규칙 (순수 함수, 의존성 0) |
| `src/borrower_adapter.py` ⭐ | (세션 후속) 김설빈 차주 데이터 표기→학습어휘 정규화 어댑터 (leaf). `closure_rate_pct`→`area_closure_rate_pct` 리네임 + area_type/food_subtype 값 1:1 매핑 |
| `src/funding.py` | (A-3 §7) 위기유형→자금용도(`fund_purpose`) 매핑 (Phase 2-b, 결정적 룰, leaf). 위기유형 [] → 호출부 `FALLBACK_FUND_PURPOSE`('일반 경영안정') 폴백 |
| `src/matching.py` ⭐ | (A-3 §7) 결정적 매칭엔진 (Phase 2-c §5·§5-1·§6): `eligibility_filter`→`triage_gate`(**D등급 일반 신규대출 차단, fail-closed**)→§6 `fund_purpose` 정렬. 전부 룰(LLM 아님) |
| `src/assessment.py` | (A-3 §7) `RiskAssessment` 오케스트레이터 — ScoreService 점수 + crisis_type(전체 SHAP 기여) 결합점. `crisis_type_borrower` 배선의 실구현(A안 대체) |
| `src/preprocess_raw.py` | (A-3 §7) 실데이터 raw→피처 23개 변환 레이어 **P0 골격**. 누수방지(`_window`)·결측=신호·train-serve 정합 강제. ⚠️ connector(실데이터 I/O)는 미구현 |
| `src/products_adapter.py` | (A-3 §7) 김설빈 products.json(서술형) → canonical 정규화 (로더 경계, `borrower_adapter`와 동일 철학). `products.py`는 canonical-strict 유지 |
| `miri_credit/data/products.json` | 샘플 3종(일반융자 C·채무조정 D·은행대출) — 매칭엔진 자격필터 fixture. (설빈 원천 `data/products.json`은 21개, riskscore §2bis-4 — 동명 다른 파일) |
| `tests/test_score_service.py` | ScoreService·영속화 회귀 (단건=배치, 라운드트립, 가드 등) |
| `tests/test_products.py` | products 스키마 검증 |
| `tests/test_crisis_type.py` | 위기유형 룰 단위·분포 통합 |
| `tests/test_borrower_adapter.py` | (세션 후속) 어댑터 회귀 — 어댑트 전 실패/후 정상, 미지 0%, 멱등, 원본 불변 |
| `tests/test_funding.py`·`test_matching.py`·`test_assessment.py`·`test_preprocess_raw.py`·`test_products_adapter.py` | (A-3 §7) 매칭엔진·전처리·어댑터 회귀 |
| `src/build_scores.py` ⭐ | (Phase 1 §8) SYS-12 시계열 스코어링 배치. `build_scores`/`dedup_by_key` + CLI → `data/scores.csv`·`data/shap_topn.jsonl` |
| `tests/test_build_scores.py` | (Phase 1 §8) 출력계약·행정합·결정성·dedup·시계열 반영 회귀(6건) |
| `src/merge_intervention_scores.py` | (작업1-2 §9) `scores.csv` 룩업 → `intervention_cases.csv`의 demo_* → 개입 전후 실점수 교체(before=개입직전달/after=최신달/delta) + `score_merge_status=merged`. utf-8-sig 기록 |
| `src/build_intervention_tracking.py` | (작업3 §9) `scores.csv`+개입 → 개입 후 분기 추적 → `data/intervention_tracking.csv`(baseline·months_since·quarter·Δ). SYS-21 임계는 미정의(명세서 단독 소유) |
| `tests/test_merge_intervention_scores.py`·`test_build_intervention_tracking.py` | (§9) 개입 병합·분기추적 회귀 |

### 기존 파일 수정
| 파일 | 변경 |
|------|------|
| `src/model.py` | `local_shap_contribs()` **추가만** (행별 부호 유지 SHAP dict). 기존 함수·모델 로직 **무수정**(동결 원칙 준수) |
| `pyproject.toml` | `joblib>=1.5.0` 명시 추가(직접 import) |
| `.gitignore` | `artifacts/` 제외(빌드 산출물, 재생성 가능) |
| `src/score_service.py` | (세션 후속) #4·#5 방어가드 — `_lookup` 시간정렬, `_warn_unseen_categories`. 점수 로직 무수정 |
| `src/persist.py` | (세션 후속) #7 — `load_artifacts`가 manifest `metrics`를 `result["metrics"]`로 노출 + 가드 docstring |

### 삭제 (0605 서울 도메인 잔재, 참조 0건)
- `data/raw/synthetic_food_seoul.csv`
- `data/processed/scored_seoul.csv`

---

## 2. 알아둘 점 (Key facts / 설계 결정)

### 인코더 버그 — 이미 해결됨
- `preprocess(df, encoders)`가 추론 시 학습 인코더로 **transform만**(fit 안 함). 단일 차주 추론도 매핑 일관. `test_single_equals_batch`로 회귀 고정. → "추론 때 fit_transform" 버그는 코드상 없음.

### 영속화 = `save_model()` 텍스트 + `joblib`
- Booster는 텍스트(.txt): 사람이 읽음·버전 안정·감사. 인코더/메타는 joblib(sklearn 표준).
- ⚠️ **로드한 result는 추론 전용**: `models`만 있고 `auc`/`oof` 없음. 성능 지표는 `manifest.json`에서 읽을 것.
- joblib/pickle은 로드 시 코드실행 위험 → **우리가 만든 아티팩트만** 로드(외부 입력 금지).

### 서빙 구조 = 하이브리드
- 배치(`build_artifacts`)가 대량 사전계산 → 대시보드는 산출물 조회. ScoreService는 단건/what-if 실시간.
- `ScoreService`는 모델을 **기동 시 1회 load_model**로 메모리 상주(요청마다 로드 금지).

### ScoreService 계약
- `score_borrower(id)`/`explain_borrower(id)`는 **feature_store(DataFrame) 주입 전제**. 키 = `borrower_id`, 시계열 = `as_of_month`(최신 행 선택).
- 반환: 정상 `RiskScore`/`ShapTopN`, 데이터 문제 `DataUnavailable`, 호출자 버그(잘못된 horizon) `ValueError`.
- SHAP 설명 기본 = 12개월 모델(`PRIMARY_HORIZON`).

### products.json 스키마 (소유: 이재용 / 내용: 김설빈)
- **enum 강제(로직 필드)**: `product_type`, `debt_category`, `fund_purpose`, `credit_target`, `triage(A~D)`.
- **자유 문자열**: `source`, `region_allow`, `industry_allow`, `keywords`, `*_text_raw`.
- `extra="forbid"` — 정의 안 된 키 거부(오타·필드 누락 검출).
- `fund_purpose` **표기 통일**: 단형(`운전/시설/창업/대환/고용/사업전환/비금융`). §3 예시의 `"운전자금"`은 거부.

### crisis_type = leaf 모듈
- `shap_to_crisis_type(contribs, triage) -> list[str]`. 의존성 0 → ScoreService·SYS-12 배치·E2/E3 어디서든 재사용.
- 결정값: `margin=0.15`, `floor=0.02`, `top_k=2`. triage A면 `[]`. 미매핑 피처(city·밀집도 등)만 +기여면 `[]`(호출부 폴백).

---

## 3. 방어 가드 (이번에 고친 것)

| # | 문제 | 처리 |
|---|------|------|
| 1 | 차주는 있는데 피처 컬럼 누락/타입불일치/결측 → `KeyError` 크래시 | `_feature_issue()`로 검사 후 `DataUnavailable` 반환 |
| 2 | 중복 `product_id` 조용히 통과 → 다운스트림 dict 유실 | `load_products` 적재 시점 `ValueError` |
| 3 | 잘못된 `horizon` → `KeyError` | `explain_borrower`에서 `ValueError` 즉시 실패 |

> 원칙: **데이터 문제 = DataUnavailable(정상 응답)**, **호출자 버그 = 예외(즉시 실패)**.
> #2는 런타임(사장님 재방문)과 무관 — `product`는 카탈로그, `borrower`는 사람. 중복은 큐레이션/수집 실수.

### 3-1. 세션 후속 — §4 미해결 #4·#5·#7 해결 + 김설빈 데이터 정합

**(1) §4 리스크 3건 해결** (테스트 회귀 고정, 전체 70 passed/skip 1):

| # | 문제 | 처리 | 회귀 테스트 |
|---|------|------|-------------|
| 4 | `as_of_month` 문자열 정렬로 최신 달 오선택 (`"2026-2">"2026-12"`) | `_lookup`이 `pd.to_datetime(format="%Y-%m")` **시간 정렬**, 파싱 실패행은 경고 후 문자열 폴백 | `test_as_of_month_unpadded_picks_latest` |
| 5 | 미지 범주값 조용히 `-1` → 점수 왜곡 무경고 | `_warn_unseen_categories`가 store 적재 시 미지 비율·예시 1회 경고(막지 않고 가시화) | `test_unseen_category_warns` |
| 7 | 로드본 result에 `auc` 없어 접근 시 KeyError | `load_artifacts`가 `result["metrics"]`(=manifest)로 성능지표 노출, docstring에 "지표는 metrics에서" 명시 | `test_loaded_metrics_from_manifest` |

> #4의 트리거였던 김설빈 `as_of_month`는 실측 결과 **이미 0패딩**(`2025-07`)이라 현재 안전. 방어코드는 이중 안전망.

**(2) 김설빈 0607 데이터(`data/borrowers/`) ↔ 모델 스키마 정합 진단**

`heroes_timeseries.csv`(5명×12개월)·`portfolio_dummy.csv`(100명)를 ScoreService에 직접 투입 → **전원 DataUnavailable**(점수 0건). 원인은 전부 **표기 차이**(모델/데이터 어느 쪽도 틀리지 않음):

| 불일치 | 모델 학습어휘 | 김설빈 CSV | 영향 |
|--------|--------------|-----------|------|
| 컬럼명 | `area_closure_rate_pct` | `closure_rate_pct` | 🔴 컬럼 누락 → 전원 실패 |
| area_type | `골목상권/관광특구/발달상권/전통시장` | `골목/관광/발달/전통` | 🔴 100% 미지 → `-1`, 신호 소실 |
| food_subtype | `한식음식점/커피-음료/…` | `한식/커피음료/…` | 🔴 100% 미지 → `-1`, 신호 소실 |

정상 일치: 키(`borrower_id`/`as_of_month`)·`as_of_month` 0패딩·`province`·`city`(36개 시군 전부 어휘 내)·수치피처 18개·여분 메타컬럼(`business_name`·`rm_id`·`prev_*` 등은 무해, `score`가 FEATURE_COLS만 선택).

**해결 = 입력 경계 어댑터** (`borrower_adapter.adapt_frame`). 모델/인코더 **무수정(동결 유지)**, 재학습 불필요:
> 범주값은 코드 상수가 아니라 **합성 학습데이터에서 fit된 인코더 어휘**라 코드로 못 바꾼다.
> 재학습 경로는 합성데이터 재생성 + 서울 벤치마크 조인 + artifacts 갱신까지 번져 동결 원칙 위반·회귀 위험.
> 어댑터는 화면 라벨↔학습어휘를 경계에서 1:1 매핑하는 최소 변경.

실증(`artifacts/model_latest` 실모델): 어댑트 후 5명 전원 정상 점수 —
`B-HERO-001:C/0.456` `002:C/0.430` `003:A/0.128` `004:C/0.646(3~6개월)` `005:A/0.107`.

> ⚠️ **별도 관찰(범위 밖)**: 모델 triage가 데모 등급(`intended_triage`)과 불일치 — 박진철·최은영은 데모 **D**인데 모델 **C**. 박진철은 "위기→개입→회복" 시나리오라 최신월=회복 후면 C가 타당할 수 있음. handoff의 `demo_*` 점수 병합 이슈와 직결 → 김설빈·안치수와 데모 표기 합의 필요(스키마 문제 아님).

---

## 4. 고쳐야 할 점 / 리스크 (미해결, 추후 결정)

| # | 항목 | 내용 | 트리거 |
|---|------|------|--------|
| ~~4~~ | ~~`as_of_month` 정렬~~ | ✅ **해결(§3-1, 이 세션)** — `_lookup` 시간정렬 + 경고 폴백 | — |
| ~~5~~ | ~~미지 city → 조용한 `-1`~~ | ✅ **해결(§3-1, 이 세션)** — `_warn_unseen_categories` 경고 | — |
| ~~6~~ | ~~코히어런스 caveat~~ | ✅ **해결(§11, 2026-06-08)** — `local_shap_contribs`를 5-fold 평균 SHAP으로 보강. fold-0 단독 대비 위기유형 불일치 13.5%→0%. score·crisis 동일 앙상블 정합 | — |
| ~~7~~ | ~~로드 result에 auc 없음~~ | ✅ **해결(§3-1, 이 세션)** — `result["metrics"]` 노출 + 가드 | — |
| ~~8~~ | ~~SHAP 버전 취약~~ | ✅ **해결(§12, 2026-06-08)** — 0.52 격리검증: 반환형은 3D가 아니라 **2D ndarray(class1, 가법성 확인)**라 코드 안 깨짐. `_normalize_binary_shap` 헬퍼로 list/2D/3D 통일 + 0.52 격리 스모크 통과 | — |
| 9 | `recommended_triage: []` 통과 | 의미 없는 정책 허용 | `min_length=1` 강제 검토 |
| ~~—~~ | ~~`seoul_benchmark_gu.csv` 죽은 경로~~ | ✅ **문서 정정(2026-06-08)**: proxy(전북·전남)선 자치구 매칭 항상 미스→area_type 폴백 = gu 벤치마크 실효 미사용. CLAUDE.md/사용법.md 표기를 "서울 city 전용·proxy 미사용"으로 정정. 코드(폴백)는 정상이라 무수정 | — |

---

## 5. TODO (다음 작업)

### A-3 본체 ✅ 완료 (§7 후속 세션)
- [x] **자격필터 엔진** (§5): `matching.eligibility_filter` — 차주 19피처 ⋈ `Eligibility` → eligible/ineligible + 사유 + matching metadata. 미상=통과(과도배제 금지).
- [x] **triage 게이트** (§5-1): `matching.triage_gate` — **D등급 일반 신규대출 자동권유 차단(fail-closed)**.
- [x] **위기유형 → 자금용도 우선순위** (§6): `funding.py` + `matching` §6 정렬 — crisis_type 결과 → `fund_purpose`(canonical) 매핑 후 상위 정렬.
- [x] **SYS-12 저장** ✅ (§8): `build_scores.py` → `data/scores.csv`(155행) + `data/shap_topn.jsonl`. `adapt_frame` 입력 정규화 + `dedup_by_key`(히어로 중복). 박진철 위기→개입→회복 곡선 검증.

### 연계 (세션 간 합의)
- [x] `crisis_type_borrower` 배선 — A안 대신 **`assessment.RiskAssessment`(오케스트레이터 레이어)**로 구현. ScoreService.`contribs_borrower`(전체 SHAP 기여) → `crisis_type.shap_to_crisis_type` 결합점을 코드 계약으로 박음. 관심사 분리(②는 위기유형 규칙 모름).

### 검증/개선 루프 — 개입 전후 실점수 ✅ 완료 (§9)
- [x] **작업1-2** `merge_intervention_scores.py` — `intervention_cases.csv` demo_* → 개입 전후 실점수(scores.csv 룩업). E6-02 before/after 실출력 닫힘.
- [x] **작업3** `build_intervention_tracking.py` → `data/intervention_tracking.csv` — SYS-21 Δscore 실값 공급(임계는 명세서 단독 소유, 코드 미정의).

### A-5 (E6 검증뷰)
- [ ] `data/model_metrics.json`(AUC·AP·horizon별·부실률) + `data/oof_predictions.csv`(borrower_id·실제라벨·OOF예측·horizon).

### 김설빈 협의 (0607 데이터 도착 → 진단 반영, §3-1)
- [x] `as_of_month` = `YYYY-MM` 0패딩 — 김설빈 CSV 이미 준수 확인.
- [x] city 값 = 시군 어휘 내 — 36개 시군 전부 학습어휘 내 확인.
- [~] 히어로/포트폴리오 컬럼명·범주값 일치 — **불일치 3건**(컬럼명·area_type·food_subtype) → `borrower_adapter`로 흡수(어댑터 적용 시 정상). 김설빈 측 표기 통일은 선택(장기 정합).
- [ ] products.json — handoff 기준 **21개로 확장됨**(검증상태·가드레일 필드 포함). 스키마 재검증은 별도.
- [ ] `max_annual_sales_10k` 요식업 소상공인 기준 확정(샘플은 12000 가정).
- [ ] 데모 등급(`intended_triage`) vs 모델 triage 불일치 처리 합의(§3-1 별도 관찰).

---

## 6. 빠른 실행

```bash
cd miri_credit
uv run python -m unittest discover -s tests   # 전체 테스트
uv run python src/build_artifacts.py          # 학습 → artifacts/model_latest/ 생성
```

진입점:
```python
from score_service import ScoreService
svc = ScoreService.load_model("artifacts/model_latest", feature_store=borrowers_df)
svc.score_borrower("B0001")      # RiskScore | DataUnavailable
svc.explain_borrower("B0001")    # ShapTopN | DataUnavailable
svc.contribs_borrower("B0001")   # 전체 SHAP 기여 dict (위기유형 입력 전용, 절대 안 자름)

# 위기유형 + 매칭(전부 결정적 룰) — 상세 체인·스펙은 docs/0607_riskscore.md
from assessment import assess_borrower      # assess_borrower(svc, "B0001") → RiskAssessment(점수+위기유형)
from products_adapter import load_normalized
from matching import match_for_borrower     # eligibility_filter → triage_gate → rank_candidates
products = load_normalized("data/products.json")
```

---

## 7. A-3 후속 세션 — 결정적 매칭엔진 완성 (이번 최신화 반영)

§5 TODO의 **A-3 본체**(자격필터·triage 게이트·자금용도 정렬)와 연계(위기유형 배선)를 구현 완료.
모델·인코더·점수 로직은 **무수정(동결)**, 전부 추가 모듈(leaf/오케스트레이터)로 처리. 테스트 **70→109 passed (skip 1)**.

> 📎 매칭엔진(`crisis_type`·`funding`·`matching`·`assessment`·`products_adapter`)은 **병렬 riskscore 세션**의 산출이다.
> 스펙·결정값·products reconcile(83건)·핸드오프 아키텍처 **상세는 `docs/0607_riskscore.md`** — 본 절은 score_logic 관점의 교차참조 요약.
> `preprocess_raw.py`(실데이터 전처리 P0)는 riskscore 세션과 **별개 트랙**(매칭엔진 아님).
> ※ riskscore.md의 "97 통과"는 그 세션 시점값 — Phase1(§8)·개입작업(§9) 추가 후 현재 실측 **125 passed (skip 1)**.

### 구현 (전부 결정적 룰 — LLM·확률 없음, 같은 입력→같은 후보)
| 모듈 | Phase | 역할 |
|------|-------|------|
| `crisis_type.py` | 2-a (§4) | 12m 로컬 SHAP(+기여)→위기유형 6종 버킷 합산→주 유형 1~2개. `margin=0.15`/`floor=0.02`/`top_k=2`, triage A면 `[]` |
| `funding.py` | 2-b (§6) | 위기유형→`fund_purpose`(canonical) 1:N 매핑. 미부여 시 호출부 `FALLBACK_FUND_PURPOSE` 폴백 |
| `matching.py` ⭐ | 2-c (§5·§5-1·§6) | `eligibility_filter`(미상=통과)→`triage_gate`(**D 일반 신규대출 차단, fail-closed**)→§6 `fund_purpose` 정렬 |
| `assessment.py` | 오케스트레이터 | 점수+위기유형 결합점. 입력은 반드시 **전체 SHAP 기여**(`contribs_borrower`) — top-N 쓰면 버킷 합산 왜곡(riskscore §4) |
| `products_adapter.py` | 로더 경계 | 김설빈 서술형 products.json→canonical 정규화. `products.py`는 strict 유지(어댑터 통과분만 정규화) |
| `preprocess_raw.py` | P0 골격 | 실데이터 raw→23피처 변환 레이어. 누수방지(`_window`)·결측=신호·train-serve 정합. ⚠️ connector 미구현 |

### 설계 원칙 (이번 세션 유지)
- 자격필터는 **과도 배제 금지(미상=통과)**, 단 안전규칙(D 신규대출)은 **fail-closed**.
- 한도/금리/자격 값은 `products`(설빈)에서만 읽고 **지어내지 않음**(환각 금지, TODO 문자열은 어댑터가 흡수).
- 위기유형·자금용도 어휘는 `products.FundPurpose`/`ProductType`과 **같은 통제 어휘** → 매칭 join 정합.

### 남은 작업 (§5 갱신과 동일)
- ✅ **SYS-12 저장** → §8에서 완료(`build_scores.py`).
- ⬜ **A-5 E6 검증뷰**(`data/model_metrics.json`+`oof_predictions.csv`).
- ⬜ `preprocess_raw` connector(여신협회·홈택스·배달·마이데이터 API) — 데이터 접근 경로 결정 후.

---

## 8. Phase 1 — SYS-12 월별 시계열 스코어링 (이번 세션)

§3-2 / §5 SYS-12를 구현. 김설빈 차주 시계열에 모델을 적용해 화면(E3 그래프·E6 검증·E2 큐)이 읽을
점수·SHAP 산출물을 만든다. 모델·점수 로직 **무수정**, 기존 함수 wrap만. 테스트 **109→115 passed (skip 1)**.

### 산출
| 파일 | 역할 |
|------|------|
| `src/build_scores.py` ⭐ | `build_scores(svc, df)` = `assess_dataframe`(score+triage+crisis_type) + `local_shap_contribs`(전체기여→top-N 절단). `dedup_by_key`로 키 유일화. CLI 진입점 |
| `data/scores.csv` | 155행 — `borrower_id·as_of_month·score_3m/6m/12m·default_score·triage·expected_default_time·crisis_type`(`|` 직렬화) |
| `data/shap_topn.jsonl` | 155행 — `{borrower_id, as_of_month, horizon, items:[{feature, shap_value, direction, rank}]}` |
| `tests/test_build_scores.py` | 출력계약·행정합·결정성·dedup·시계열 반영(6건) |

### 설계 결정
- **입력 정규화 필수**: `adapt_frame`로 설빈 라벨→학습어휘(안 하면 area_type/food_subtype 전량 -1). [[김설빈 데이터 정합 §3-1]]과 동일 경계.
- **키 유일화**: 히어로 5명이 `portfolio_dummy`(100명)에도 들어있어 `(borrower_id, as_of_month)` 중복 → `dedup_by_key`(입력순 heroes 시계열 먼저 → keep first로 12개월 상세본 유지). 결과 160→155행.
- **코히어런스(§4 #6) 준수**: score·crisis·shap 전부 같은 `result`·같은 df. SHAP은 전체 기여로 위기유형 합산 후 top-N 절단(top-N으로 위기유형 산출 금지 규칙 유지).

### 검증 (실 artifacts)
- 박진철(B-HERO-001) 월별 score_12m: `0.217 B`(2025-07) → 피크 `0.827 D`(2026-02) → `0.456 C`(2026-06) = **위기→개입→회복** 곡선.
- 박진철 D월 위기유형 = **현금경색** (riskscore.md §0 헤드라인 합격기준과 일치).
- triage 분포(155행): A54·B36·C29·D36. 키 중복 0, scores↔shap 행 정합.

### 남은 연계
- ⬜ 데모 `intended_triage`(박진철·최은영 D) vs 모델 triage(C) — 김설빈·안치수와 표기 합의(스키마 문제 아님).
- ⬜ `scores.csv`/`shap_topn.jsonl`을 E2/E3/E6 화면에 연결(안치수) + DB/API 서빙 계약(riskscore §5 P2).

---

## 9. 작업 (2026-06-08) — 개입 전후 실점수 병합 + 분기 추적 (검증/개선 루프)

검증/개선 루프 강화(기능명세서 결정 #7) 추가작업의 **작업1-2**(demo_* 교체)·**작업3**(개입 사이클)을 구현.
§8 `build_scores`가 만든 `data/scores.csv`(히어로 월별 실점수)를 **소비**해, 데모용 `demo_*` 임시값을
실모델 점수로 교체하고 SYS-21이 쓸 개입 사이클 데이터를 산출한다. **모델·점수 로직 무수정, scores.csv wrap만.**
테스트 **115→125 passed (skip 1)**.

### 산출
| 파일 | 역할 |
|------|------|
| `src/merge_intervention_scores.py` | `scores.csv`에서 개입 전후 `score_12m` 룩업 → `data/interventions/intervention_cases.csv`의 demo_* 교체. **before=개입 직전달**, **after=차주 최신달**, **delta=after−before**. `score_merge_status`: `pending_jaeyong_score`→`merged` |
| `src/build_intervention_tracking.py` | `scores.csv`+개입시점 → 개입 후 월별 추적 → `data/intervention_tracking.csv`. baseline(직전달)·`months_since_intervention`·`quarter=(ms−1)//3+1`·`delta_from_baseline` |
| `data/intervention_tracking.csv` | 13행(개입 5건 × 추적월). 데모 시계열이 최신월에서 끝나 현재 Q1까지만 채워짐 |
| `tests/test_merge_intervention_scores.py`·`test_build_intervention_tracking.py` | 회귀(전후월 선택·delta·원본불변·baseline 부재 처리) |

### 설계 결정
- **demo_* 소거 위치 = `intervention_cases.csv`만.** `heroes_timeseries.csv`는 점수 컬럼이 없는 **순수 피처입력**이라 거기엔 demo_*가 애초에 없다. 히어로 점수의 단일 소스는 `scores.csv`(§8) → 화면은 scores.csv를 읽고, 개입 전후 비교는 intervention_cases.csv를 읽는다.
- **SYS-21 경계 준수.** `delta_score_12m`(케이스)·`delta_from_baseline`(분기) **실값만 공급**. 개선/미개선/악화/종료 **임계 숫자는 기능명세서 SYS-21 단독 소유** — 코드에 정의하지 않고 주석으로 출처 명시(월권·중복정의 금지).
- **before=개입 직전달**(개입 효과 미반영 기준선) / **after=최신달**(회복 반영). 직전달 점수 없으면 개입월 미만 최대월 폴백.
- 한국어 CSV는 `utf-8-sig`로만 기록(CP949 깨짐 방지). 실행은 `uv run python`.

### 검증 (실 artifacts)
- **INT-001**(B-HERO-001): before `2026-02`=**0.8267** → after `2026-06`=**0.4564**, delta **−0.3703**. §8 박진철 곡선(피크 0.827 D→0.456 C)과 정확히 일치.
- 분기추적 INT-001 Q1: `2026-04 −0.0707` → `2026-05 −0.2687` → `2026-06 −0.3703` (개선 방향).
- 5개 개입 전부 `delta<0`(개선): INT-002 −0.3154 / INT-003 −0.1024 / INT-004 −0.0099 / INT-005 −0.0008.

### 남은 연계
- ⬜ A-5 E6 검증뷰(model_metrics.json·oof_predictions.csv)는 여전히 미착수 — `intervention_tracking.csv`와는 별개 산출.
- ✅ 데모 `intended_triage` vs 모델 triage 표기 — **§10에서 정의 명문화 + 검증 고정**(박진철·최은영 해소, 이성호 진짜 불일치 노출).

---

## 10. 작업 (2026-06-08) — 데모 등급(intended_triage) vs 모델 등급 정합 (미해결 #1 처리)

§3-1·§8·§9에서 반복 지적된 "데모 등급 D vs 모델 triage C" 불일치를 **정의 명문화 + 검증 고정**으로 처리.
모델·`scores.csv`·`heroes_profile.csv` **무수정(읽기 전용)**, 검증 모듈만 추가. 테스트 **125→129 passed (skip 1)**.

### 정의 (이번에 못박음)
- **`intended_triage` = '위기 피크월의 의도 등급'** (최신월 아님). 데모 시나리오가 보여주려는 위험 시점 기준.
- 모델 `triage`(`scores.csv`) = **각 월의 실제 부실확률 등급**. 회복 히어로는 최신월이 회복 후 등급(C).
- 따라서 **'프로필 D vs 최신월 C'는 버그가 아니라 시점 차이.** 화면 앵커월(2026-02)을 쓰면 D로 정합(데모 패키지 §4 이미 결정).

### 산출
| 파일 | 역할 |
|------|------|
| `src/reconcile_intended_triage.py` | `reconcile(profile, scores)` = 각 히어로 intended_triage가 월별 모델등급 집합에 실재하는지 대조 → `status: realized`(어느 달엔 재현=시점차이) / `mismatch`(어느 달에도 미재현=진짜 불일치). CLI 리포트. 읽기 전용 |
| `tests/test_reconcile_intended_triage.py` | D 위기 히어로 피크월 D 재현 보증 + 레코드 계약 + known mismatch 고정(4건) |

### 검증 결과 (실 scores.csv)
| 히어로 | intended | 최신월 | 실재 등급 | 판정 |
|---|---|---|---|---|
| 박진철(001) | D | C@2026-06 | B/C/**D** | ✅ realized — 피크 2025-11~2026-04 D, 회복으로 최신 C |
| 김민서(002) | C | C@2026-06 | C/D | ✅ realized |
| **이성호(003)** | **B** | A@2026-06 | **A만** | ⚠️ **mismatch** — 전 기간 A, B 미재현 |
| 최은영(004) | D | C@2026-06 | C/**D** | ✅ realized — 피크 2025-10~2026-05 D |
| 윤도현(005) | A | A@2026-06 | A | ✅ realized |

### 남은 합의 (김설빈·안치수)
- ⬜ **이성호(003) 진짜 불일치**: 시나리오 `franchise_competition_watch`(의도 B=관찰)인데 모델은 전 기간 A(안정). 둘 중 하나 — (a) 프로필 `intended_triage`를 A로 정정, (b) 시나리오 피처를 조정해 모델이 B 보이게(김설빈 데이터), (c) 데모에서 003을 '안정 대조군'으로 재포지셔닝. **코드는 점수 무수정 — 데이터/표기 결정**. 결정 후 `KNOWN_MISMATCH`·이 표 갱신.
- ⬜ 화면 계약: E2/E3가 히어로 표시에 **앵커월 행**(데모 패키지 §4: 2026-02)을 쓰도록 안치수 바인딩 확인.

---

## 11. 작업 (2026-06-08) — 코히어런스: SHAP 5-fold 평균화 (미해결 #2 / §4 #6 처리)

점수·triage는 `score()`에서 **5-fold 모델 평균**인데 위기유형 SHAP은 `local_shap_contribs`가
**fold-0 단독**이라 베이스가 달랐다(설명-점수 정합 약점). 측정 후 SHAP을 평균으로 보강해 정합.
모델 점수 로직(`score/train/preprocess/encoder`) **무수정** — SHAP 집계만 평균으로. 테스트 **129→130 passed (skip 1)**.

### 측정이 결정을 이끎 (추측 금지)
`src/measure_coherence.py`(일회성 진단)로 155행에서 fold-0 vs 5-fold 평균 위기유형 비교:
- **집합 불일치 21행 / 155 = 13.5%** (caveat로 덮기엔 과다 → 평균화 결정).
- 데모 히어로 **최은영(004)** 위기유형이 fold-0 `부채과다/현금경색` vs 평균 `현금경색`으로 갈림(화면 노출값).

### 변경
| 파일 | 변경 |
|------|------|
| `src/model.py` `local_shap_contribs` | fold-0 단독 SHAP → **5-fold 모델 SHAP 평균**. score()와 같은 앙상블 베이스. score/train/preprocess는 무수정 |
| `src/measure_coherence.py` (신규) | fold-0 vs 5-fold 평균 위기유형 불일치율 측정(진단, 산출물 없음) |
| `tests/test_local_shap_coherence.py` (신규) | `local_shap_contribs == fold 평균`(fold-0 단독과 다름) 회귀 고정 — models[0] 회귀 시 깨짐 |
| `data/scores.csv`·`data/shap_topn.jsonl` | 재생성(위기유형·SHAP만 변경, **점수·triage 불변**) |

### 검증
- 평균화 후 measure_coherence 재측정 = **0행 불일치(0.0%)** 수렴.
- 점수 불변 증명: triage 분포 `A54·B36·C29·D36` 동일, 박진철 피크 `0.827`→최종 `0.456` 동일.
- 박진철 D월 위기유형 = **현금경색** 유지(riskscore §0 합격기준), 최은영 D월 = **현금경색**으로 단일화.
- ⚠️ 범위 밖(이번 미적용): `explain_top`/`explain_row`(E2 자연어 사유)는 여전히 fold-0. 위기유형과 별개 트랙이라 보류 — 필요 시 동일 평균화.

---

## 12. 작업 (2026-06-08) — SHAP 버전 호환 (미해결 #3 / §4 #8 처리)

`shap_values()`가 0.51에서 list 반환이라 코드가 list 가정. §4 #8은 "0.52+에서 **3D ndarray** 되면 깨짐"으로 우려했으나
**격리 검증 결과 가정이 틀렸다** — 실제로 0.52는 2D다. 측정으로 확정 후 버전 무관 헬퍼로 고정.

### 격리 검증 (uv `--with shap==0.52.0 --python 3.12`, 추측 제거)
- native `lgb.Booster` 기준 0.52 `shap_values()` 반환 = **2D ndarray (n_samples, n_features)**, `is_list=False`.
- **가법성 검증**: `sv.sum(axis=1) + expected_value == margin` (오차 4.4e-16) → 이 2D는 **양성클래스(class1) margin 기여**. 0.51 `list[1]`과 동일 의미.
- ⇒ 현재 코드는 0.52에서도 **형태·값 모두 정상**(3D 가정은 기우). 단 미래 버전(3D 전환) 대비 헬퍼로 견고화.

### 변경
| 파일 | 변경 |
|------|------|
| `src/model.py` `_normalize_binary_shap` (신규 헬퍼) | list(0.51)/2D(0.52)/3D(미래) → `(n, f)` class1 기여로 통일. 값 불변, 형태만 정규화 |
| `src/model.py` `explain_top`·`local_shap_contribs`·`explain_row` | SHAP 반환 처리 3곳을 헬퍼 호출로 통일(`if isinstance(sv,list)` 분기 제거) |
| `tests/test_shap_version_compat.py` (신규) | list/2D/3D/단일·shape 계약 회귀(5건). class0=부호반대로 둬 잘못된 클래스 선택 검출 |

### 검증
- 현재 0.51 전체 **130→135 passed (skip 1)**.
- **0.52 격리 스모크**: `test_shap_version_compat`+`test_local_shap_coherence` 6건 0.52 환경에서 OK → 0.52에서도 파이프라인 정상 확정.
- 헬퍼는 값 불변(0.51 결과 동일)이라 scores.csv 재생성 불필요.
- 결정: pyproject 상한(`<0.52`) **불필요** — 0.52 검증 완료, `shap>=0.51.0` 유지(보안패치 경로 열어둠).
