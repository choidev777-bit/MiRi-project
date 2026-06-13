# 미리(Miri) 백엔드 — 통합 허브

JB금융그룹 Fin:AI Challenge 출품작 「미리」의 FastAPI 통합 허브 (최연준 / 팀장·백엔드).
이재용 `miri_credit/`(판단·행동 결정엔진)을 **wrap**하고, 그 위에 오케스트레이터·RAG·
거버넌스·검증/개선·스키마 어댑터를 얹는다. **점수 로직은 재구현하지 않는다.**

> 설계 문서: [docs/시스템아키텍처](../docs/시스템아키텍처_최연준.md) ·
> [docs/백엔드_작업로드맵](../docs/백엔드_작업로드맵_최연준.md) ·
> [docs/RAG구현](../docs/RAG구현_아키텍처_최연준.md)

## STAGE 0 — 서버 틀

| 구성 | 파일 | 내용 |
|------|------|------|
| miri_credit import 배선 | `app/miri_credit_bridge.py` | src를 sys.path에 부트스트랩(이재용 코드 0줄 수정) |
| ScoreService 상주 | `app/credit_service.py` | 앵커월 2025-10 피처스토어 + 모델 1회 로드 |
| FastAPI | `app/main.py` | lifespan에서 관측·DB·모델 기동, `/health` |
| SQLite | `app/db/schema.sql`·`database.py` | 7테이블(차주·동의·감사로그·개입·상품·app_requests·prep_records) |
| 관측 | `app/observability.py` | Logfire configure + instrument_pydantic_ai/fastapi |

## STAGE 1 — 판단 오케스트레이터

Pydantic AI + Claude Sonnet 4.6. 이재용 `assess_borrower`를 `@agent.tool`로 감싸고,
LLM은 결정값을 케어 톤으로 **설명만** 한다(결정·환각 금지).

| 구성 | 파일 | 내용 |
|------|------|------|
| DI 컨테이너 | `app/agent/deps.py` | `MiriDeps`(ScoreService·audience·사전계산 assessment) |
| 피처 라벨 | `app/agent/feature_labels.py` | SHAP 영문→한글(이재용 `REASON_TEMPLATES` SSOT 재사용) |
| 입출력 스키마 | `app/agent/schemas.py` | `JudgeNarration`(LLM 출력)·`JudgeResponse`(봉투) |
| 에이전트 | `app/agent/orchestrator.py` | Agent·`assess_borrower` tool·L1 `output_validator`·audience 프롬프트 |
| 실행 배선 | `app/agent/runner.py` | `run_judge` — LLM 가용성 기반 안전 강등 + 결정적 폴백 서술 |
| 엔드포인트 | `app/routers/judge.py` | `GET/POST /api/judge/{borrower_id}` (실시간 단건 판단) |

설계 특징:
- **결정적 진실원천 우선**: runner가 LLM 호출 전 `assess_borrower`로 결정값을 산출 →
  도구는 그 값을 재사용(드리프트 0), validator는 결정값 기준으로 검증.
- **L1 즉시검증**: 고객 트랙 점수·등급 노출 차단 / 위기유형 비면 폴백 강제 → `ModelRetry`.
  retries 소진·모델 오류 시 결정적 폴백 서술로 **안전 종료**(데모 항상 동작).
- **audience 분기**: `staff`=triage·0~100 노출 / `customer`=4단계 상태만(숫자·등급 마스킹).
- **LLM 키 없어도 동작**: `ANTHROPIC_API_KEY` 없으면 `llm_enabled=false` + 결정적 서술.

```bash
curl "http://localhost:8000/api/judge/B-HERO-001?audience=staff"
curl -X POST http://localhost:8000/api/judge/B-HERO-001 \
     -H "Content-Type: application/json" \
     -d '{"audience":"customer","question":"받을 수 있는 지원이 있나요?"}'
```

## STAGE 5 — 개선(재학습 배관) · ★MVP=뼈대만

> 결정(2026-06-11): 합성 더미로는 '실제 개선'을 입증할 수 없다 → 예선=**재학습 배관(seam)+AUC
> 로깅 골격**, 본선=실데이터 연결 후 본구축. **"개선 실증" 주장 금지**(비과장). 모든 응답에 disclaimer.

| 구성 | 파일 | 내용 |
|------|------|------|
| 데이터소스 seam | `app/improve/datasource.py` | `DataSource` Protocol — fixed(예선)/real(본선 stub). RAG `VectorStore`와 동일 추상화 |
| 재학습 | `app/improve/retrain.py` | `retrain(snapshot)→AUC`. 이재용 `model.train`/`persist` wrap(점수로직 0줄). 기본 dry-run |
| 스냅샷 비교 | `app/improve/compare.py` | t0(과거 절반) vs t1(전체) AUC — **메커니즘 시연(인과 아님)** |
| 서비스 | `app/improve/service.py` | 모델 카드(=검증뷰 `kpi.auc` 원천) + `model_runs` 이력 + Logfire 계측 |
| 엔드포인트 | `app/routers/improve.py` | `GET /api/staff/improve/status` · `POST …/retrain` · `POST …/compare` |

```bash
curl http://localhost:8000/api/staff/improve/status
curl -X POST http://localhost:8000/api/staff/improve/retrain -H "Content-Type: application/json" -d '{"nFolds":2,"sampleN":600}'
```

## STAGE 6 — 거버넌스(동의·감사·마스킹)

동의 체크 → 감사로그 → 마스킹/정보차단벽을 **모든 데이터 접근에 두르는 가로축**. `GovernanceService`가
단일 관문, `guard_and_audit`(gate)가 라우터 미들웨어로 판단/추천/대본/고객지원/리뷰신호를 감싼다.

| 구성 | 파일 | 내용 |
|------|------|------|
| 동의 판정 | `app/governance/consent.py` | **필수 동의 철회→service_stop(503)**. 기록 부재(미온보딩)는 철회와 구분(unverified 통과) |
| 감사로그 | `app/governance/audit.py` | append-only(누가·언제·왜·무엇을). best-effort(흐름 비차단), KST |
| 마스킹/차단벽 | `app/governance/masking.py` | PII 마스킹 + 고객 트랙 점수·등급 키 제거(순수함수 SSOT) |
| 게이트 | `app/governance/gate.py` | `guard_and_audit` — 동의 확인+감사+차단. judge/action 라우터에 부착 |
| 엔드포인트 | `app/routers/governance.py` | 고객 동의(⑧) `GET/PATCH /api/customer/consent`, `POST …/connect`, `GET …/data-usage`, 직원 `GET /api/staff/borrowers/{id}/consent` |

```bash
curl http://localhost:8000/api/customer/consent          # 동의 현황(groups)
# 필수 동의 철회 → 이후 분석 요청이 503(service_stop)
curl -X PATCH http://localhost:8000/api/customer/consent -H "Content-Type: application/json" -d '{"scope":"privacy","granted":false}'
```

## STAGE 7 — 리뷰 하이브리드 (rv_* 모델 반영, 2026-06-13 D1·D2·D8)

rv_* 5신호를 합성 재학습으로 **모델에 반영**(23→28피처, `modelIntegrated=true`). 신호 레이어는
그 rv_* 추세를 화면(E3/E4)에 **근거로 시각화**한다(점수 판단의 SHAP 사유를 보강·교차검증).

| 구성 | 파일 | 내용 |
|------|------|------|
| 신호 레이어 | `app/review/signal_layer.py` | `heroes_reviews_signals.csv` → 월별 rv_* 추세(결정적). 위기유형 매핑 |
| 신호 추출 | `app/review/scorer.py` | 리뷰 1건 → 5 이진 선행신호 — 이재용 `review_llm_extract` 재사용 + 키 없으면 결정적 키워드 폴백 (1~5 운영건강도 트랙은 D1로 폐기) |
| 엔드포인트 | `app/routers/review.py` | `GET /api/staff/borrowers/{id}/review-signals` · `POST /api/review/extract` (구 `POST /api/review/score`는 D1로 제거) |

## 사전 준비

`miri_credit`의 모델 아티팩트(`artifacts/`는 gitignore)를 먼저 생성:

```bash
cd ../miri_credit
uv run python src/build_artifacts.py        # → artifacts/model_latest/
```

## 실행

```bash
cd backend
uv sync                                      # 의존성 설치(.venv 생성)
uv run python -m app.db.seed                 # 더미데이터 → SQLite (스키마 검증 겸, model_runs 등 신규 테이블 생성)
uv run uvicorn app.main:app --reload --port 8000
uv run python -m pytest -q                   # 테스트(STAGE 2·5·6·7 결정적 스위트, LLM off)
```

확인:

```bash
curl http://localhost:8000/health
curl http://localhost:8000/health/score/B-HERO-001   # 모델 어휘 원본(어댑터 전)
```

> `/health/score`는 STAGE 0 스모크용이며 **모델 어휘(0~1·triage·crisis_type 6종)**를
> 그대로 노출한다. 화면 어휘(0~100·arche 8종) 변환은 STAGE 4 스키마 어댑터 담당.

## 환경

- uv + Python 3.11 (miri_credit 정합). `uv run` 필수.
- 자체 `.venv`. miri_credit은 패키지 의존이 아니라 **경로 의존**(bridge가 sys.path 주입).
- `.env`는 `.env.example` 복사. LLM/Logfire 키 없어도 STAGE 0은 기동(관측 무전송).
