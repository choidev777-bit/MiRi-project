# MiRi `CLAUDE.md` 작성 계획서 (세션 핸드오프 문서)

> **이 문서의 성격**: 다른(새) 세션에서 실행할 작업 지시서다. **선행 대화 맥락 없이 이 파일 하나만 읽고 즉시 착수**할 수 있도록, 필요한 경로·수치·근거·순서를 모두 안에 담았다.
> **작성일**: 2026-07-03 · **작성 근거**: 강의 영상(실벨 개발자, "AI-Ready 코드베이스" 편) 방법론 + 현재 repo 자산 실측
> **실행 전제**: 이 계획은 **자산이 존재하는 그 PC(현 작업 머신)** 기준이다. `.agentlas/`·`graphify-out/`은 git에 안 올라가는 로컬 전용이므로, 다른 머신/클라우드 세션이면 **Phase 0에서 재생성 여부부터 확인**할 것.

---

## 0. 새 세션이 가장 먼저 할 일 (30초 오리엔테이션)

1. 이 문서를 끝까지 읽는다.
2. **`graphify-out/GRAPH_REPORT.md`** 를 연다 — 이미 만들어진 프로젝트 구조 지도(요약)다.
3. **[§5 실행 계획]** 의 Phase를 **2 → 1 → 3 순서가 아니라, 아래 표기된 Phase 번호 순서(0→1→2→…)** 대로 진행한다. (방법론상 "건강 점검 먼저, 지도 나중"이 이미 Phase 순서에 반영돼 있음.)
4. 막히면 **[§6 제약 & 하지 말 것]** 을 확인한다.

**한 줄 목표**: MiRi 코드베이스를 "AI 에이전트가 첫 1분 안에 길을 찾는" 상태로 만들기 위해, **얇은 루트 `CLAUDE.md` + 모듈별 `CLAUDE.md` + `docs/ARCHITECTURE.md`(의존도) + `docs/adr/`(암묵지)** 를 작성한다. 이미 만들어 둔 **graphify 구조 그래프**를 뼈대로 쓴다.

---

## 1. 프로젝트 배경 (MiRi가 무엇인가)

- **정체**: JB금융그룹 Fin:AI Challenge 출품작. **관계금융을 AI로 규모화**하고 **소상공인 부실을 선제 예방**하는 AI 에이전트 서비스. 양방향 2트랙(고객/직원) + 멀티에이전트. 대회 필수요소 = 판단·행동·검증.
- **팀**: 5명. 팀장 겸 백엔드 = 최연준(비개발자 → 설명은 쉬운 비유 선호).
- **기술 스택**
  - `backend/` — FastAPI, **Python 3.12**, SQLite, pydantic-ai, Anthropic Claude 사용
  - `frontend/` — React + TypeScript + Vite. **고객앱(customer)** 과 **직원 콘솔(staff)** 2개
  - `miri_credit/` — 신용/리스크 모델(학습·SHAP·피처 전처리·리뷰 시그널 `rv_`)
  - `data/` — 합성데이터 생성/검증
  - `MIRI Design System/` — 디자인 시스템 산출물(care-data 등)
  - `uiux-draft/` — UI/UX 초안
- **배포**: Vercel(프론트) + Railway(백엔드 Docker) + Anthropic Claude API.
- **언어**: 문서·주석·도메인 용어가 **한국어 중심**. (영문 컨벤션 도구는 이 점을 자주 놓침 — §4 참고)

---

## 2. 현재 자산 인벤토리 (정확한 경로 & 수치 — 실측값)

### 2.1 Hephaestus 코드맵 — `.agentlas/` (로컬 전용·git 미추적)

| 파일 | 정체 |
|---|---|
| `.agentlas/ontology-runtime.sqlite` (9.5MB) | ⭐ 코드맵 본체(검색 DB) |
| `.agentlas/ontology-gui/index.html` | 대시보드 |
| `.agentlas/map_query.py` | 의미검색 질의 도구 |
| `.agentlas/build_map.py` | 맵 생성 스크립트 |
| `.agentlas/ontology-runtime.json`, `ontology-sources.json` | 메타데이터 |

- **수치**: sources **407** · chunks **2,990** · entities **624** · **relations = 0** · memory_candidates 5. (2026-07-03 11:13~11:20 생성)
- **엔진 본체 위치**(프로젝트 밖): `C:\Users\KDA 6\.agentlas\hephaestus`
- **질의법**: `python .agentlas/map_query.py "찾을 내용" 8`
- **한계(중요)**: **relations=0** → 파일·개념 간 연결(구조) 정보가 **전혀 없다**. 즉 "무엇이 어디 있나"(의미검색)만 되고 "무엇이 무엇과 이어지나"(구조)는 못 준다. → 구조는 아래 graphify를 쓴다.

### 2.2 graphify 구조 그래프 — `graphify-out/` (로컬 전용·git 미추적) ★뼈대로 사용

| 파일 | 정체 |
|---|---|
| `graphify-out/graph.json` (2.3MB) | 노드/엣지 그래프 데이터 (nodes/links/communities) |
| `graphify-out/graph.html` (2.1MB) | 인터랙티브 시각화 |
| `graphify-out/GRAPH_REPORT.md` (57KB) | **사람이 읽는 요약 리포트 — 여기부터 읽어라** |
| `graphify-out/.graphify_extract/analysis/labels.json` | 파이프라인 중간 산출물 |

- **수치**: 노드 **2,456** · 엣지(관계) **3,457** · 커뮤니티 **210**(147 표시·63 생략). 대상 **610 파일·약 128만 단어**. 추출 품질 **93% EXTRACTED / 7% INFERRED**(추론 234엣지·평균신뢰도 0.74). (2026-07-03 11:32~11:34 생성)
- **강점**: 이게 **에이전트용 "지도"의 핵심 재료(의존 그래프)** 다. 리포트에 이미 **`Community Hubs (Navigation)`** 섹션과 한글 커뮤니티 라벨이 있다. 예:
  - `고객 API·판단 에이전트`, `직원앱 API 클라이언트`, `스코어 서비스·리스크평가`, `검증 서비스(L2)`, `거버넌스·동의·감사`, `RAG·벡터스토어`, `신용모델 원천→피처 전처리`, `신용모델 학습·SHAP`, `리뷰 시그널 스코어링(rv_)`, `직원화면 어댑터(enrich)`, `고객화면 어댑터`, `DB·상담신청/기록 API`, `추천 액션·금융카드`, `합성데이터 생성` …
- **질의/재생성**: 이 세션에는 `graphify` 스킬이 설치돼 있다. 구조 질문은 `/graphify`로 질의하거나 `GRAPH_REPORT.md`·`graph.json`을 직접 읽는다. 없으면 `/graphify`로 재생성.

### 2.3 repo 현재 상태 (AI-readiness 관련 실측)

- 루트 레이아웃: `Dockerfile · MIRI Design System · backend · data · docs · frontend · graphify-out · miri_credit · pydantic_ai_guide.md · uiux-draft`
- **`CLAUDE.md` 없음** (최근 삭제됨) · 루트 `README.md` 없음 · `AGENTS.md` 없음
- README 존재: `backend/README.md`, `data/README.md`, `frontend/customer/README.md`
- `ARCHITECTURE.md` 없음. 단, **`docs/architecture/`** 에 다이어그램 파일은 있음: `miri-architecture.svg`, `.png`, `.drawio` (※ `.md` 아님)
- **repo 내** `MEMORY.md` 없음 · `docs/adr/`·`docs/decisions/` 없음
  - (참고: Claude Code 전역 메모리는 `~/.claude/projects/.../memory/MEMORY.md`에 따로 있음 — 이건 개인용이고, 아래서 만들 **repo 커밋용 ADR/MEMORY**와는 별개다.)
- 테스트 있음: `backend/tests`, `miri_credit/tests` (→ 건강도 Step1 부분 충족, 긍정)
- `pyproject.toml`: `backend/`, `miri_credit/` 에 위치
- 없음: 모노레포 설정(turbo/nx/pnpm/lerna) · `.github/workflows` · `.husky` · `CODEOWNERS` · `evals/`
- 배포 CI는 **Vercel/Railway(외부)** — repo 안 `.github/workflows`로는 안 보임

---

## 3. 방법론 (강의 영상 요약 — 왜 이렇게 하는가)

### 3.1 핵심 멘탈 모델
- `CLAUDE.md` = **지침(헌법)**. 코드베이스 = **지형**. 지침이 좋아도 지형이 미로면 에이전트는 길을 잃는다.
- 에이전트는 **매 세션 처음** 들어온다 → 사람 기준("신입 1주")보다 빡빡. **첫 1분 안에 어디로 갈지** 명확해야.
- 에이전트 실패의 대부분은 코드 품질이 아니라 **탐색·이해 비용**. 준비 안 된 repo에선 **토큰 80%가 탐색, 20%만 수정** → AI-ready화 = 이 **80%를 수정 쪽으로 되돌리기**.

### 3.2 2단계 절차 (순서 절대적)
1. **Step 1 — Sanity(건강): 선결 조건.** 테스트 커버리지·데드코드 제거·컨벤션 일관성·코드 스멜.
   - 에이전트 시대 의미: 테스트=**셀프검증 신호** / 컨벤션 일관=**패턴 일반화** / 데드코드 제거=**잘못된 길 차단** / 스멜 제거=**나쁜 코드 복제 방지**.
2. **Step 2 — Cartography(지도): 가속 장치.**
   - ⚠️ **"sanity 없이 지도를 그리면 지도가 거짓말한다."** 건강하지 않은 코드 위 지도는 미로를 정답으로 박제.

### 3.3 지도(에이전트용)에 들어갈 4대 재료
1. **진입점** 2. **의존 그래프** 3. **도메인 용어집** 4. **가처스/안티패턴** (+ 빽빽·정확한 경로, 변경마다 갱신)

### 3.4 운영 루프
점수화(7카테고리) → **루브릭은 팀이 커스터마이즈**(절대적 아님) → ROI 도출 → **PR 생성 → 머지**("리포트만은 무의미, 반영이 핵심") → **주기화(크론잡)**.

### 3.5 `CLAUDE.md` 위생 규칙 (반드시 지킬 것)
- **"백과사전이 아니라 나침반"** — 얇게. 루브릭 권장: 모듈당 **~1,000토큰 / 25~35줄**.
- `CLAUDE.md`는 **매 세션 컨텍스트에 통째로 실리는 캐시 프리픽스** → 크게 박으면 팀 전체가 매번 토큰 지불.
- **세션 중간에 `CLAUDE.md`를 고치지 마라** — 캐시가 날아간다(프롬프트 캐시 5분 TTL). 항상 작업 끝나고 수정.
- 지식 배치: **`CLAUDE.md`**(얇은 헌법+포인터) / **모듈별 `CLAUDE.md`** / **`ARCHITECTURE.md`**(mermaid 의존 흐름) / **`MEMORY.md`·`docs/adr/`**(암묵지).

---

## 4. 적합성 판정 (자산 → 방법론 매핑)

**결론: graphify·Hephaestus 산출물은 CLAUDE.md 작성의 "백본"으로 적합. 단, 단독으론 불충분 + 순서 주의.**

| 지도 4대 재료 | graphify | Hephaestus | 판정 |
|---|---|---|---|
| **의존 그래프** | ✅ 엣지 3,457·커뮤니티 210 = 바로 이것 | ❌ relations=0 | **✅ 강함** |
| **내비게이션/모듈 지도** | ✅ `Community Hubs(Navigation)` 섹션 + 허브 노드 | ⚠️ 의미검색 보조 | **✅ 강함** |
| **진입점** | ⚠️ 허브=구조적 후보(해석 필요) | ⚠️ 질의로 위치 탐색 | ⚠️ 부분 |
| **도메인 용어집** | ⚠️ 커뮤니티 라벨(한글)=씨앗 | ⚠️ 엔티티 624=씨앗 | ⚠️ 부분(의미는 사람이) |
| **가처스/안티패턴(암묵지)** | ❌ | ❌ | **❌ 결여 → 팀에서** |

**반드시 지킬 3가지 주의**
1. **순서**: 두 산출물은 Step 2(지도) 도구다. **Step 1(건강)을 먼저/병행**하지 않으면 지도가 미로를 인코딩한다. (MiRi는 테스트가 있어 부분 충족은 됨.)
2. **distill, not dump**: `graph.json`(2.3MB·2,456노드)을 `CLAUDE.md`에 통째로 넣지 마라 → "나침반" 규칙·캐시 규칙 위반. **의존 그래프는 `ARCHITECTURE.md`로**, 위엔 **얇은 `CLAUDE.md`**.
3. **가처스는 자동 생성 불가**: "왜/폐기됐지만 유지/비직관적 실패 원인"은 구조·의미 추출기가 못 만든다 → **팀 인터뷰 → `docs/adr/`·`MEMORY.md`**.

> 영상이 "루브릭은 팀이 커스터마이즈하라"고 한 점은, 앞서 확인한 "jha0313 `ai-readiness-cartography` 스킬의 기본 루브릭은 MiRi(한국어·CLAUDE.md 부재·비 JS 모노레포)에 그대로 쓰면 부적합"과 정확히 일치한다. → 스킬을 쓰려면 **루브릭을 MiRi에 맞게 고쳐서**(§5 Phase 6) 쓸 것.

---

## 5. 실행 계획 (Phase 순서대로)

각 Phase = **목적 / 입력 / 작업 / 산출물 / 수용기준**. 위에서 아래로 순서대로.

### Phase 0 — 준비 & 자산 확인
- **목적**: 자산이 이 머신에 실제로 있는지 확인.
- **작업**:
  - `graphify-out/GRAPH_REPORT.md`, `graphify-out/graph.json` 존재 확인. 없으면 `/graphify`로 재생성.
  - `.agentlas/ontology-runtime.sqlite` 존재 확인(선택). 없어도 진행 가능(보조 도구).
- **수용기준**: `GRAPH_REPORT.md`를 열어 커뮤니티/허브 목록을 읽을 수 있다.

### Phase 1 — Step 1: 코드 건강 점검 (지도보다 먼저!)
- **목적**: 지도가 "거짓말"하지 않도록 지형을 먼저 정리/파악.
- **입력**: graphify 그래프(고립 노드·중복 커뮤니티 탐지에 활용), `backend/tests`·`miri_credit/tests`.
- **작업**:
  1. graphify로 **고립/저연결 노드**(진입점 없는 죽은 파일 후보)와 **의미상 중복돼 보이는 커뮤니티**를 뽑아 데드코드·중복 함수 후보 리스트 작성.
  2. **컨벤션 일관성** 훑기(backend Python vs frontend TS 네이밍/구조 패턴이 모듈 내 일관적인지).
  3. 테스트 커버리지 대략 파악(어느 모듈이 테스트 무방비인지).
- **산출물**: `docs/ai-ready/step1-health-notes.md` (데드코드·중복·컨벤션 이슈 목록 + 심각도).
- **수용기준**: "지도로 옮기면 안 되는(=먼저 지워야 할) 것" 목록이 존재한다. *심각한 미로 요소가 없다고 판단되면 그대로 Phase 2로.*
- **주의**: 대규모 리팩터링을 여기서 다 하지 말 것. **식별·기록**이 목적. 실제 정리는 별도 PR로.

### Phase 2 — `docs/ARCHITECTURE.md` 생성 (graphify distill)
- **목적**: 의존 그래프를 사람·에이전트가 읽는 문서로 증류. (영상 ROI: "mermaid 흐름도를 ARCHITECTURE.md에")
- **입력**: `GRAPH_REPORT.md`의 커뮤니티/허브, graphify 질의.
- **작업**:
  1. 210개 커뮤니티를 **상위 10~15개 서브시스템**으로 묶어 각각 1~2줄 설명(역할·진입 파일).
  2. 서브시스템 간 의존을 **mermaid** 로 그린다. 아래는 **검증 전 스켈레톤**(반드시 graphify로 실제 엣지 대조 후 수정):
     ```mermaid
     flowchart TD
       FE_C[고객앱 customer] --> API[백엔드 API·판단 에이전트]
       FE_S[직원 콘솔 staff] --> API
       API --> SCORE[스코어 서비스·리스크평가]
       API --> VERIFY[검증 서비스 L2]
       API --> GOV[거버넌스·동의·감사]
       API --> RAG[RAG·벡터스토어]
       API --> REC[추천 액션·금융카드]
       SCORE --> CREDIT[miri_credit 신용모델]
       CREDIT --> FEAT[원천→피처 전처리]
       CREDIT --> RV[리뷰 시그널 rv_]
       FEAT --> DATA[합성데이터]
       API --> ADP[화면 어댑터 enrich/고객·직원]
     ```
  3. 각 서브시스템의 **대표 진입 파일 경로**를 명시(graphify 허브 노드 기준).
- **산출물**: `docs/ARCHITECTURE.md` (개요 + mermaid + 서브시스템별 진입점 표).
- **수용기준**: "X를 바꾸면 무엇이 영향받나"를 이 문서만으로 1~2홉 안에 답할 수 있다. mermaid가 graphify 실제 엣지와 모순되지 않는다.

### Phase 3 — 루트 `CLAUDE.md` 작성 (얇게)
- **목적**: 에이전트가 첫 1분에 방향 잡게 하는 "헌법+지도 포인터".
- **작업(구성 요소, 25~40줄 목표)**:
  - 1줄 프로젝트 정체 + 대회 맥락.
  - **모듈 지도**: `backend/`·`frontend/(customer,staff)`·`miri_credit/`·`data/` 각 1줄 역할 + 진입 파일.
  - **자주 하는 작업별 시작 지점**(예: "스코어 로직 → `backend/...`", "신용모델 피처 → `miri_credit/...`").
  - **핵심 명령**(설치/실행/테스트) — ```bash 블록으로. (backend: uv/pytest, frontend: vite)
  - **포인터**: 구조는 `docs/ARCHITECTURE.md`, 결정/암묵지는 `docs/adr/`.
  - **가처스 요약 3~5줄**(있으면) — 상세는 ADR로.
- **산출물**: 루트 `CLAUDE.md`.
- **수용기준**: ~1,000토큰 이내. 파일 경로 참조가 **전부 실재**(할루시네이션 0). 나침반이지 백과사전 아님.

### Phase 4 — 모듈별 `CLAUDE.md`
- **목적**: 규모 큰 모듈에 국소 지도 제공(영상 ROI: "모듈 레벨 CLAUDE.md").
- **작업**: `backend/`, `frontend/customer/`, `frontend/staff/`(존재 시), `miri_credit/` 각각에 얇은 `CLAUDE.md` — 역할·진입점·수정 시 주의·관련 파일 3~5개·테스트 돌리는 법.
- **산출물**: 모듈별 `CLAUDE.md` 파일들.
- **수용기준**: 각 파일 얇음(≤~35줄). 상위 루트 CLAUDE.md와 중복 최소.

### Phase 5 — 암묵지 외부화: `docs/adr/` + `MEMORY.md`
- **목적**: 4대 재료 중 **가처스/용어집**을 사람에게서 뽑아 문서화.
- **작업**:
  1. 팀(특히 백엔드 최연준)에게 물을 **질문지** 작성: "왜 이렇게 짰나 / 폐기됐지만 유지 중인 것 / 자주 깨지는 지점 / 도메인 용어(차주, L1·L2 검증, `rv_` 피처, care-data, enrich 등) 정의".
  2. 답을 **ADR 형식**(`docs/adr/0001-*.md` …)과 **도메인 용어집**(`docs/GLOSSARY.md` 또는 ARCHITECTURE 내 섹션)으로 정리.
  3. repo 커밋용 `MEMORY.md`(선택) — 세션 노트/결정 로그.
- **산출물**: `docs/adr/` 다수 + 용어집.
- **수용기준**: graphify/Hephaestus로는 못 만들던 "왜"가 문서에 담김.

### Phase 6 — (선택) 루브릭 MiRi 맞춤 + 재채점 + 자동화
- **목적**: 개선 효과를 점수로 측정하고 지속.
- **작업**:
  1. `ai-readiness-cartography` 스킬 설치(`~/.claude/skills/`로 clone) — 현재 미설치.
  2. **루브릭을 MiRi에 맞게 수정**: 한국어 헤딩 인식, `.svg/.drawio`+graphify를 의존성 신호로 인정, `backend/frontend/miri_credit`를 모듈로 인식, 일반 `tests/`·외부 CI(Vercel/Railway) 인정. (`score.py`를 그 루브릭에 맞춰 재작성.)
  3. 재채점 → ROI를 **PR로 생성 → 머지**. 이후 **주기화**(2주~월 1회).
- **수용기준**: Phase 2~5 반영 후 점수가 이전(예상 AI-Hostile) 대비 상승. 리포트가 아니라 **PR이 머지됨**.

---

## 6. 제약 & 하지 말 것 (체크리스트)

- [ ] **순서 지키기**: 건강(Phase1)을 지도(Phase2~)보다 먼저. 미로를 정답으로 박제하지 말 것.
- [ ] **distill, not dump**: `graph.json`/`sqlite`를 `CLAUDE.md`에 통째로 붙여넣지 말 것. 의존 그래프는 `ARCHITECTURE.md`로.
- [ ] **CLAUDE.md는 얇게**(~1,000토큰/모듈). 나침반이지 백과사전 아님.
- [ ] **세션 중간에 CLAUDE.md 수정 금지**(캐시 파손). 작업 끝나고 커밋.
- [ ] **경로 할루시네이션 0**: CLAUDE.md/ARCHITECTURE.md의 모든 파일 경로가 실재하는지 검증.
- [ ] **가처스는 사람에게서**: 추측으로 지어내지 말고 팀 확인(Phase5).
- [ ] `.agentlas/`·`graphify-out/`은 **로컬 전용·git 미추적** — 커밋 산출물은 `docs/*`·`CLAUDE.md`뿐.
- [ ] 한국어 도메인 용어를 영문으로 임의 번역해 뜻을 왜곡하지 말 것.

---

## 7. 참조 (이 계획의 근거 요약)

- **방법론 출처**: 강의 영상(실벨 개발자) — "AI-Ready 코드베이스 = 에이전트가 길을 잃지 않는 코드베이스", 2단계(sanity→cartography), 지도 4대 재료, 루브릭 커스터마이즈, PR·주기화, 캐시(세션 중 CLAUDE.md 수정 금지).
- **스킬**: `github.com/jha0313/skills_repo/tree/main/ai-readiness-cartography` (7카테고리·100점·HTML 대시보드·`score.py` stdlib). 기본 루브릭은 MiRi에 부적합 → Phase 6에서 수정 후 사용.
- **구조 지도(뼈대)**: `graphify-out/graph.json`(2,456노드·3,457엣지·210커뮤니티), `GRAPH_REPORT.md`.
- **의미 검색(보조)**: `.agentlas/ontology-runtime.sqlite`(407파일·2,990청크·624엔티티·relations=0), `python .agentlas/map_query.py "질의"`.
- **적합성 요지**: 의존그래프·내비 ✅강함 / 진입점·용어집 ⚠️부분 / 가처스 ❌결여. → 산출물은 백본, 나머지는 사람 보강.

---

## 8. 새 세션 시작용 프롬프트 (복붙)

```
docs/CLAUDE_MD_작성계획서.md 를 열어 전체를 읽고, §0 오리엔테이션대로 착수해줘.
먼저 Phase 0(자산 확인)과 Phase 1(건강 점검)을 수행하고, 결과를 보고한 뒤 Phase 2로 넘어갈지 물어봐.
graphify-out/GRAPH_REPORT.md 를 구조 근거로 삼고, §6 제약을 반드시 지켜.
```
