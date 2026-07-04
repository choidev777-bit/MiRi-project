# Step 1 — 코드 건강 점검 노트 (AI-Ready 사전 점검)

> 작성: 2026-07-03 · 근거: graphify 구조 그래프(2,456노드·3,457엣지) + 탐색 에이전트 3종(테스트/데드코드/컨벤션) 실측 + 교차 검증
> 목적: **지도(Phase 2~)로 옮기면 안 되는 것**의 식별·기록. 실제 정리는 별도 PR로.

## 요약 판정

**심각한 미로 요소 없음 → Phase 2 진행 가능.** Import cycle 0건, 레이어링(라우터→어댑터→서비스) 일관, 폐기 코드는 `_deprecated/`로 격리돼 있음. 단, 아래 **[H] 항목 2건은 지도 작성 전에 결정 필요**(지도가 존재하지 않는 문서를 가리키거나, 삭제 예정 문서를 박제할 위험).

---

## [H] 높음 — 지도 정합성에 직접 영향

### H1. 설계 문서 8종이 작업트리에서 삭제된 채 미커밋 (문서 포인터 단절)
- `docs/시스템아키텍처_최연준.md`, `docs/RAG구현_아키텍처_최연준.md`, `docs/API정합표_프론트연동_최연준.md`, `docs/API명세_고객화면_v1.md`, `docs/API명세_직원화면_v1.md`, `docs/백엔드_작업로드맵_최연준.md`, `docs/리뷰채점_지침.md`, `docs/AI에이전트_아키텍처_구현현황_최연준.md` — git HEAD엔 있으나 디스크에서 삭제됨(미커밋 `D`).
- **코드 docstring 26개 파일**이 이 문서들을 "시스템아키텍처 §7" 식으로 참조 중 (backend 20 + miri_credit 6).
- **결정 필요**: 삭제가 의도(문서 개편)인지 실수인지. 의도라면 지도(ARCHITECTURE.md)가 새 SSOT가 되고 docstring 참조는 점진 교체 대상. 실수라면 `git checkout -- docs/` 복원.

### H2. `데이터설계_정책자금대출추천_미리.md` — repo에 존재한 적 없는 참조
- `miri_credit/src/crisis_type.py`·`funding.py`·`matching.py`·`products.py` 등이 §4·§5·§6 조항까지 인용하지만, 이 파일은 **git 추적 이력 자체가 없음**(팀원 로컬 문서로 추정).
- 위기유형 6종·자금용도 매핑·자격필터의 근거 문서가 repo 밖 → Phase 5(암묵지 외부화)에서 원문 입수 또는 ADR로 요지 복원 필요.

---

## [M] 중간 — 데드코드·중복 (지도에서 제외/각주 처리할 것)

### M1. 데드코드 후보 (지도에 싣지 않음)
| 대상 | 판정 | 근거 |
|---|---|---|
| `uiux-draft/` (와이어프레임 md 4개, ~145KB) | 참조 0건 — 순수 참고자료 | 전 코드베이스 grep 무참조. 아카이브 후보 |
| `miri_credit/src/_deprecated/review_score.py` | 폐기 확정 (D1, 2026-06-13 명시) | import 0건. 삭제 가능. `_deprecated/` 격리는 잘 된 관행 |
| `pydantic_ai_guide.md` (루트, 3.1MB) | 프레임워크 문서 사본 | 코드 무참조. 에이전트 인덱싱에 노이즈 큼 — docs/ 이동 또는 삭제 후보 |
| `miri_credit/src/api_collector.py` | 휴면 (키 미발급·현재 미사용) | miri_credit/CLAUDE.md에도 "현재 미사용" 명시. 본선 대비 유지 |

- **오탐 기각**: `review_llm_extract.py`는 `backend/app/review/scorer.py:58`이 런타임 import하는 **활성 코드**. mock 파일들(`fixtures.ts`, `careData.ts`)도 `tryApi` 폴백(백엔드 없이 시연 100% 동작 설계)의 **의도된 활성 코드** — 데드코드 아님.

### M2. 중복 (구조적 — 인지만 하고 지도에 관계로 명기)
- **`MIRI Design System/care-data.js`(405줄) ↔ `frontend/employee/src/mock/careData.ts`(579줄)**: 같은 함수군(enrich·aiSummary·careActions·draftMessage…)의 JS/TS 이중 구현. 둘 다 활성(전자=디자인시스템 데모, 후자=직원앱 폴백). **TS판이 러닝 앱의 canonical** — 지도에 명시할 것.
- **고객앱 ↔ 직원앱 UI 컴포넌트**: shadcn 관례상 per-app 복사는 정상(`badge.tsx` byte-identical). 단 MIRI 자체 컴포넌트에 **드리프트 발생** — `EvidenceChip`(직원판에 `'ai'` variant 누락), `SignalBadge`(props·타입 상이). 공유 라이브러리 부재 신호. 당장 수정 아닌 기록.
- graphify의 중복 커뮤니티 신호(패키지 의존성 9↔10, TS설정 23↔24 등)는 **2개 앱 구조상 정상 중복** — 데드코드 아님.

## [M] 중간 — 테스트 무방비 지대

| 모듈 | 커버리지 | 비고 |
|---|---|---|
| `backend/tests/` (9파일) | STAGE 2~7 통합테스트 전부 존재. LLM OFF·시드 DB·헤르메틱 — 셀프검증 신호 우수 | `routers/verification.py`(스키마 체크 1건뿐)·`observability.py`·`persist 경로` 얕음 |
| `miri_credit/tests/` (18파일) | src 23모듈 중 18 커버(~78%) | 미커버: `persist.py`, `build_artifacts.py`, `build_seoul_dataset.py`, `api_collector.py`, `review_llm_extract.py` |
| `frontend/customer`·`frontend/employee` | **0%** — 테스트 러너 자체 미설치 (package.json에 test 스크립트 없음) | 에이전트가 프론트 수정 시 셀프검증 수단이 lint/build뿐 |
| `data/` | 검증 스크립트 없음 (정적 fixture) | 합성데이터 검증은 miri_credit 테스트가 담당 |
| CI | `.github/workflows` 없음 — 배포는 Vercel/Railway 외부 | 테스트 실행은 수동 (`uv run pytest`) |

## [L] 낮음 — 컨벤션 미세 불일치 (기록만)

1. **miri_credit bare import 관례** — `src/` 내부는 `import model` 식 bare import이며 백엔드는 `backend/app/miri_credit_bridge.py` 부트스트랩으로 이를 흡수. 관례가 bridge docstring과 miri_credit/CLAUDE.md에만 문서화됨 → **루트 CLAUDE.md 가처스 후보 1순위** (에이전트가 새 모듈 작성 시 ModuleNotFoundError 함정).
2. **CSV 인코딩 혼재** — `data/` 내 utf-8-sig(BOM) 5개 ↔ utf-8 9개. 어느 쪽이 canonical인지 규칙 미문서화(한국어 CSV는 utf-8-sig 로드 관례가 코드에 산재).
3. **서비스 파일 네이밍** — `governance/service.py` vs `rag/rag_service.py` 혼용. `credit_service.py`는 서브패키지 밖 단독 배치.
4. **직원앱 소소한 예외** — `components/layout/sidebarItems.ts`(camelCase, 유일한 PascalCase 이탈). API 클라이언트 명칭 `api/staff.ts`(디렉터리명은 employee, API prefix는 /api/staff — 용어 이원화).
5. ~~라우터·어댑터 중복 정의~~ — **오진 기각**: `routers/customer.py`는 `adapters/customer_screen.py`를 import만 함(정의는 어댑터에만 존재).

## 지도 작성 시 반영 사항 (Phase 2~4 체크리스트)

- [ ] 직원앱 경로는 **`frontend/employee`** (계획서의 `frontend/staff` 표기는 오기 — 경로 할루시네이션 주의).
- [ ] 루트 `README.md` 없음 확인(계획서 §2.3 정확). 루트엔 `pydantic_ai_guide.md`만 존재.
- [ ] `miri_credit/CLAUDE.md`가 **이미 존재(211줄)** — 루브릭(≤35줄)의 6배. Phase 4에서 처리 방침 결정(증류 vs 유지+루트에서 포인터만).
- [ ] `uiux-draft/`·`_deprecated/`·`pydantic_ai_guide.md`는 지도(ARCHITECTURE.md·CLAUDE.md)에 싣지 않음.
- [ ] care-data JS↔TS 이중 구현은 "TS=canonical, JS=디자인시스템 데모"로 관계 명기.
- [ ] 미커밋 변경 존재: `backend/app/agent/assistant.py`(+40/-4 — 2026-06-12 챗봇 데이터 그라운딩 수정과 diff 규모 정확히 일치, **그 수정이 아직 미커밋**이라는 뜻)·`.gitignore`(+.agentlas/·graphify-out/) — 커밋 필요하며 지도 커밋과 섞지 말 것.
- [ ] `feat/review-hybrid-rv` 브랜치는 main에 완전 병합됨(잔여 커밋 0) — rv_* 28피처 체계가 main 현행.
