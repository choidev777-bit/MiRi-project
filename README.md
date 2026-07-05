# MiRi (미리) — 소상공인 부실 선제예방 AI 에이전트

> **JB금융그룹 Fin:AI Challenge 출품작.** 관계금융의 AI 규모화 — 전북·전남 요식업 소상공인의
> 위기 신호를 **미리** 감지하고, 부실이 나기 전에 맞춤 지원으로 개입하는 조기경보(EWS) 에이전트.

**핵심 설계 철학: 결정적 코어 + LLM 가장자리.**
점수·등급·위기유형·상품 매칭은 전부 **결정적 모델·룰**이 판단하고, LLM은 그 결정값을
서술·코칭 톤으로 **설명만** 한다(결정·환각 금지). LLM 키가 없어도 결정적 폴백으로 100% 동작한다.

---

## 무엇을 하는 서비스인가

| | 고객(사장님) 트랙 | 직원(RM) 트랙 |
|---|---|---|
| 화면 | PWA 8페이지 (온보딩→홈→진단→상담→동의) | 콘솔 4페이지 (차주 큐→상담준비→기록→검증) |
| 보여주는 것 | 건강도 4축·4단계 상태, 코칭 톤 | 위험점수 0~100, SHAP 위험사유, 위기유형 |
| 숨기는 것 | **점수·등급·부실확률 — 3중 차단** (마스킹 SSOT + L1 validator + 후검증) | — |

한 문장 시나리오: *"고정비 미납·계좌 평잔 하락 신호가 잡힌 사장님을 D등급 큐에 올리고 →
위기유형(현금경색)에 맞는 정책자금을 결정적 룰로 매칭 → RM 상담 대본까지 생성 →
개입 후 점수 회복을 추적해 검증한다."*

## 아키텍처

```mermaid
flowchart TD
  FE_C["고객앱 (React+TS)"] -->|"tryApi(실패 시 mock 폴백)"| HUB
  FE_S["직원 콘솔 (React+TS)"] -->|"tryApi"| HUB
  HUB["FastAPI 허브 backend/app"]
  GOV["거버넌스 게이트<br>동의 fail-closed·감사·마스킹"] -.->|"guard_and_audit"| HUB
  HUB --> AGENT["판단 Judge<br>pydantic-ai + Claude"]
  HUB --> ACT["행동 Act<br>결정적 매칭 + RAG grounding"]
  HUB --> VER["검증 Verify<br>개입 KPI·ITS"]
  HUB --> IMP["개선 Improve<br>게이트 재학습"]
  AGENT & ACT & IMP --> BR["miri_credit_bridge (단일 관문)"]
  BR --> CORE["miri_credit 결정엔진<br>LightGBM×3 + SHAP + 위기유형 룰 + 매칭 룰"]
```

상세 지도(서브시스템 15개·파급 경로): [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

```
MiRi-project/
├── miri_credit/          # ① 결정엔진 — 조기경보 모델 + 매칭 룰 (Python 3.11 + uv)
├── backend/              # ② FastAPI 통합 허브 — 판단·행동·검증·개선·거버넌스·RAG
├── frontend/customer/    # ③ 고객앱 (React + TS + Vite)
├── frontend/employee/    # ④ 직원 콘솔 (React + TS + Vite)
├── data/                 # 원천 CSV·products.json (DB 시드·시연 데이터)
└── docs/                 # 아키텍처·설계 근거 문서
```

## 핵심 구성요소

### ① 조기경보 모델 (`miri_credit/`)

- **LightGBM 멀티호라이즌**: 3·6·12개월 부실확률(60일+ 연체, 카카오뱅크 논문 정의) 각각 예측
  → triage A/B/C/D + 예상 부실시점
- **피처 28개**: 금융행태(계좌평잔·고정비미납·연체이력) + 대안데이터(상권대비매출·프랜차이즈·
  배달앱 별점급락·이직건수) + **리뷰 하이브리드 rv_\* 5종**(LLM이 리뷰글→이진신호 추출→모델 피처)
- **SHAP 설명가능성**: 전역 중요도 + 차주별 로컬 기여 → 직원용 위험사유·완화요인 자연어 변환
  (지역·업종 등 차별 소지 피처는 사유 노출 억제)
- **위기유형 6종 결정규칙**: 로컬 SHAP → 현금경색·매출위기·부채과다·창업초기·운영불안·입지위기
  버킷 합산(룰, LLM 아님). 매핑 공백이면 유형을 지어내지 않고 "직원 검토" 폴백
- **결정적 매칭엔진**: 자격필터 → triage 게이트(D등급 신규대출 차단, fail-closed) → 자금용도 정렬.
  LLM은 이 결과에 추천 사유만 붙인다
- **What-if 시뮬레이션**: 피처 조정 → 점수 변화 즉시 재계산 (`whatif.py`)

데이터는 **합성 5,000건**(전북·전남 요식업) — 서울 상권분석서비스 실데이터(2021~2025)를
proxy 모수로 주입하고, 전북·전남 실업소 6.5만 곳 위치 데이터로 밀집도를 실측 반영.
모든 변수·가중치의 근거는 [데이터설계 근거서](miri_credit/docs/데이터설계_근거.md)에
[실증]/[통계]/[설계]/[가설] 표기로 추적 가능.

> ⚠️ **정직성 원칙**: 합성데이터 성능(OOF AUC ≈ 0.75)은 파이프라인 검증용이지 실전 예측력
> 증명이 아니다. 가중치는 부호·상대크기만 의미가 있고, 실데이터 전환 시 모델이 재추정한다.

### ② 백엔드 허브 (`backend/`)

- **판단(Judge)**: pydantic-ai 오케스트레이터. 모델 결정값을 tool로 주입, L1 `output_validator`가
  고객 트랙 점수 누설을 차단(`ModelRetry`), LLM 불가 시 결정적 폴백 서술
- **행동(Act)**: 결정적 매칭 결과 → LLM grounding 추천 사유 + RM 상담 대본 생성
- **RAG**: 로컬 bge-m3 임베딩 + 자체 벡터스토어. 용도는 제도 Q&A·추천 근거 문장뿐(매칭에 불개입)
- **검증(Verify)**: 개입 전후 비교·추세단절(ITS) 분석 — 직원 검증뷰
- **개선(Improve) — 검증→개선 루프**:
  - 루프 1(판단): 라벨 적재소(12개월 성숙 라벨) → **개입받은 차주 학습 제외**(treatment leakage
    차단) → 재학습 → **4과목 검증 게이트**(AUC·Brier·D비율·PSI) 통과 시에만 원자적 모델 교체+백업
  - 루프 2(행동): 개입 실적을 (위기유형×상품)로 집계하는 처방 성적표 엔진 — 최소표본 n≥5 게이트
- **거버넌스**: 필수 동의 철회 시 503(fail-closed) · append-only 감사로그 · PII 마스킹 ·
  고객 정보차단벽 · **판단 정책 변경 감사**(triage 경계·게이트 임계를 바꿔 배포하면 자동으로
  변경 이력이 감사로그에 남는다 — `policy_watch`)

### ③④ 프론트 (`frontend/`)

React + TypeScript + Vite ×2. `tryApi` 패턴 — 백엔드 부재 시 mock 폴백으로 시연 100% 동작.
화면 계약 SSOT는 각 앱의 `src/api/types.ts`(백엔드 어댑터가 이 타입을 확정 타깃으로 변환).

## 빠른 시작

```bash
# 0) 요구사항: uv(Python 3.11) + Node.js

# 1) 모델 아티팩트 생성 (최초 1회 — artifacts/는 gitignore)
cd miri_credit && uv run python src/build_artifacts.py

# 2) 백엔드
cd ../backend
uv sync
uv run python -m app.db.seed              # SQLite 시드
uv run uvicorn app.main:app --reload --port 8000

# 3) 프론트 (각각)
cd ../frontend/customer && npm install && npm run dev
cd ../frontend/employee && npm install && npm run dev
```

`.env`는 `backend/.env.example` 복사 — **`ANTHROPIC_API_KEY` 없이도 전부 기동**한다
(LLM 경로가 결정적 폴백으로 강등될 뿐).

```bash
curl http://localhost:8000/health
curl "http://localhost:8000/api/judge/B-HERO-001?audience=staff"
```

## 테스트

```bash
cd backend && uv run python -m pytest -q       # 백엔드 스위트 — LLM OFF 결정적·헤르메틱
cd miri_credit && uv run python -m pytest -q   # 모델·룰·개선루프 e2e 스위트 (24개 파일)
```

> bare `pytest` 금지 — 반드시 `uv run` (경로·인터프리터 고정).

## 기술 스택

| 영역 | 스택 |
|---|---|
| 모델 | Python 3.11 · LightGBM · SHAP · scikit-learn · pandas |
| 백엔드 | FastAPI · pydantic-ai(Claude) · SQLite(WAL) · sentence-transformers(bge-m3) · Logfire |
| 프론트 | React · TypeScript · Vite (고객앱은 PWA) |
| 배포 | Vercel(프론트 ×2) + Railway(백엔드 — 루트 `Dockerfile`, repo 전체가 빌드 컨텍스트) |
| 도구 | uv(패키지·런타임 고정) |

## 리포 규칙 (기여 시)

- 백엔드에서 miri_credit 접근은 `from app import miri_credit_bridge as mc` **단일 관문만**
  (miri_credit 내부는 bare import 관례 — 직접 import 시 ModuleNotFoundError)
- **점수 로직 재구현 금지** — 백엔드·프론트는 miri_credit 결정값을 wrap/표시만 한다
- 고객 트랙 응답에 점수·등급·확률 어휘 금지 (3중 차단이 테스트로 강제됨)
- 데이터 접근 엔드포인트는 `governance/gate.py`의 `guard_and_audit`로 감쌀 것
- 상세 작업 가이드: 각 디렉터리의 `CLAUDE.md` · [backend/README.md](backend/README.md)

## 팀

| 이름 | 역할 |
|---|---|
| 최연준 | 팀장 · 백엔드(FastAPI 허브·에이전트·거버넌스) |
| 이재용 | 조기경보 모델 · 매칭 룰 · 개선루프 (`miri_credit/`) |
| 김설빈 | 데이터 설계 · 원천 CSV · 상품 DB (`data/`) |
| 안치수 | 개선화면 데이터 명세 · 코호트 설계 |
