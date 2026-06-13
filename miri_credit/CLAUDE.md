# 미리(Miri) — 소상공인 조기경보 스코어 (대안신용평가)

전북·전남 **요식업 소상공인**의 부실(연체)을 **미리** 예측하는 EWS(조기경보) 모델.
JB금융그룹 Fin:AI Challenge 출품작 「미리(Miri)」의 **조기경보 스코어 엔진**(에이전트 ②) 프로토타입.

> ⚠️ **'신용등급'이 아님.** 은행 공식 신용모델을 *보완*하는 위험점수. 비금융 대안데이터 +
> JB 주계좌 금융데이터로 "왜·누구를·언제" 선제 개입할지 판단.

---

## 핵심 개념 3줄

1. **합성데이터**로 전북·전남 요식업 5000곳을 생성하되, 서울 상권분석 공개데이터를 상권 모수의 proxy로 주입.
2. **LightGBM 멀티호라이즌**으로 3·6·12개월 부실확률 예측 → triage 등급 + 예상 부실시점.
3. **SHAP**으로 "왜 위험한가" 설명 (미리 설계의 설명가능성 헤드라인).

---

## 빠른 시작

```bash
# 환경: uv + Python 3.11 (의존성은 pyproject.toml/uv.lock에 고정)
cd miri_credit

# 전체 파이프라인 실행 (고정 CSV 로드 → 학습 → 스코어링 → SHAP)
#   data/raw/synthetic_food_jeonbuk_jeonnam_proxy.csv 있으면 읽고, 없으면 자동 생성·저장
uv run python src/model.py
# 데이터 정의 변경 시에만 새로 생성·저장 후 학습:
uv run python src/model.py --regenerate

# 합성데이터 CSV만 생성/저장
uv run python src/synthetic_data.py
# → data/raw/synthetic_food_jeonbuk_jeonnam_proxy.csv (5000건, 28컬럼)

# 서울 상권 실데이터 병합 + proxy 벤치마크 산출 (점포-상권 + 추정매출-상권, 2021~2025)
#   원본 CSV 5쌍이 작업폴더에 있을 때만 실행 (이미 산출물 커밋됨)
uv run python src/build_seoul_dataset.py
# → data/raw/seoul_food_store_sales_2021_2025.csv (raw 병합 + 자치구, 분기)
# → data/raw/seoul_food_annual_features_2021_2025.csv (연 단위 + 매출/프랜차이즈/폐업)
# → data/processed/seoul_benchmark.csv      (area_type×업종 실측 모수)
# → data/processed/seoul_benchmark_gu.csv   (자치구×업종 — 영역.dbf 있을 때. ⚠️서울 city 전용, 전북·전남 proxy에선 미사용)
```

> 의존성: `synthetic_data`가 서울 벤치마크 CSV를 읽어 전북·전남 합성 차주에 proxy 모수로 주입. 없으면 하드코딩 폴백(경고 출력).
> 자치구 매핑은 작업폴더의 `서울시 상권분석서비스(영역-상권).dbf`(shapefile)에서 추출(의존성 없는 순수 파서).
> 벤치마크를 새로 만들려면 `build_seoul_dataset.py` → `model.py --regenerate` 순서.

> Python 단독 호출 금지. 반드시 `uv run python` 사용.

---

## 프로젝트 구조

```
miri_credit/
├── src/
│   ├── synthetic_data.py        # 합성데이터 생성기 (전북·전남 차주 + 서울 proxy 모수)
│   ├── model.py                 # LightGBM 멀티호라이즌 학습 + 스코어링 + SHAP (+ local_shap_contribs)
│   ├── build_seoul_dataset.py   # ⭐ 서울 상권 실데이터 병합기 (점포-상권 + 추정매출-상권, 연 단위 집계)
│   ├── api_collector.py         # 소진공 상권정보 API 수집기 (실데이터, 키 필요·현재 미사용)
│   ├── persist.py               # 학습 산출물 저장/로드 (Booster txt + encoder joblib + manifest)
│   ├── build_artifacts.py       # 배치 학습→아티팩트 저장 (ScoreService.load_model 입력 생성)
│   ├── score_service.py         # ② 추론 계약 wrapper (borrower_id→RiskScore/ShapTopN/contribs)
│   ├── assessment.py            # 결합 어댑터: 점수+위기유형 → RiskAssessment (오케스트레이터 레이어)
│   ├── crisis_type.py           # SHAP→위기유형 6종 결정규칙 (§4, 결정적)
│   ├── funding.py               # 위기유형→자금용도(fund_purpose) 매핑 (§6, 결정적)
│   ├── matching.py              # 결정적 매칭엔진: 자격필터+triage 게이트+§6 정렬 (§5·§5-1·§6)
│   ├── products.py              # 금융지원 옵션 DB(products.json) 스키마·검증 로더
│   ├── products_adapter.py      # 설빈 products.json→canonical 정규화 (로더 경계)
│   ├── borrower_adapter.py      # 설빈 차주 CSV→모델 어휘 정규화 (라벨/컬럼명)
│   ├── build_scores.py          # SYS-12 월별 시계열 스코어링 → data/scores.csv·shap_topn.jsonl
│   ├── merge_intervention_scores.py   # 개입 전후 실점수 병합 → intervention_cases.csv (demo_* 교체)
│   ├── build_intervention_tracking.py # 개입 후 분기 추적 → data/intervention_tracking.csv (SYS-21 입력)
│   └── preprocess_raw.py        # 실데이터 raw→피처 변환 P0 골격 (connector 미구현)
├── data/
│   ├── products.json            # 매칭엔진 자격필터 fixture(샘플 3종). 설빈 원천은 상위 data/products.json(21개)
│   ├── scores.csv               # SYS-12 월별 스코어(build_scores 산출) — 화면 E2/E3/E6 입력
│   ├── shap_topn.jsonl          # 월별 로컬 SHAP Top-N(build_scores 산출)
│   ├── intervention_tracking.csv # 개입 후 분기 추적(build_intervention_tracking 산출) — SYS-21 입력
│   ├── raw/                     # 합성데이터 + 서울 proxy 벤치마크 원천 CSV
│   │   ├── synthetic_food_jeonbuk_jeonnam_proxy.csv  # 전북·전남 합성 5000건(서울 proxy 벤치마크 주입)
│   │   ├── seoul_food_annual_features_2021_2025.csv  # 실데이터 연 단위 + 매출/프랜차이즈/폐업 변수
│   │   └── (seoul_food_store_sales_2021_2025.csv)    # build_seoul 중간산출 — 평소 미커밋(필요 시 §빠른시작3 재생성)
│   └── processed/
│       ├── seoul_benchmark.csv       # (area_type×업종) 실측 모수표 — proxy의 주(主) 모수원·폴백 기준
│       ├── seoul_benchmark_gu.csv    # (자치구×업종) 실측 모수표 — 서울 city 전용. 전북·전남 proxy에선 직접매칭 미스→area_type 폴백(실효 미사용)
│       └── scored_jeonbuk_jeonnam_proxy.csv  # 스코어링 결과(전 차주 score+triage+위험사유)
├── (작업폴더 원본) 서울시 상권분석서비스(영역-상권).dbf 등  # 상권_코드→자치구 매핑 소스(shapefile)
├── docs/
│   ├── 데이터설계_근거.md          # ⭐ 모든 변수·가중치의 "왜 이 값인지" 상세 근거서
│   └── 서울상권_ML_데이터준비_현황.md  # 서울 실데이터 준비 메모(블로커 해제됨)
├── .env.example                 # API 키 템플릿 (DATA_GO_KR_API_KEY 등)
├── pyproject.toml               # 의존성
└── CLAUDE.md                    # (이 파일)
```

---

## 데이터 흐름

```
영역-상권.dbf ─[상권_코드→자치구]─┐
build_seoul_dataset              ↓     synthetic_data.generate()      model.train()
 ─ 실데이터 병합·집계 + 자치구결합  →   ─ 서울 proxy 벤치마크 읽어 매출/프랜/폐업  →  ─ 3·6·12개월 학습
 ─ seoul_benchmark_gu.csv(서울 전용)    생성 + 전북·전남 합성 차주에 proxy 모수 주입   ─ 5-Fold OOF AUC + SHAP
   (서울 자치구×업종 모수)             ─ 잠재변수 5개로 부실 인과 심기
```

**서울 공개데이터 proxy 벤치마크 주입**: `build_seoul_dataset`가 서울 실데이터에서
모수표를 산출 → `synthetic_data`가 전북·전남 합성 차주에 **proxy로** ①매출 base ②프랜차이즈율
③폐업률을 주입하고, **`sales_vs_area_pct`를 서울 공개데이터 기반 평균 대비**로 계산.
- **v6**: `(area_type×업종)` 벤치마크 자동주입(v5 수작업 대체) → 상대매출 SHAP 9위→3위.
- **proxy 버전**: 합성 차주의 `city`는 전북·전남 시군이므로 서울 `자치구×업종` 벤치마크는 직접 매칭되지 않는다.
  따라서 매출 base·상대매출은 `(area_type×업종)` 서울 벤치마크를 우선 사용하고, 필요 시 업종 median으로 폴백한다.
- 계층적 폴백: (city×업종; 서울 city일 때만) → (area_type×업종) → 업종 → 하드코딩. 벤치마크 없으면 전부 폴백.
※ 관측단위: 서울 실데이터=상권×업종 셀 / 합성=전북·전남 개별 가게.

**완전 실데이터 전환 시** (2026-06 수집경로 결정): `synthetic_data`가 만드는 피처를 동일 스키마의 실데이터로 교체.
> ⚠️ **변수셋·모델 로직은 동결.** 바뀌는 건 각 변수의 '수집 출처·방식'뿐. (상세: `docs/실데이터_전처리_설계.md`)
- **매출** → 여신금융협회 가맹점매출 통합조회(카드 10개사 승인·매입·입금) + 홈택스(현금영수증·세금계산서) + 배달앱 정산. 캐시노트식 원천 직접수집(차주 동의 마이데이터/ID연동). 무단 스크래핑은 여신협회가 차단 → 정식연동.
- **연체·계좌·고정비** → JB 주계좌/여신·수신원장 (+타행은 마이데이터)
- **4대보험**(고용보험 이직 건수) → 공공 마이데이터(정부24) 연동 — `hiring_post_freq_12m`의 실데이터 출처(알바 크롤링 폐기)
- **상권 밀집도** → `api_collector.py`의 소진공 API (전북·전남 시도코드 45·46, API 키 발급 미수행)
- **별점급락** → 배민·요기요 차주 본인계정 위임 연동/제휴 (무관계 크롤링은 약관·평판 리스크로 폐기)
- **스냅샷**: 조회일 직전전월 말일 기준 24개월 윈도우. 학습=과거 스냅샷 / 서빙=최신.

---

## 피처 요약 (수치·이진 24개 + 범주형 4개 = `FEATURE_COLS` 28열, v4+리뷰 하이브리드)

| 그룹 | 피처 | 데이터 출처(실) |
|------|------|----------------|
| **사업체**(비금융) | 업력, 프랜차이즈여부, 면적, 종업원수 | 사업자등록 |
| **매출·자금**(9-1 A 차별축) | 월매출, ⭐상권대비상대매출, 성장률 | 여신협회 통합조회(카드)+홈택스(현금)+배달정산 |
| **금융행태**(9-1 D 보조) | 대출잔액, ⭐대출건수(다중채무), 연체이력, ⭐계좌평잔, ⭐고정비미납 | JB 여신·수신원장 |
| **상권**(비금융 공공) | 동종/이종 밀집도, 폐업률, 인구추세 | 소진공 API·통계청 |
| **평판·운영**(비금융 플랫폼) | 배달앱별점급락(flag·폭), 알바공고빈도 | 배민 본인계정 위임·고용보험(공공 마이데이터) |
| **리뷰**(비정형→하이브리드) | rv_* 5종: 품질저하·양메뉴축소·집객부진·경쟁심화·긍정재방문(0~1) | Pydantic AI agent가 리뷰글→5 이진신호 추출 |

⭐ = 핵심 차별피처. **별점 절대값·리뷰수는 제거**(예측력 없음/확보성 낮음).
> **v4 변경**: 매출변동계수·자동이체실패율·리뷰수 제거 → 고정비미납·별점급락·알바공고·다중채무 인과 추가.
> **리뷰 하이브리드(2026-06-13, D1·D2)**: rv_* 5신호 추가(23→28열). LLM이 리뷰글을 0/1로 수치화 → 모델 직접 반영. 합성은 잠재변수 파생(D7 modest). 박진철 위기월 SHAP에 "양·메뉴 축소"(현금경색).

> 각 변수의 분포·가중치·근거는 **[docs/데이터설계_근거.md](docs/데이터설계_근거.md)** 참조.

---

## 출력

| 출력 | 예시 | 의미 |
|------|------|------|
| `score_3m/6m/12m` | 0.38 / 0.45 / 0.60 | 호라이즌별 부실확률 |
| `triage` | A/B/C/D | 정상/관찰/주의/위험 (EWS 4단계) |
| `expected_default_time` | "3~6개월" | 예상 부실시점 (RM 우선순위용) |
| `risk_reasons` ⭐ | "고정비 미납 2건 · 평잔 하위 · 매출 −22%" | 직원용 위험사유(로컬 SHAP top3, `explain_row`) |
| `mitigants` | "프랜차이즈 가맹(보호)" | 완화요인(로컬 SHAP 음) |

---

## 현재 성능 (합성데이터 5000건, 전북·전남 + 서울 proxy 벤치마크)

| 호라이즌 | OOF AUC | 부실률 |
|----------|---------|--------|
| 3개월 | 0.753 | 19.9% |
| 6개월 | 0.770 | 27.2% |
| 12개월 | 0.755 | 38.9% |

**SHAP Top7 (28피처)**: ① 계좌평잔(0.623) ② **리뷰: 양·메뉴 축소**(0.510) ③ ⭐상권대비상대매출(0.403)
④ 연체이력(0.393) ⑤ **city**(0.341) ⑥ **고정비미납**(0.314) ⑦ 프랜차이즈(0.273)
→ 카뱅 논문(계좌평잔=대안 AUC 2위) 재현 + **리뷰 신호가 #2 = 하이브리드 머니샷**.
→ baseline 23피처(12m 0.733) 대비 **+0.02 소폭**(보조 기여, AUC 자랑 아님 — D7 modest).

> **proxy 변경**: 전북·전남에는 서울 상권분석서비스처럼 정리된 공개 상권 데이터가 부족하므로,
> 서울 `(area_type×업종)` 벤치마크를 전북·전남 합성 차주의 매출·프랜차이즈·폐업률 모수로 사용한다.
> 합성 차주의 `province/city`는 전라북도·전라남도 시군으로 표시한다.
> **v4 변경**: ① sales_cv·자동이체실패율·리뷰수 제거 ② 고정비미납·별점급락·알바공고 추가
> ③ 다중채무(대출 5건+) 임계위험 인과 부여 ④ popularity→별점급락, ops_health(신규)→알바공고 재배선.
> 별점급락은 합성에선 SHAP 약함(희소 binary) — 실데이터 시계열에서 강화 기대.
> **리뷰 하이브리드(28피처, 2026-06-13)**: rv_*는 잠재변수 파생(D7 modest). rv_portion이 SHAP #2지만 연속피처 스케일 영향이 크고, 박진철 로컬에선 금융신호(고정비미납) 아래 #2 — 보완적 위치(순환논리 아님).

---

## 설계 근거 (요약)

이 프로젝트는 "학생 상상"이 아니라 **공식 문서·논문·현행 규제** 위에 설계됨:

- **카카오뱅크 논문**(2024): 대안데이터만으로 CB점수 능가(AUC 86.6%). 연체 60일+ 정의, 결측=비회원 처리, 자동이체·평잔 최강변수 → 본 모델에 차용.
- **Yelp/UMD**: 프랜차이즈=최강 비금융변수, 리뷰수>별점, 동종/이종 밀집도 분리.
- **서울 상권분석서비스**(2021~25 실데이터): 업종배수·상권구분별 매출수준·프랜차이즈율 실측 → 전북·전남 합성 모수의 proxy로 사용.
- **미리 설계문서** 9-1절: 매출(A)·평판(B)·상권(C)=대안 차별축, 금융행태(D)=보조.

상세 근거·표기규약([실증]/[통계]/[설계])은 **[docs/데이터설계_근거.md](docs/데이터설계_근거.md)**.

---

## 다음 작업 (TODO)

- [ ] `delivery_rating_drop` 신호 강화: 실데이터 연속 별점 시계열·하락 지속기간 반영(합성 SHAP 약함)
- [ ] `loan_count` 다중채무(5건+ → 연체·폐업 20~30%) 근거 출처 입수 → [실증] 확정
- [ ] `api_collector.py` data.go.kr 소진공 API 키 발급·실호출 (전북·전남 시도코드 45·46)
- [ ] 전북·전남 실제 상권 데이터 확보 시 서울 proxy 벤치마크 대체
- [ ] 서울 실데이터 매출 시계열(YoY·추세) 피처화 (20분기 패널에서 산출 가능, 미구현)
- [ ] XGBoost+단조성 제약 전환 검토 (논문 정합, 성능차 미미)
- [ ] PSI(분포 안정성) 검증지표 추가
- [x] reason code(`explain_row`): 로컬 SHAP → 위험사유/완화요인 (직원 큐) — 구현 완료
- [ ] 직원 대시보드(E2 주목차주 큐) UI 연동 (reason code 출력은 완료)
- [ ] reason code 비단조성 보정: 단조제약(XGBoost+monotone)으로 사유 방향 신뢰성 강화
- [ ] 실데이터 수집 파이프라인: 여신협회 통합조회·홈택스·배달정산·공공 마이데이터(고용보험) 연동(차주 동의)
- [~] `preprocess_raw.py` P0 골격 구현됨(raw→피처 변환 레이어). connector(실데이터 I/O)·`model.load_dataset` 교체는 미구현(`docs/실데이터_전처리_설계.md`)
- [ ] (모델 확정 후) 신규 피처 검토: 매출-입금 괴리(JB 주계좌 강점)·채널비중(현금/배달)
