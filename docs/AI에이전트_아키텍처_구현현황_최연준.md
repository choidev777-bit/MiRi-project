# 미리(Miri) — AI Agent 아키텍처 (실제 구현 현황)

> JB금융그룹 Fin:AI Challenge 출품작 · 백엔드 통합 허브(`backend/`) 실제 코드 기준 문서.
> 작성 관점: 최연준(팀장·백엔드). 설계 의도 문서는 [시스템아키텍처_최연준.md](시스템아키텍처_최연준.md),
> RAG 상세는 [RAG구현_아키텍처_최연준.md](RAG구현_아키텍처_최연준.md) 참조.
> **이 문서는 "설계안"이 아니라 `backend/app/` 에 실제로 구현되어 도는 구조**를 기술한다.

---

## 0. 한눈에 보는 핵심 설계 원칙

미리의 AI Agent는 **"결정적 코어 + LLM 가장자리(deterministic core, LLM edge)"** 단일 철학으로 일관되게 구현되어 있다.

| 원칙 | 의미 | 구현 위치 |
|------|------|-----------|
| **결정적 코어** | 점수·등급·위기유형·SHAP·상품매칭·차단은 100% 결정적 로직(이재용 `miri_credit` 엔진)이 산출. LLM은 이 값을 **바꾸지 못한다**. | `miri_credit_bridge.py`, `credit_service.py`, `action/matcher.py` |
| **LLM 가장자리** | LLM은 결정적 결과를 **케어 톤 자연어로 풀어쓰기**(narration)·**추천 순서/사유 보정**(grounding)만 한다. 수치·사실 창작 금지. | `agent/orchestrator.py`, `action/recommend.py`, `action/script.py`, `agent/assistant.py` |
| **degrade(우아한 강등)** | LLM 키 없음·임베딩 라이브러리 부재·Logfire 토큰 부재 어느 경우에도 **서버는 항상 기동·응답**한다. 모든 LLM 경로에 결정적 폴백이 있다. | `config.LLM_ENABLED`, `RAG_EMBEDDINGS=auto`, `LOGFIRE_SEND=if-token-present` |
| **정보차단벽(거버넌스)** | 고객 트랙은 점수·등급·부실확률을 **절대 노출 안 함**. 구조(dict)·자연어(text) 양쪽에서 누수를 검증. | `governance/masking.py`, `orchestrator.output_validator`, `adapters/customer_screen.py` |
| **단일 진실원천(SSOT)** | 같은 차주는 어디서 조회하든 같은 숫자. 사전계산 `RiskAssessment`를 주입해 드리프트 방지. | `agent/deps.py`(MiriDeps.assessment), `adapters/portfolio_batch.py` |

---

## 1. AI Agent 4단계 루프 — 코드 매핑

설계상의 `판단 → 행동 → 검증 → 개선` 루프가 실제로 어느 모듈/엔드포인트로 구현됐는지:

```mermaid
flowchart LR
    subgraph LOOP["AI Agent 4단계 루프 (실제 구현)"]
        direction LR
        J["①  판단 Judge<br/>STAGE 1<br/><br/>agent/orchestrator.py<br/>agent/runner.py<br/>POST /api/judge"]
        A["②  행동 Act<br/>STAGE 2<br/><br/>action/recommend.py<br/>action/matcher.py<br/>rag/ (grounding·Q&amp;A)<br/>action/script.py"]
        V["③  검증 Verify<br/>STAGE 4<br/><br/>verification/service.py<br/>(ITS 추세단절)<br/>GET /api/staff/verification"]
        I["④  개선 Improve<br/>STAGE 5<br/><br/>improve/service.py<br/>(DataSource seam)<br/>POST /api/staff/improve/retrain"]
        J --> A --> V --> I
        I -. "재학습 → 판단 정교화" .-> J
    end

    style J fill:#1e40af,color:#fff
    style A fill:#047857,color:#fff
    style V fill:#b45309,color:#fff
    style I fill:#6d28d9,color:#fff
```

| 단계 | 결정적 코어 | LLM 가장자리 | 산출 |
|------|-------------|--------------|------|
| **① 판단** | `assess_borrower` → `RiskAssessment`(점수 3/6/12m·triage·crisis_type 6종·SHAP) | `orchestrator`가 `JudgeNarration`(headline·summary·reason_lines) 생성 | 위험 판단 + 케어 톤 서술 |
| **② 행동** | `matcher`(자격필터·정렬·triage 차단) + `funding_plan` | `recommend._llm_enrich`(순서·사유 보정), `script`(상담대본), RAG 제도 Q&A | 금융 Top2~3·차단·care·상담대본 |
| **③ 검증** | `verification`(개입 전후 점수·ITS 기울기) — **LLM 없음** | — | KPI·전후비교·인과 추세단절 |
| **④ 개선** | `improve`(재학습 배관·AUC 비교) — **LLM 없음** | — | 모델카드·재학습 이력(뼈대) |

> **검증·개선은 의도적으로 100% 결정적**이다(LLM 호출 없음). 심사 항목 '검증가능성'을 위해 추적·집계를 결정적으로 두었다.

---

## 2. 전체 컴포넌트 아키텍처

```mermaid
flowchart TB
    subgraph FE["프론트엔드 (안치수 PWA)"]
        CUST["고객앱<br/>(모바일·JB뱅크앱 임베드)"]
        STAFF["직원앱<br/>(데스크탑·HITL 승인)"]
    end

    subgraph API["FastAPI 통합 허브 (backend/app)"]
        direction TB
        MW["거버넌스 게이트 (미들웨어)<br/>governance/gate.py<br/>actor 식별 · 동의 evaluate · 감사기록"]

        subgraph ROUTERS["라우터 계층 (routers/)"]
            R_J["judge"]
            R_A["action"]
            R_B["borrowers"]
            R_C["customer"]
            R_V["verification"]
            R_I["improve"]
            R_G["governance"]
            R_R["review"]
        end

        subgraph CORE["AI Agent 코어"]
            direction TB
            ORCH["orchestrator<br/>(Pydantic AI Agent)<br/>판단 narration + L1 검증"]
            ASSIST["assistant<br/>(고객 챗봇 Agent)"]
            RUNNER["runner.run_judge<br/>(결정적 우선 + 폴백)"]
            RECO["recommend / script<br/>(행동 오케스트레이션)"]
        end

        subgraph ADAPT["스키마 어댑터 (adapters/) — 모델어휘 ↔ 화면어휘"]
            A_SCR["screen (직원)"]
            A_CUST["customer_screen (고객·마스킹)"]
            A_CRISIS["crisis_arche 6↔8"]
            A_PANEL["portfolio_batch (목록캐시)"]
        end

        subgraph SVC["서비스 레이어"]
            GOV["GovernanceService<br/>동의·감사·마스킹"]
            RAG["RagService<br/>임베딩 + VectorStore"]
            VERIF["verification.service<br/>(ITS 인과)"]
            IMPR["improve.service<br/>(재학습 seam)"]
            REVIEW["review.signal_layer<br/>(비정형 신호)"]
        end
    end

    subgraph BRIDGE["miri_credit_bridge.py (단일 관문)"]
        MC["assess_borrower · ScoreService<br/>crisis_type · funding · matching"]
    end

    subgraph DATA["데이터·아티팩트"]
        ART["model_latest/<br/>(LightGBM + SHAP)"]
        FS["feature store CSV<br/>(heroes + portfolio)"]
        DB[("SQLite miri.db<br/>consents·audit_log<br/>app_requests·prep_records")]
        LLM["Claude Sonnet 4.6<br/>(ANTHROPIC_API_KEY)"]
    end

    OBS["Logfire 관측<br/>observability.py<br/>(if-token-present)"]

    CUST -->|"X-Borrower-Token"| MW
    STAFF -->|"X-RM-Id"| MW
    MW --> ROUTERS
    ROUTERS --> CORE
    ROUTERS --> ADAPT
    ROUTERS --> SVC
    CORE --> BRIDGE
    ADAPT --> BRIDGE
    SVC --> BRIDGE
    ORCH -.->|"LLM_ENABLED"| LLM
    ASSIST -.-> LLM
    RECO -.-> LLM
    RAG -.->|"용도 B Q&A"| ASSIST
    BRIDGE --> ART
    BRIDGE --> FS
    GOV --> DB
    R_C --> DB
    API -.-> OBS

    style MW fill:#b91c1c,color:#fff
    style CORE fill:#1e3a8a,color:#fff
    style BRIDGE fill:#374151,color:#fff
    style LLM fill:#7c3aed,color:#fff
```

### 기동 순서 (`main.py` lifespan)

```
1) configure_observability(app)   — Logfire (토큰 없으면 로컬 무전송, 실패해도 기동)
2) init_db()                       — SQLite 스키마 초기화
3) build_score_service()           — 모델·인코더 1회 상주 + 앵커월 피처스토어 결합
4) load_products() + RagService.build()  — 상품 카탈로그 + RAG 인덱스 기동 1회 빌드
5) GovernanceService()             — 동의·감사·마스킹 단일 관문(상태없음)
→ app.state 에 상주, 핸들러는 재로드 없이 공유
```

---

## 3. 판단(Judge) 흐름 — "결정적 우선, LLM은 서술" 시퀀스

`POST /api/judge/{borrower_id}` 의 실제 실행 경로(`runner.run_judge` → `orchestrator`):

```mermaid
sequenceDiagram
    autonumber
    participant FE as 프론트
    participant GATE as governance/gate
    participant RUN as runner.run_judge
    participant MC as assess_borrower<br/>(결정적 코어)
    participant ORCH as orchestrator (LLM)
    participant VAL as output_validator (L1)

    FE->>GATE: POST /api/judge/{id} {audience}
    GATE->>GATE: actor 식별 + 동의 evaluate
    alt 필수동의 철회 (enforce)
        GATE-->>FE: 503 service_stop
    end
    GATE->>RUN: guard 통과 → run_judge()

    RUN->>MC: assess_borrower(id)  ★항상 먼저
    alt 데이터 부족
        MC-->>RUN: DataUnavailable
        RUN-->>FE: available=false (안전 종료)
    end
    MC-->>RUN: RiskAssessment (점수·triage·crisis·SHAP)

    alt LLM_ENABLED = false
        RUN->>RUN: _deterministic_narration()
        RUN-->>FE: 결정적 폴백 서술 (오프라인 데모 안전)
    else LLM_ENABLED = true
        RUN->>ORCH: run(prompt, deps=MiriDeps{assessment})
        ORCH->>MC: tool: assess_borrower (사전계산분 재사용)
        MC-->>ORCH: build_tool_payload (고객=숫자제거)
        ORCH->>VAL: JudgeNarration 산출
        VAL->>VAL: summary 비었나? / 폴백 일관성? / 고객 점수누수?
        alt 위반
            VAL-->>ORCH: ModelRetry (최대 LLM_RETRIES회)
        end
        VAL-->>RUN: 검증 통과 narration
        alt retries 소진 / 모델 오류
            RUN->>RUN: _deterministic_narration() (예외 → 안전 종료)
        end
        RUN-->>FE: JudgeResponse {assessment, narration}
    end
```

**핵심 안전장치 3중:**
1. **결정적 우선** — LLM 가용성과 무관하게 `assess_borrower`가 진실원천. LLM은 그 위에 서술만 얹는다.
2. **L1 즉시검증**(`output_validator`) — 빈 요약·위기유형 폴백 불일치·고객 트랙 점수누수를 `ModelRetry`로 재시도. (`orchestrator.py:127`)
3. **폴백 강등** — 키 없음/retries 소진/예외 어느 경우든 `_deterministic_narration`으로 안전 종료. 데모는 항상 굴러간다.

---

## 4. 행동(Act) — 규칙이 선택, LLM은 보정 + RAG 두 용도

`recommend_for_borrower`(`action/recommend.py`)가 행동을 오케스트레이션한다:

```mermaid
flowchart TB
    START["recommend_for_borrower(id)"] --> ASSESS["assess_borrower → crisis_type"]
    ASSESS -->|"데이터 부족"| STOP["available=false 종료"]
    ASSESS --> FUND["funding_plan(crisis) → 자금용도"]
    FUND --> MATCH["matcher.match_for_borrower()<br/>★결정적: 자격필터·정렬·triage 차단"]
    MATCH --> VISIBLE["노출 후보 (정렬)"]
    MATCH --> BLOCKED["차단 후보 + 사유<br/>(직원 투명성: D등급 신규대출 fail-closed)"]
    VISIBLE --> CARDS["_finance_cards Top2~3 (결정적)"]
    ASSESS --> CARE["_care_actions(crisis)"]

    CARDS --> ENRICH{"LLM_ENABLED?"}
    ENRICH -->|"yes"| GROUND["rag.ground_texts(product_ids)<br/>→ 상품 원문 주입"]
    GROUND --> LLM["_recommender.run()<br/>순서·사유·요약 보정<br/>(후보 product_id만 선택가능)"]
    ENRICH -->|"no / 실패"| KEEP["결정적 카드·요약 유지"]
    LLM --> RECO["Recommendation"]
    KEEP --> RECO
    CARE --> RECO

    RECO --> STAFF["직원: FinanceCard·차단·care"]
    RECO --> CUSTSUP["고객: to_customer_support()<br/>차단·숫자 제거 + has_score_leak 후검증"]

    style MATCH fill:#047857,color:#fff
    style LLM fill:#7c3aed,color:#fff
    style CUSTSUP fill:#b91c1c,color:#fff
```

### RAG 두 용도 (`rag/`)

```mermaid
flowchart LR
    subgraph BUILD["기동 1회 빌드"]
        P["products.json"] --> NORM["products_store<br/>(정규화 SSOT)"]
        NORM --> CORP["corpus.build_corpus<br/>(상품1=문서1)"]
        CORP --> EMB["embeddings<br/>auto: bge-m3 ↔ lexical 폴백"]
        EMB --> VS["NumpyVectorStore<br/>(VectorStore Protocol)"]
    end

    subgraph USE_A["용도 A — grounding (결정적)"]
        GA["규칙이 고른 product_id"] --> GT["ground_texts(ids)<br/>원문 직접조회 (검색 아님)"]
        GT --> LLMR["recommend LLM 컨텍스트"]
    end

    subgraph USE_B["용도 B — 제도 Q&A (의미검색)"]
        Q["고객 자유질문"] --> TOOL["@agent.tool<br/>search_support_programs"]
        TOOL --> RET["retrieve(query, top_k=3,<br/>where=결정적 메타필터)"]
        RET --> ANS["assistant 답변 + 출처"]
    end

    VS --> GT
    VS --> RET

    style VS fill:#047857,color:#fff
    style GT fill:#1e40af,color:#fff
```

- **임베딩 degrade**: `RAG_EMBEDDINGS=auto` → `sentence-transformers` 설치 시 `bge-m3`, 없으면 의존성 0 **lexical BoW 폴백**(오프라인 결정적). 정보차단벽: 차주/상품 텍스트 외부 전송 안 함(로컬 임베딩).
- **VectorStore Protocol**: 예선은 `NumpyVectorStore`(in-memory 코사인). 본선은 `SqliteVec`/`PgVector`로 **무수정 교체** 지점.
- **게이트 우회 방지**: RAG 의미검색에 `where` 메타 사전필터(triage·customer_visible)를 먼저 적용. 차주별 자격·차단은 결정적 룰이 최종 판단, RAG는 검색만.
- **도구 부착 시점**: `register_rag_tools()`는 **고객 챗봇(STAGE 3)에만** 부착. 판단(`/api/judge`)은 검색 불필요 → 에이전트가 새지 않게 미부착.

---

## 5. 거버넌스 게이트 — fail-closed 동의 판정 + 정보차단벽

모든 요청은 `governance/gate.py`의 `guard_and_audit`를 통과한다. 판정은 `consent.evaluate`의 **4단계 결정 트리**:

```mermaid
flowchart TB
    REQ["요청 + 헤더<br/>X-RM-Id / X-Borrower-Token"] --> ACTOR["actor_from_request<br/>rm | customer | system"]
    ACTOR --> EVAL["consent.evaluate(borrower, purpose)"]

    EVAL --> Q1{"필수동의 6종 중<br/>명시적 철회(granted=0)?"}
    Q1 -->|"yes"| STOP["service_stop<br/>→ 503 (enforce 시)"]
    Q1 -->|"no"| Q2{"목적별 필요동의<br/>미동의?"}
    Q2 -->|"yes"| PUNAVAIL["purpose_unavailable<br/>→ 403"]
    Q2 -->|"no"| Q3{"동의 기록 존재?<br/>(consent_known)"}
    Q3 -->|"부재(미온보딩)"| UNVERIF["unverified<br/>통과 + 감사만 (데모 관용)"]
    Q3 -->|"존재"| ALLOW["allow ✅"]

    STOP --> AUDIT["audit_access → SQLite audit_log<br/>(append-only · best-effort)"]
    PUNAVAIL --> AUDIT
    UNVERIF --> AUDIT
    ALLOW --> AUDIT

    style STOP fill:#b91c1c,color:#fff
    style PUNAVAIL fill:#b45309,color:#fff
    style UNVERIF fill:#6b7280,color:#fff
    style ALLOW fill:#047857,color:#fff
```

- **필수동의 6종**(SERVICE_CRITICAL_SCOPES): terms·privacy·credit_loan_info·business_store_info·operation_sales_data·market_public_data. **철회 시 서비스 중단(503)**.
- **부재 ≠ 철회**: 미온보딩(기록 없음)은 차단하지 않고 `unverified`로 통과+감사만 남긴다(데모 관용). 명시적 철회만 fail-closed.
- **감사로그**: SQLite `audit_log` append-only. 누가·언제·왜·무엇을 기록하되 **best-effort**(기록 실패가 흐름을 막지 않음).
- **정보차단벽**(`masking.py`, 순수함수): `strip_internal_fields`(고객 dict에서 점수·등급·SHAP 재귀 제거) + `has_score_leak`(자연어에서 "점"·"%"·"부실/연체확률"·"등급" 정규식 탐지) + 사업자번호/주소/이름 마스킹.

---

## 6. 스키마 어댑터 — 모델 어휘 ↔ 화면 어휘 (★완충재)

이재용 모델과 김민기 화면은 **다른 어휘**를 쓴다. `adapters/`가 그 변환을 한 곳에서 흡수한다(팀원 변경의 완충재).

| 개념 | 모델 어휘 | 화면 어휘 | 어댑터 |
|------|-----------|-----------|--------|
| 점수 | `score_12m` 0~1 | 0~100 정수 | `screen.py` `round(×100)` |
| 등급 | `triage` A/B/C/D | `grade` + 고객 `status`(safe/watch/caution/consult) | `crisis_arche.TRIAGE_TO_STATUS` |
| 위험유형 | `crisis_type` 6종 | `arche` 8종 | `crisis_arche.arche_of` **(6→8 단방향, 우선도 정렬)** |
| 근거 | SHAP feature/value/dir | `shap{name,impact,dir}` | `feature_labels` 한글 라벨 + `screen.shap_factors` |
| 건강도 | SHAP 위험기여 | 4축 건강도(매출·거래·상환·현금) | `feature_groups.health_axes` **(위험 반전 = 100−위험, 완화 톤)** |

```mermaid
flowchart LR
    subgraph MODEL["모델 어휘 (이재용)"]
        M1["score 0~1"]
        M2["triage A/B/C/D"]
        M3["crisis_type 6종<br/>현금경색·매출위기·부채과다<br/>창업초기·운영불안·입지위기"]
        M4["SHAP feature/value/dir"]
    end

    subgraph ADAPT["adapters/"]
        AD["screen.py / customer_screen.py<br/>crisis_arche.py / feature_groups.py"]
    end

    subgraph SCREEN["화면 어휘 (김민기·안치수 types.ts)"]
        S1["score 0~100"]
        S2["grade / status 4단계"]
        S3["arche 8종<br/>cashgap·sales·card·newstore<br/>cost·seasonal·settle·stable"]
        S4["shap{name,impact,dir}<br/>+ 4축 건강도"]
    end

    MODEL --> ADAPT --> SCREEN

    style ADAPT fill:#1e40af,color:#fff
```

- **위기유형 6→8 매핑**(`crisis_arche.arche_of`): 복합 위기는 우선도(cashgap > card > sales > cost > seasonal > newstore > settle > stable)로 대표 1개 선택. triage A는 `stable`.
- **목록↔상세 일관성**(`portfolio_batch.py`): 상주 피처스토어를 1패스 평가해 배치 패널 캐시. 목록(배치)과 상세(실시간)가 같은 점수를 보도록 단일 진실원천 유지.

---

## 7. 검증(Verify)·개선(Improve) — 결정적, 비과장 원칙

### 검증 (`verification/service.py`) — ITS 추세단절

```mermaid
flowchart LR
    CASES["intervention_cases (DB)<br/>before/after·outcome"] --> BUILD["build_verification()"]
    SCORES["scores.csv (시계열)"] --> BUILD
    TRACK["intervention_tracking.csv"] --> BUILD
    BUILD --> KPI["KPI: intervened·better·worse·avgChange·auc"]
    BUILD --> CAUSAL["_build_causal (ITS)"]
    CAUSAL --> PRE["preSlope: baseline 전 3개월 기울기"]
    CAUSAL --> POST["postSlope: baseline 후 최신월 기울기"]
    CAUSAL --> BREAK["breakStrength = preSlope − postSlope<br/>reversed: 상승→하강 반전"]
    CAUSAL --> LIMIT["limitation 명시:<br/>동시기 미개입 대조군 부재 → 본선 과제"]

    style LIMIT fill:#b45309,color:#fff
```

- 대조군이 없으므로(포트폴리오 단일 스냅샷) **ITS(Interrupted Time-Series, 시점 추세단절)**로 인과 신호를 근사. 개입 전 추세 vs 개입 후 추세를 비교.
- **한계를 코드가 명시**(`limitation`): 경기·계절 분리는 본선 실데이터 패널 과제. 과장하지 않는다.

### 개선 (`improve/service.py`) — DataSource seam (뼈대)

- **DataSource Protocol**(`datasource.py`): `FixedSnapshotSource`(예선 고정 CSV) ↔ `RealDataConnectorSource`(본선 placeholder, `NotImplementedError`). 재학습 코드(`retrain.py`)는 출처를 모르고 Protocol만 안다 → **본선 무수정 교체**. (RAG VectorStore와 동일한 추상화 패턴.)
- **비과장 고지**(`MVP_DISCLAIMER`, 모든 산출물에 박음): "예선 범위 = 재학습 배관 시연. 합성 스냅샷 AUC 변화는 메커니즘 예시이며 '개입 효과 실증' 아님." `run_retrain`은 기본 `dry-run`(상주 모델 보존).

---

## 8. API 엔드포인트 맵 (실제 구현)

| 라우터 | 메서드·경로 | 역할 | 트랙 |
|--------|-------------|------|------|
| **judge** | `POST·GET /api/judge/{id}` | 실시간 판단(오케스트레이터) → JudgeResponse | 공통 |
| **action** | `GET /api/staff/borrowers/{id}/recommendation` | 직원 추천(금융Top2~3·차단·care) | 직원 |
| | `POST /api/staff/script:generate` | AI 상담 대본 생성 | 직원 |
| | `GET /api/customer/support` | 고객 '부담 줄이는 방법' | 고객 |
| **borrowers** | `GET /api/staff/borrowers` | 포트폴리오 목록(배치 패널) | 직원 |
| | `GET /api/staff/borrowers/{id}` | BorrowerDetail(판단+행동 통합) ★ | 직원 |
| | `POST /api/staff/borrowers/{id}/status` | 상태 변경(new/confirmed/preparing/done) | 직원 |
| **staff_extra** | `GET/POST/PATCH /api/staff/prep-records...` | 상담준비 기록 CRUD | 직원 |
| | `GET /api/staff/app-requests` | 고객앱 상담신청 노출 | 직원 |
| **customer** | `GET /api/customer/me` | 내 정보(마스킹·연결상태) | 고객 |
| | `GET /api/customer/diagnosis` | 진단(4축 건강도·코칭 톤) ★ | 고객 |
| | `GET /api/customer/home-signal` | 홈 신호 | 고객 |
| | `POST/GET /api/customer/consult` | 상담 신청/내역 | 고객 |
| | `POST /api/customer/assistant` | AI 도우미 챗봇(+RAG 도구) | 고객 |
| **verification** | `GET /api/staff/verification[/{iid}]` | 케어 성과·전후비교·ITS·개입 추적곡선 | 직원 |
| **improve** | `GET /api/staff/improve/status` | 모델카드+seam+재학습 이력 | 직원 |
| | `POST /api/staff/improve/{retrain,compare}` | 재학습(dry-run)·스냅샷 비교 | 직원 |
| **governance** | `GET/PATCH /api/customer/consent` | 동의 현황·변경 | 고객 |
| | `POST /api/customer/connect` | 데이터 연결(온보딩) | 고객 |
| | `GET /api/customer/data-usage` | 데이터 사용 내역(감사로그 투영) | 고객 |
| **review** | `GET /api/staff/borrowers/{id}/review-signals` | 비정형 신호 레이어(월별 추세) | 직원 |
| | `POST /api/review/{score,extract}` | 리뷰 1건 운영건강도 채점·이진신호 추출 | 운영 |

---

## 9. 리뷰 하이브리드(STAGE 7) — 모델 밖 비정형 신호 레이어

```mermaid
flowchart LR
    REV["heroes_reviews_signals.csv"] --> SL["signal_layer<br/>build_signal_layer(id, anchor)"]
    SL --> TREND["월별 rv_* 추세 (5신호, 직전 N개월 평균)"]
    SL --> LEAD["최신월 두드러진 신호 (임계 0.15)"]
    SL --> NOTE["modelIntegrated = false<br/>★ frozen 모델에 미투입"]

    REVTXT["리뷰 1건"] --> SCORER["scorer<br/>score_review / extract_signals"]
    SCORER -->|"LLM_ENABLED"| LLMS["review_score.py 재사용"]
    SCORER -->|"폴백"| DET["키워드 결정적 채점 1~5"]

    style NOTE fill:#b45309,color:#fff
```

- **모델 동결 원칙**: 학습셋 5000건에 리뷰가 없으므로 frozen 23피처 모델에 `rv_*`를 **투입하지 않는다**. 화면(직원 상세)에 **별도 신호 레이어**로만 노출(교차검증·선행신호용). `modelIntegrated=false`로 명시.
- **5신호**: quality_decline·portion_menu_shrink·low_traffic·competition·positive_revisit → 위기유형 매핑.
- **LLM 채점 + 폴백**: `scorer`는 LLM(운영건강도 1~5점·이진신호)을 쓰되, 키 없거나 실패 시 키워드 결정적 폴백.
- **앵커 정합**: `build_signal_layer`가 `config.ANCHOR_MONTH`까지 절단 → 점수 판단과 시점 정합.

---

## 10. degrade(우아한 강등) 매트릭스 — "데모는 항상 굴러간다"

미리의 핵심 운영 특성. 외부 의존성이 **하나도 없어도** 서버는 기동·응답한다.

| 의존성 | 있을 때 | 없을 때(폴백) | 제어 |
|--------|---------|---------------|------|
| `ANTHROPIC_API_KEY` | LLM 자연어화·추천 보정·챗봇 | **결정적 narration/대본/답변** (점수·근거는 항상 출력) | `config.LLM_ENABLED` |
| `sentence-transformers` | bge-m3 의미검색 | **lexical BoW 폴백**(의존성 0·결정적) | `RAG_EMBEDDINGS=auto` |
| `LOGFIRE_TOKEN` | Logfire 트레이스 전송 | **로컬 무전송 기동**(계측 실패도 비치명) | `LOGFIRE_SEND=if-token-present` |
| 동의 기록(미온보딩) | 정상 판정 | **unverified 통과+감사**(부재≠철회) | `consent.evaluate` |
| 모델 아티팩트 부재 | 정상 로드 | 명확한 `FileNotFoundError` + 재생성 안내 | `build_score_service` |

> 설계 철학: **결정적 코어가 진실원천이므로, LLM·임베딩·관측은 모두 "있으면 좋은" 보조**다. 어느 가장자리가 빠져도 핵심(점수·판단·추천·차단)은 그대로 나간다.

---

## 11. 데모 척추 — 박진철(B-HERO-001) 앵커

- B-HERO-001 박진철 / 정읍 한식당 / 전북 정읍 / RM-001(최연준)
- **앵커월(데모 today)** = `config.ANCHOR_MONTH` 기본값 **`2025-10`** (위기 피크 D 0.8267·현금경색). 피처스토어를 이 월 이하로 절단해 서빙이 앵커월을 '최신'으로 보게 한다.
  > ※ CLAUDE.md 본문의 `2026-02`는 초기 서사값. 실제 구현(`config.py:45`)은 `2025-10`(D 피크가 '위기 발견' 서사에 맞음). 환경변수 `MIRI_ANCHOR_MONTH`로 오버라이드.
- SHAP top3: ①주계좌 평잔 55만원 ②고정비 미납 4건 ③동네평균 대비 매출 −54%
- 개입(`loan119` 구제성) → before 0.827(D) → after 0.456(C), Δ−0.370 (검증 단계 추적 대상)

---

## 부록 A. 기술 스택 (확정·구현)

| 항목 | 결정 | 구현 확인 |
|------|------|-----------|
| AI Agent | Pydantic AI | `orchestrator`·`assistant`·`recommend`·`script` 모두 `pydantic_ai.Agent` |
| LLM | Claude Sonnet 4.6 | `LLM_MODEL = "anthropic:claude-sonnet-4-6"` |
| 백엔드 | FastAPI | `main.py` lifespan + 9개 라우터 |
| DB | SQLite | `miri.db`(consents·audit_log·app_requests·prep_records·model_runs) |
| 관측성 | Logfire | `instrument_pydantic_ai` + `instrument_fastapi` |
| RAG | bge-m3 ↔ lexical | `embeddings.py` degrade |
| 모델 경계 | `miri_credit_bridge` 단일 관문 | bare-import 부트스트랩(이재용 코드 0줄 수정) |

## 부록 B. 핵심 파일 인덱스

```
backend/app/
├─ main.py                    기동·lifespan·라우터 등록·health
├─ config.py                  경로·앵커월·LLM/RAG/거버넌스 스위치
├─ miri_credit_bridge.py      이재용 엔진 단일 관문(assess_borrower·ScoreService)
├─ credit_service.py          ScoreService 상주 로드 + 앵커월 피처스토어 결합
├─ observability.py           Logfire (if-token-present)
├─ agent/                     ① 판단 — orchestrator·runner·assistant·deps·schemas
├─ action/                    ② 행동 — recommend·matcher·script·products_store
├─ rag/                       ② RAG — corpus·embeddings·vector_store·rag_service·tools
├─ adapters/                  ④ 어댑터 — screen·customer_screen·crisis_arche·portfolio_batch
├─ verification/              ③ 검증 — ITS 추세단절
├─ improve/                   ④ 개선 — DataSource seam·재학습·비교
├─ governance/               거버넌스 — gate·consent·audit·masking·service
├─ review/                    리뷰 하이브리드 — signal_layer·scorer (모델 밖 레이어)
└─ routers/                   API 엔드포인트 9종
```
