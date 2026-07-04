# MiRi 아키텍처 — 서브시스템 지도

> 근거: graphify 구조 그래프(2026-07-03 · 2,456노드 · 3,457엣지 · 210커뮤니티)를 15개 서브시스템으로 증류하고, 모든 엣지를 실제 import 문으로 재검증함. Import cycle 0건.
> 갱신 규칙: 서브시스템 추가/이동 시 이 문서의 표와 다이어그램을 함께 수정한다.

## 한 줄 개요

JB금융그룹 Fin:AI Challenge 출품작. 소상공인 부실 선제예방 AI 에이전트 — **결정적 코어(모델·룰) + LLM 가장자리(서술·코칭)**, 양방향 2트랙(고객앱/직원 콘솔). 배포: Vercel(프론트 2개) + Railway(백엔드 Docker, 루트 `Dockerfile`이 repo 전체를 빌드 컨텍스트로 사용) + Anthropic Claude.

## 의존 흐름 (mermaid)

```mermaid
flowchart TD
  FE_C["고객앱<br>frontend/customer"] -->|"tryApi(실패 시 mock 폴백)"| HUB
  FE_S["직원 콘솔<br>frontend/employee"] -->|"tryApi(실패 시 mock 폴백)"| HUB

  HUB["API 허브·라우터<br>backend/app/main.py + routers/"]
  HUB --> AGENT["판단(Judge)·챗봇<br>app/agent/"]
  HUB --> ACT["행동(Act)·추천·대본<br>app/action/"]
  HUB --> VER["검증(Verify) L2<br>app/verification/"]
  HUB --> IMP["개선(Improve)<br>app/improve/"]
  HUB --> ADP["화면 어댑터<br>app/adapters/"]
  HUB --> RVW["리뷰 신호 rv_*<br>app/review/"]
  GOV["거버넌스 게이트<br>app/governance/"] -.->|"guard_and_audit로 라우터 감쌈"| HUB
  HUB --> DB["SQLite·시딩<br>app/db/"]

  ACT --> RAG["RAG·벡터스토어<br>app/rag/"]
  ACT --> BR
  AGENT --> BR
  ADP --> BR
  IMP --> BR
  RVW --> BR

  BR["miri_credit_bridge<br>(bare import 흡수 단일 관문)"]
  BR --> CREDIT["신용모델 코어<br>miri_credit: model·score_service·assessment"]
  BR --> MATCH["매칭·상품 룰<br>miri_credit: matching·products·funding"]
  BR --> RV_X["리뷰 추출<br>miri_credit: review_llm_extract"]

  CREDIT --> FEAT["데이터·피처 파이프라인<br>miri_credit: synthetic_data·borrower_adapter"]
  FEAT --> DATA["원천 데이터<br>data/ (김설빈 CSV·products.json)"]
  DB --> DATA
```

- 점선(GOV): 거버넌스는 하위 서비스가 아니라 **라우터를 감싸는 관문** — 필수동의 철회 시 503(fail-closed).
- `BR`(miri_credit_bridge): miri_credit 내부는 `import model` 식 bare import 관례. 백엔드는 반드시 `from app import miri_credit_bridge as mc` 경유(직접 import 금지).

## 서브시스템 15 + 진입점

| # | 서브시스템 | 역할 (1~2줄) | 대표 진입 파일 |
|---|---|---|---|
| 1 | 고객앱 | 온보딩→홈→진단→상담→동의 8페이지 PWA. 점수·등급 비노출(건강도 4축·코칭 톤만) | `frontend/customer/src/api/customer.ts` · `src/pages/` |
| 2 | 직원 콘솔 | 차주 큐(Care)→상담준비(Prep)→기록(Record)→검증(Verification) 4페이지. 위험점수 0~100 노출 | `frontend/employee/src/api/staff.ts` · `src/pages/` |
| 3 | API 허브 | FastAPI lifespan 기동(모델·상품·RAG·거버넌스 상주) + 라우터 9개 include + 캐시 프리웜 | `backend/app/main.py` (라우터: `app/routers/`) |
| 4 | 판단(Judge) | pydantic-ai 오케스트레이터. `assess_borrower`를 tool로, L1 `output_validator`(고객 점수누설→ModelRetry). 고객 챗봇(`assistant.py`) 포함 | `backend/app/agent/orchestrator.py` · `runner.py` |
| 5 | 행동(Act) | 결정적 매칭(fail-closed 차단 surface) → Top2~3 압축 → LLM grounding 사유 + 상담대본 생성 | `backend/app/action/recommend.py` · `matcher.py` |
| 6 | 검증(Verify) L2 | 개입 KPI·전후 비교·추세단절(ITS) 인과분리 — 직원 검증뷰(E6) | `backend/app/verification/service.py` |
| 7 | 개선(Improve) | `DataSource` Protocol seam(예선 고정 스냅샷/본선 실데이터 교체점)·재학습 dry-run·t0/t1 비교 | `backend/app/improve/service.py` · `datasource.py` |
| 8 | 거버넌스 | 동의 판정(fail-closed)·감사로그(append-only)·PII 마스킹·정보차단벽 — 전 데이터 접근의 단일 관문 | `backend/app/governance/service.py` · `gate.py` |
| 9 | RAG | 로컬 bge-m3 임베딩 + NumpyVectorStore(Protocol). 용도 A=추천 grounding / B=제도 Q&A만 (매칭 아님) | `backend/app/rag/rag_service.py` |
| 10 | 화면 어댑터 | 백엔드 결정값 → 프론트 화면 계약(types.ts) 변환. 직원 enrich·고객(건강도 4축 반전)·목록 배치 패널 | `backend/app/adapters/screen.py` · `customer_screen.py` · `portfolio_batch.py` |
| 11 | DB·시딩 | SQLite(WAL·FK) + schema.sql idempotent + data/ CSV 시드 | `backend/app/db/database.py` · `seed.py` |
| 12 | 신용모델 코어 | LightGBM 멀티호라이즌(3·6·12m) + SHAP 설명 + 위기유형 6종 결정규칙. `ScoreService`가 서빙 계약 | `miri_credit/src/model.py` · `score_service.py` · `assessment.py` · `crisis_type.py` |
| 13 | 매칭·상품 룰 | 자격필터+triage 게이트(D등급 신규대출 차단)+자금용도 정렬 — 전부 결정적 룰(LLM 아님) | `miri_credit/src/matching.py` · `products.py` · `funding.py` |
| 14 | 데이터·피처 | 합성데이터 생성(서울 proxy 모수)·차주 어댑터(김설빈 표기→모델 어휘)·월별 스코어 배치 | `miri_credit/src/synthetic_data.py` · `borrower_adapter.py` · `build_scores.py` |
| 15 | 리뷰 하이브리드 rv_* | 리뷰글 → LLM 이진신호 5종 추출 → 모델 피처 반영(23→28). 키 없으면 결정적 키워드 폴백 | `backend/app/review/scorer.py` → `miri_credit/src/review_llm_extract.py` |

**참고 산출물(코드 아님)**: `MIRI Design System/` — 디자인 시스템 데모(HTML+JS). `care-data.js`는 직원앱 `frontend/employee/src/mock/careData.ts`의 원형이며, **러닝 앱의 canonical은 TS판**. `uiux-draft/` — 와이어프레임 초안(코드 참조 0건).

## "X를 바꾸면 무엇이 영향받나" (주요 파급 경로)

| 바꾸는 것 | 1홉 영향 | 2홉 영향 |
|---|---|---|
| `model.py` FEATURE_COLS·REASON_TEMPLATES | `borrower_adapter`(0채움)·`score_service`·`crisis_type` lookup | `adapters/feature_groups`(건강도 4축 배정)·`agent/feature_labels`·양쪽 tests |
| `data/products.json` (김설빈 21종) | `products_adapter` 정규화 → `products` 검증 로더 | `matching` 자격필터·`rag/corpus` 임베딩 본문·직원앱 금융카드 8키 |
| `db/schema.sql` | `seed.py`·`database.py` | 상담신청/기록 라우터(`borrowers`·`customer`)·거버넌스 consents |
| 프론트 `api/types.ts` (화면 계약) | `adapters/schemas_screen`·`customer_screen` | 라우터 응답 전체 — **types.ts가 어댑터의 확정 타깃(SSOT)** |
| `config.ANCHOR_MONTH` (앵커월 2025-10) | `credit_service` 피처스토어 절단·`review/signal_layer` 컷오프 | 박진철(B-HERO-001) 데모 서사 전체(위기 피크→개입→회복) |
| 거버넌스 `SERVICE_CRITICAL_SCOPES` | `consent.evaluate` 판정 | 전 라우터 503 차단 동작·고객앱 동의 화면 ⑧ |

**God nodes** (graphify 최다 연결 — 수정 시 광역 파급): `ScoreService`(35엣지) · `db.get_connection()`(29) · `GovernanceService`(16).

## 데모 불변 조건 (건드리면 서사가 깨지는 것)

- 앵커: 박진철 = `B-HERO-001`, 위기 피크 2025-10(D·90) → 개입 2025-11-15 → 회복(15·A).
- 테스트는 LLM OFF 결정적 경로(`backend/tests/conftest.py`) — LLM 필요 없는 헤르메틱 검증이 원칙.
- `miri_credit/artifacts/`는 gitignore — 최초 기동 전 `uv run python src/build_artifacts.py` 필요.
