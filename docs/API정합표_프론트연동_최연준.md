# 미리(Miri) — API 정합표 (명세 ↔ 프론트 types.ts ↔ 백엔드 스키마)

> 작성: 2026-06-11 / 최연준(백엔드)
> 계기: 안치수 프론트(`frontend/customer`·`frontend/employee`) 완성본 도착. 명세 두 문서를 100% 전사함.
> 목적: **필드 단위 3자 정합** — 어느 엔드포인트가 일치/손질/신규인지, 어댑터가 무엇을 변환하는지 고정.
> 짝 문서: [API명세_직원화면_v1](API명세_직원화면_v1.md) · [API명세_고객화면_v1](API명세_고객화면_v1.md) · [백엔드_작업로드맵](백엔드_작업로드맵_최연준.md)

---

## 0. 결론 요약

- **명세는 초기 커밋부터 있던 계약**(최연준 작성). 안치수 `types.ts`는 그 명세의 전사본 = **어댑터의 확정 타깃**. 더 이상 화면 스키마를 추측하지 않는다.
- 프론트는 `tryApi` mock 폴백이라 **백엔드 없이도 데모 100% 동작** → 정렬은 비블로킹, 단 본선 라이브 연동 위해 필수.
- 총 15개 엔드포인트: **완전일치 2 · 스키마 손질 4 · 신규 11**.

| 구분 | 엔드포인트 | 백엔드 현황 |
|------|-----------|------------|
| ✅ 일치 | `GET /api/customer/support` · `POST /api/staff/script:generate` | 그대로 |
| ⚠️ 손질 | `GET /api/staff/verification` · `GET·PATCH /api/customer/consent` · `POST /api/customer/connect` | 스키마/본문 수정 |
| 🆕 신규(어댑터 통합) | `GET /api/staff/borrowers` · `GET /api/staff/borrowers/{id}` | judge+action 통합 |
| 🆕 신규(라우터만, 테이블有) | `GET /api/staff/app-requests` · `POST …/{id}/status` · `*/api/staff/prep-records` | DB는 STAGE0에서 생성됨 |
| 🆕 신규(고객) | `me · diagnosis · home-signal · consult(POST·GET) · assistant` | 신규 도메인 |

---

## 1. ✅ 일치 — 그대로 사용

### ④ `GET /api/customer/support` → `SupportResponse`
| 화면(types) | 백엔드(`action/schemas.py:CustomerSupport`) | 일치 |
|---|---|---|
| `lead: string` | `lead: str` | ✅ |
| `cards[{purpose,title,desc}]` | `CustomerCard{purpose,title,desc}` | ✅ |
| `note: string` | `note: str` | ✅ |

### ⑤ `POST /api/staff/script:generate` → `ScriptResponse`
| 화면 | 백엔드(`ScriptResult`) | 일치 |
|---|---|---|
| req `{caseId, financeKeys, careKeys}` | 라우터 본문 동일 | ✅ |
| res `{script, draft}` | `{script, draft, llm_enabled}` | ✅ (`llm_enabled` 잉여키→프론트 무시) |

---

## 2. ⚠️ 손질 필요 — 4건

### ⑦ `GET /api/staff/verification` — **`model{}` 추가**
| 화면(`VerificationData`) | 백엔드(`VerificationResponse`) | 조치 |
|---|---|---|
| `kpi{intervened,better,progress,worse,avgChange,auc}` | `VerificationKpi` 동일 | ✅ |
| `rows[{borrowerId,name,grade,before,after,result,next}]` | `VerificationRow` 동일 | ✅ |
| **`model{auc,recall,precision,updatedAt,version}`** | **없음** | 🔴 **추가** |
| (없음) | `causal`, `meta` | 잉여키→프론트 무시(유지 OK) |

> `model` 공급원: STAGE 5 `ModelCard`(`auc12m→auc`, `trainedAt→updatedAt`, `version→version`).
> ⚠️ `recall`·`precision`은 `ModelCard`에 없음(`metrics`는 auc/ap만) → **데모 상수**로 채우거나 `ModelCard`에 필드 추가.

### ⑧ `GET /api/customer/consent` — 응답 모양 차이(GET은 호환)
| 화면(`ConsentResponse`) | 백엔드(`ConsentStatus`) | 조치 |
|---|---|---|
| `groups[{id,label,required,agreed,items[{name}]}]` | `groups[{id,label,required,agreed,items[{scope,name,required,granted,updated_at}]}]` | ⚠️ 백엔드 `items`가 필드 많음 → 프론트 무시(GET 호환). 단 `groups[].id`는 `req\|data\|opt` 일치 확인 |
| (없음) | `borrower_id, consent_known, service_active, …` | 잉여키→무시 |

### ⑧ `PATCH /api/customer/consent` — **본문 불일치(시맨틱 변경)**
| 화면(`ConsentPatchRequest`) | 백엔드(`patch_consent`) | 조치 |
|---|---|---|
| `{id, agreed}` (그룹 단위 토글) | `{scope, granted}` (스코프 단위) | 🔴 **본문/시맨틱 변경** — 그룹 id(`req/data/opt`)를 받아 그룹 내 전 스코프를 일괄 토글하도록 래핑 |

> 프론트는 그룹 토글만 한다. 백엔드 스코프 단위 로직은 유지하되, 라우터가 `group id → 스코프 집합` 펼쳐 호출.

### ⑧ `POST /api/customer/connect` — **응답 불일치**
| 화면(`ConnectResponse`) | 백엔드(`post_connect`) | 조치 |
|---|---|---|
| `{ok, connection{id,name,desc,state}}` | `ConsentStatus` 반환 | 🔴 **응답 래핑 변경** — grant 후 해당 연결 1건을 `{id,name,desc,state:'done'}`로 반환 |
| req `{id}` (bank\|sales\|area\|ext) | `{id}` 동일 | ✅ |

---

## 3. 🆕 신규(어댑터 통합) — 핵심 작업

### ② `GET /api/staff/borrowers/{id}` → `BorrowerDetail` ★최대 작업
지금 `/api/judge/{id}`(점수·ai·shap)와 `/{id}/recommendation`(finance·careActions)으로 **쪼개짐**. 어댑터가 **하나로 합쳐** `BorrowerDetail` 반환.

| 화면 필드 | 백엔드 출처 | 변환 규칙 |
|---|---|---|
| `score` 0~100 | `RiskScore.score_12m` 0~1 | `round(×100)` (위험축) |
| `grade` A/B/C/D | `triage` | 패스스루 |
| `delta` | scores.csv 전월−당월 | ×100 차분 |
| `arche` 8종 | `crisis_type` 6종 | **§5 매핑표** (1개 대표값) |
| `forecast{m3,m6,m12}` | `score_3m/6m/12m` | 각 ×100 |
| `trend[12]` | build_scores 월별 | ×100 정수 배열 |
| `horizon` | `expected_default_time` | 문자열 대응 |
| `shap[{name,impact,dir}]` | `contribs_borrower` SHAP | `name`=피처 한글라벨(`feature_labels`), `impact`=정규화 0~100, `dir`=up/down |
| `reasons[]` | SHAP top + 템플릿 | 1~2줄 |
| `evidence{sales,market,finance}` | 피처 그룹 | 각 `[지표,값,출처]` 3원소 |
| `ai` | **LLM**(`JudgeNarration.summary`) | 케어 톤 |
| `finance[{key,type,title,tag,reason,lead}]` | `FinanceCard` | `product_type→type`(loan/gov/extend/restart), `product_id→key`(카탈로그 8종) |
| `careActions[{key,title,desc,basis,on}]` | `CareAction` | 그대로 |
| `draft` | **LLM** | 고객 안내 초안 |
| `checklist[{key,text}]` | (프론트 상수 가능) | 명세 §3=프론트 고정 4문항 → 백엔드 생략 가능 |

> ⚠️ `BorrowerDetail extends BorrowerSummary` → ①목록 요약 필드(아래)를 모두 포함해야 함.

### ① `GET /api/staff/borrowers` → `BorrowerListResponse`
포트폴리오 90곳 요약. 도넛/지도/사유집계는 프론트가 `items`로 직접 계산.

| 화면(`BorrowerSummary`) | 백엔드 출처 | 변환 |
|---|---|---|
| `id,name,owner,store,biz,region,rm` | DB 차주 프로필 | 패스스루 |
| `score,delta,grade,arche` | 위 ② 규칙 동일 | 배치 변환(90건) |
| `status` | DB `borrowers.status` | new/confirmed/preparing/done/reopen |
| `reasonLead` | SHAP top1 라벨 | 1줄 |
| `action{key,label}` | 위기유형/등급 → 1차 액션 | 분기 규칙 |
| Query `?filter=attn\|mine\|all\|D\|C\|B\|A`·`?rm=` | — | 서버 필터 |

---

## 4. 🆕 신규(라우터만 — DB 테이블은 STAGE 0에서 생성됨)

### ③ `GET /api/staff/app-requests` → `AppRequestsResponse`
`app_requests` 테이블(STAGE0) → `items[{borrowerId,at,topic,msg}]`. 고객 ⑤가 적재한 신청을 직원에 노출.

### ④ `POST /api/staff/borrowers/{id}/status` → `StatusChangeResponse`
req `{status}` → res `{id,status}`. `borrowers.status` 업데이트 + 감사로그(거버넌스 게이트).

### ⑥ `*/api/staff/prep-records` (GET 목록·GET {id}·POST·PATCH {id}) → `PrepRecord`
프론트 `localStorage('miri_prep_records_v7')` → `prep_records` 테이블(STAGE0) 승격. 스키마는 명세 §2-⑥ `PrepRecord` 그대로. `finance[]`는 저장 시점 스냅샷.

---

## 5. 🆕 신규(고객 어댑터)

### ① `GET /api/customer/me` → `CustomerMe`
`{store(마스킹), loyalty, connections[]}`. 사업자번호·주소 **마스킹은 백엔드 책임**(거버넌스). `connections[].state`=동의 상태 투영.

### ② `GET /api/customer/diagnosis` → `Diagnosis` ★고객측 핵심 어댑터
| 화면 | 모델 출처 | 변환 |
|---|---|---|
| `status` safe/watch/caution/consult | `triage` A/B/C/D | 1:1, **숫자 동반 금지** |
| `assess[].score` 0~100 **건강도** | SHAP 피처그룹 기여도 | **반전**(`건강도≈100−위험`). 4축(매출흐름/거래지속성/상환성실도/현금흐름)으로 묶기 |
| `assess[].state` safe/watch/caution | 위 score 구간 | 3단계 |
| `assess[].desc`,`why[]` | `contribs_borrower` top | **고객 친화 LLM** 자연어 |
| `sales6,areaCompare` | 카드매출·상권 | 만원 단위 / 맥락 톤 |

> ⚠️ 미해결: **건강도 4축 ← SHAP 피처 묶음 규칙**(명세 고객 §4-2, 이재용 협의).

### ③ `GET /api/customer/home-signal` → `HomeSignal`
`crisis_type` 1건을 **코칭 톤**으로 LLM 자연어화. `{headsup, signalSheet{rows,chips}}`. "−180만원 예측" 식 단정 금지(로드맵 §8).

### ⑤ `POST /api/customer/consult` → `ConsultResponse` ★직원앱 연결
req `{purpose,method,time,memo}` (enum 명세 §2-⑤) → `app_requests` 적재 → res `{ok,request,nextSteps}`. **자동발송 없음(HITL)**. 이 레코드가 직원 ③에 노출.

### ⑥ `GET /api/customer/consult` → `ConsultHistory`
`{history[{id,purpose,method,date,status,statusLabel}]}`.

### ⑦ `POST /api/customer/assistant` → `AssistantResponse` = **STAGE 3 챗봇**
req `{context,question}` → res `{answer,evidence,cta{go,label}}`. 오케스트레이터 재사용(audience=customer 마스킹). **점수·등급 답변 금지**.

---

## 6. 위기유형 6 → arche 8 매핑 (확정 후보 — types.ts union으로 화면측 고정됨)

| 모델 crisis_type | → arche(8종 고정) | 비고 |
|---|---|---|
| 현금경색 | `cashgap` | 직접 |
| 매출위기 | `sales` | 직접 |
| 부채과다 | `card` | 한도근접 흡수 |
| 창업초기 | `newstore` | 직접 |
| 운영불안 | `cost` | 고정비 흡수 |
| 입지위기 | `seasonal` | ⚠️ 임시흡수 — 김민기 라벨 협의 |
| (triage A·위기 [] ) | `stable` | 안정 |

> arche 8종 = `cashgap·sales·cost·settle·seasonal·card·newstore·stable` (types.ts union·명세 §3 REASON_LABEL로 **확정**).
> `settle`(정산지연)은 현재 6종에 직접 대응 없음 → 매핑 미사용(필요 시 운영불안 분기).

---

## 7. 미해결 · 협의 안건 (명세 §4 + 신규)

| # | 안건 | 상태 | 담당 |
|---|------|------|------|
| 1 | 앵커 이름: `park` 박진설 ↔ 스파인 박진철 | 기존 | 안치수↔최연준 |
| 2 | 앵커 상태: 고객앱 caution(C) ↔ 스파인 D | 기존 | 팀 |
| 3 | arche6↔8 표시 라벨(입지위기→seasonal 등) | 화면측 union은 확정, 라벨만 | 최연준↔김민기 |
| 4 | 건강도 4축 ← SHAP 피처 묶음 | 신규 | 최연준↔이재용 |
| 5 | `verification.model.recall/precision` 출처 | 신규(ModelCard에 없음) | 최연준 |
| 6 | consent PATCH 그룹토글 / connect 응답 래핑 | 신규(손질) | 최연준 |
| 7 | 인증: `X-RM-Id`/`X-Borrower-Token`(데모) → 본선 토큰 | 기존 | 최연준 |
</content>
</invoke>
