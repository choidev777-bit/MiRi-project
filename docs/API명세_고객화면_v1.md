# 미리(Miri) — 고객 앱 API 명세 v1 (프론트 연동용)

> 작성: 최연준(백엔드) → 안치수(프론트). 기준 산출물: `MIRI Design System/MIRI 고객앱 데모.html`(2026-06-10 김민기).
> 짝 문서: [API명세_직원화면_v1.md](API명세_직원화면_v1.md). **직원앱과 표시 원칙이 정반대이므로 §0을 반드시 먼저 읽을 것.**

---

## 0. 시작 전 반드시 읽을 것 (4가지)

1. **점수·등급 절대 노출 금지** (거버넌스 STAGE 3 강제). 고객 화면엔 `score_12m`·`triage D`·"부실확률" 같은 모델 내부값을 **숫자로 절대 내보내지 않는다.** 백엔드는 **4단계 상태값**(`safe/watch/caution/consult`)과 **항목별 건강도**만 보낸다. "위험"이 아니라 "미리 챙기면 좋은 점"으로 프레이밍.
2. **건강도 점수는 축이 반대다.** 진단 화면의 항목별 `score` 0~100은 **높을수록 좋음**(건강도). 직원앱의 `score` 0~100(높을수록 위험)과 **정반대 축**이다. 어댑터에서 뒤집어 변환한다(`건강도 ≈ 100 − 위험기여도`).
3. **단일 사용자 컨텍스트.** 고객앱은 로그인한 본인(데모: 박진철/정읍 한식당)만 본다. 차주 id는 **인증 세션에서 도출**, URL 경로에 넣지 않는다(`/api/staff/borrowers/{id}`와 다름).
4. **실시간·일별 데이터는 UX 레이어(하드코딩).** "오늘 매출 874,000원·결제 23건·방금 들어온 결제"는 **모델에 없는 데이터**다(모델은 월별 점수만, 일별 잔고·실시간 결제 예측 없음 — 로드맵 §8 경고와 동일). 데모에선 프론트 목업으로 두고, 백엔드가 쏘지 않는다(§3).

### 공통 규약
- Base URL: `/api/customer`
- 인증: 데모는 `X-Borrower-Token`(본인 세션 토큰, 박진철로 고정 발급). 경로에 id 없음.
- 응답: `200 OK` + JSON. 에러 `{ "error": { "code": "...", "message": "..." } }`.
- **상태 enum**: `safe`(안정) / `watch`(관찰) / `caution`(주의) / `consult`(집중지원). triage A/B/C/D ← 1:1 변환하되 **D를 화면엔 "집중지원 필요"로만** 표기, 숫자 동반 금지.
- 모든 응답은 **동의 범위 내 데이터만** 포함(거버넌스 필터 통과분). 미동의 항목은 필드 자체를 비우거나 `consented:false`로 표시.

---

## 1. 화면 ↔ 엔드포인트 매핑

| 고객 화면 | 함수(데모) | 사용 엔드포인트 | 비고 |
|---|---|---|---|
| 온보딩 1 (서비스 소개) | `screenOnboard1` | — | 전량 정적(§3) |
| 온보딩 2 (매장 확인) | `screenOnboard2` | ① 내 정보 | JB 등록정보 로드 |
| 온보딩 3 (정보 동의) | `screenOnboard3` | ⑧ 동의 | 거버넌스 |
| 온보딩 4 (데이터 연결) | `screenOnboard4` | ⑧ 연결 | 거버넌스 |
| 홈 | `screenHome` | ③ 홈 신호 | 매출/결제카드는 §3 목업 |
| 진단(가게 흐름 점검) | `screenDiagnosis` | ② 진단 | ★핵심 |
| 부담 줄이는 방법 | `screenSupport` | ④ 추천 | match+LLM 고객톤 |
| 상담 신청 | `screenConsult` | ⑤ 상담신청(POST) | →직원앱 연결 ★ |
| 상담 완료 | `screenComplete` | (⑤ 응답 재사용) | |
| 내 정보 | `screenInfo` | ① 내 정보 · ⑥ 상담내역 | loyalty 포함 |
| 동의 범위 | `screenConsentDetail` | ⑧ 동의(조회) | |
| AI 도우미 시트 | `openAI`/`aiAsk` | ⑦ 챗봇(POST) | 오케스트레이터 |
| 신호 시트 | `openSignalSheet` | ③ 홈 신호(재사용) | |

이재용 모델 진입점: **② = `assess_borrower()`→`RiskAssessment`** (단, 점수→상태/건강도로 마스킹) / whylist·신호 = `contribs_borrower()`+`shap_to_crisis_type()` 자연어화 / ④ = `match_for_borrower()`+`funding_plan()`+LLM(고객 톤) / ⑦ = 오케스트레이터 LLM(Sonnet 4.6).

---

## 2. 🟢 백엔드 제공 엔드포인트 (내가 쏨)

### ① 내 정보 — `GET /api/customer/me`
온보딩2(매장 확인) + 내정보(매장정보·거래연차·연동상태)에 사용.

```json
{
  "store": { "name": "정읍 한식당", "owner": "박진철", "biz": "한식", "region": "전북 정읍시", "since": "2019.03", "bizNoMasked": "123-**-****", "addrMasked": "전북 정읍시 수성동 ***" },
  "loyalty": { "years": 5, "sinceYear": "2019" },
  "connections": [
    { "id": "bank", "name": "전북은행 대출·계좌 정보", "desc": "대출·계좌·상환 정보", "state": "done" },
    { "id": "sales", "name": "운영·매출 데이터", "desc": "월매출·원가·순익 흐름", "state": "done" },
    { "id": "area", "name": "상권·공공 데이터", "desc": "상권·인구 변화", "state": "done" },
    { "id": "ext", "name": "리뷰·채용 등 공개 운영 신호", "desc": "공개 정보 있을 때만 참고", "state": "none" }
  ]
}
```
> `state`: `done`(연결됨) / `connect`(연결 필요) / `none`(선택·미연결). 마스킹은 백엔드 책임(사업자번호·주소).

### ② 진단 — `GET /api/customer/diagnosis` ★핵심
가게 흐름 점검 화면 전체. **여기가 모델 출력을 고객 어휘로 마스킹하는 핵심 어댑터.**

```json
{
  "status": "caution",
  "statusLine": "부담이 커지기 전에 점검해볼 시점이에요",
  "lead": "매출과 비용 흐름을 함께 점검해볼 시점이에요",
  "summary": "지난달보다 매출은 낮아지고 고정비 부담은 조금 커졌어요. 다만 거래·상환 관계는 탄탄해서, 지금 점검하면 충분히 대비할 수 있어요.",
  "assess": [
    { "key": "sales",   "name": "매출 흐름",   "state": "watch",   "score": 64, "desc": "최근 3개월 매출이 완만히 줄었어요." },
    { "key": "tenure",  "name": "거래 지속성", "state": "safe",    "score": 88, "desc": "전북은행과 5년째 거래를 이어오고 있어요." },
    { "key": "repay",   "name": "상환 성실도", "state": "safe",    "score": 95, "desc": "대출 상환을 한 번도 늦춘 적이 없어요." },
    { "key": "cashflow","name": "현금흐름",     "state": "caution", "score": 56, "desc": "고정비 부담이 늘어 여유가 조금 줄었어요." }
  ],
  "sales6": [ {"m":"1월","v":1520},{"m":"2월","v":1480},{"m":"3월","v":1510},{"m":"4월","v":1390},{"m":"5월","v":1350},{"m":"6월","v":1280} ],
  "salesUnit": "만원",
  "areaCompare": [
    { "k": "월매출 흐름", "mine": "-8%", "area": "-5%", "note": "주변도 함께 둔화되는 흐름" },
    { "k": "고정비 비중", "mine": "38%", "area": "31%", "note": "내 매장이 조금 높은 편" },
    { "k": "단골 재방문", "mine": "41%", "area": "36%", "note": "단골이 탄탄한 편이에요" }
  ],
  "areaScope": "정읍 · 한식 기준",
  "why": [
    { "tag": "매출",   "lead": "최근 6개월 완만히 감소", "detail": "월 평균 약 3%씩 줄어들었어요." },
    { "tag": "고정비", "lead": "비중이 늘어났어요",       "detail": "임대료·재료비 등이 매출 대비 높아졌어요." },
    { "tag": "상권",   "lead": "주변도 함께 둔화",         "detail": "인근 한식 상권이 전반적으로 완만한 흐름이에요." }
  ],
  "whyFoot": { "evidence": "카드매출·정산·상권", "scope": "매출·상권" }
}
```

**어댑터 변환 규칙(②):**
| 화면 필드 | 모델 출처 | 변환 |
|---|---|---|
| `status` | `triage` A/B/C/D | A→safe·B→watch·C→caution·D→consult. **숫자 동반 금지** |
| `assess[].score` | SHAP 피처 그룹 기여도 | **건강도 = 높을수록 좋음**(위험기여도 반전). 매출흐름/거래지속성/상환성실도/현금흐름 4개 축으로 SHAP 피처 묶기 |
| `assess[].state` | 위 score 구간 | safe/watch/caution |
| `assess[].desc`, `why[]` | `contribs_borrower()` top features | 피처→**고객 친화 자연어**(직원앱 한글 라벨보다 더 부드럽게, LLM) |
| `sales6` | 카드매출 월별 | 만원 단위 |
| `areaCompare` | 상권·공공 데이터 | 우열판정 아님, "맥락" 톤 유지 |

### ③ 홈 신호 — `GET /api/customer/home-signal`
홈 "미리 챙기면 좋은 점" 카드 + 신호 시트. `crisis_type` 기반 선제 신호 1건.

```json
{
  "headsup": {
    "label": "미리 챙기면 좋은 점",
    "updatedAt": "오늘 09:20",
    "title": "6월 넷째 주에 결제가 몰려 있어요",
    "desc": "식자재·인건비·상환일이 같은 주에 겹쳐요. 미리 보면 부담을 줄일 수 있어요."
  },
  "signalSheet": {
    "intro": "고정비와 결제일이 겹쳐 이번 주 현금흐름이 빡빡해질 수 있어요. 부담이 커지기 전에 함께 살펴보면 좋아요.",
    "rows": [
      { "k": "카드매출",   "v": "지난달 대비 -8%" },
      { "k": "고정비",     "v": "부담 증가 · 6월 넷째 주 집중" },
      { "k": "거래 신뢰",  "v": "5년 · 정산 지연 없음" }
    ],
    "chips": { "출처": "카드매출·정산", "동의 범위": "운영·매출 분석", "최근 업데이트": "오늘 09:20" }
  }
}
```
> 신호 문구는 `shap_to_crisis_type()` 결과(예: 현금경색)를 **위협이 아닌 코칭 톤**으로 LLM 자연어화. "모델이 −180만원 예측" 식 단정 금지(로드맵 §8).

### ④ 부담 줄이는 방법 — `GET /api/customer/support`
"부담 줄이는 방법" 화면 추천 카드. `match_for_borrower()`+`funding_plan()` → LLM 고객 톤 Top2~3 압축.

```json
{
  "lead": "상담 전에, 도움이 될 만한 방법을 먼저 모아봤어요",
  "cards": [
    { "purpose": "상환조정", "title": "상환 일정 조정 상담", "desc": "이번 달 상환 부담을 낮출 수 있는지 확인해요" },
    { "purpose": "정책자금", "title": "정책자금 가능성 확인",  "desc": "업종·지역 기준으로 신청 가능한 지원을 살펴봐요" },
    { "purpose": "비용점검", "title": "비용 구조 점검",        "desc": "임대료·재료비 부담 변화를 함께 정리해요" }
  ],
  "note": "제안은 참고용이에요. 실제 도움은 상담에서 함께 정해요"
}
```
> ⚠️ **D등급 신규대출 차단(fail-closed)이 고객 화면에선 "차단됨"으로 노출되면 안 됨.** 애초에 구제성/비대출 옵션만 카드로 내보낸다(상환조정·정책자금·비용점검). 직원앱과 달리 차단 사유를 고객에게 표시하지 않음.

### ⑤ 상담 신청 — `POST /api/customer/consult` ★직원앱 연결
상담 신청 제출. **이 요청이 직원앱 `app_requests`(care-data `APP_REQUESTS`)로 흘러간다.**

Request:
```json
{ "purpose": "상환조정", "method": "전화", "time": "내일 오전", "memo": "상환 일정 조정 가능한지 보고 싶어요" }
```
Response:
```json
{
  "ok": true,
  "request": { "id": "REQ-20260610-001", "purpose": "상환 일정 조정", "method": "전화 상담", "time": "내일 오전", "status": "received", "contactBy": "내일 오전 중", "createdAt": "오늘 09:31" },
  "nextSteps": [
    { "n": "1", "title": "담당자 배정", "desc": "전북은행 정읍지점 관계금융 담당이 배정돼요" },
    { "n": "2", "title": "연락",       "desc": "내일 오전 중 연락드릴 예정이에요" },
    { "n": "3", "title": "조건 확인",   "desc": "사장님 상황에 맞는 지원 방법을 함께 확인해요" }
  ]
}
```
> 입력 enum: `purpose`∈{상환조정·정책자금·비용점검·운영자금·기타}, `method`∈{전화·지점·비대면}, `time`∈{오늘 오후·내일 오전·내일 오후·이번 주 중}. **자동 발송·자동 판정 없음** — 항상 직원 검토 게이트 통과(HITL). 이 레코드가 직원 `GET /api/staff/app-requests`에 노출됨.

### ⑥ 상담 내역 — `GET /api/customer/consult`
내정보·완료 화면의 상담 이력.
```json
{ "history": [ { "id": "REQ-20260412", "purpose": "비용절감 컨설팅", "method": "지점 방문", "date": "2026.04.12", "status": "done", "statusLabel": "상담 완료" } ] }
```
> `status`: `received`(접수됨) / `assigned`(담당 배정) / `done`(완료).

### ⑦ AI 도우미 — `POST /api/customer/assistant`
홈/진단/완료 시트의 챗봇. 오케스트레이터 재사용(직원앱과 동일 엔진, 고객 표시 원칙 적용).

Request: `{ "context": "home", "question": "받을 수 있는 지원이 있어요?" }`
Response:
```json
{
  "answer": "새 대출보다 상환 부담을 줄이는 방법(만기연장·상환방식 조정)을 먼저 확인하면 좋아요. 상담으로 가능 여부를 봐드려요.",
  "evidence": "상환 부담 · 지원 매칭",
  "cta": { "go": "consult", "label": "상담 신청하기" }
}
```
> 데모는 `context`별 추천 질문 세트(home/diagnosis/info/complete)를 프론트가 먼저 보여주고(§3), 선택 시 ⑦ 호출. **점수·등급 답변 금지** — "지원 필요 신호"로만.

### ⑧ 동의·연결 (거버넌스) — `GET /api/customer/consent` · `PATCH …/consent` · `POST …/connect`
온보딩3·4 + 동의 범위 화면. GovernanceService(STAGE 6) 소관.
```json
{
  "groups": [
    { "id": "req",  "label": "필수 동의",      "required": true,  "agreed": true,  "items": [ {"name":"서비스 이용약관"}, {"name":"개인정보 수집·이용"}, {"name":"신용정보·사업자정보 활용"} ] },
    { "id": "data", "label": "데이터 연결 동의", "required": true,  "agreed": true,  "items": [ {"name":"매출·정산 데이터"}, {"name":"상권·공공 데이터"} ] },
    { "id": "opt",  "label": "선택 동의",      "required": false, "agreed": false, "items": [ {"name":"공개 운영 신호 참고"}, {"name":"혜택·마케팅 알림"} ] }
  ]
}
```
> 필수 동의 철회 시 서비스 중단 플로우(STAGE 6). 동의 변경은 데모에선 상담 안내로 우회 가능. `consents.csv`(필수6~7+선택1) 구조와 정합.

---

## 3. 🔵 프론트 하드코딩(목업) — 백엔드 안 쏨

| 데이터 | 위치(데모) | 왜 하드코딩 | 비고 |
|---|---|---|---|
| **오늘 매출·실시간 결제 피드** | `screenHome` (todaysale/payfeed) | 모델에 일별·실시간 데이터 없음(§0-4). 데모 연출용 | 본선에서 결제 API 붙이면 실데이터화 가능 |
| **이번 주 좋은 소식** | `screenHome` (goodnews) | 데모 칭찬 카피. 단골재방문 등 일부는 상권데이터지만 데모는 목업 | |
| 온보딩 1 소개 카피·아이콘 | `screenOnboard1` | 정적 마케팅 | |
| 상담 선택지 카탈로그 | `purposes/methods/times/contactBy` | 고정 enum. ⑤가 코드만 받음 | §2-⑤ enum과 일치 |
| 준비 자료 안내 | `screenComplete` (docs) | 고정 안내 | |
| 다음 단계 스텝 문구 | `screenComplete` | ⑤ 응답의 nextSteps와 중복 가능 — **⑤ 응답 우선** | |
| 상태 라벨·색·배지 | `statusMap` | enum→라벨 매핑(safe/watch/caution/consult → 안정/관찰/주의/집중지원) | 백엔드는 enum만 |
| 인사말·아이콘·SVG·디자인 토큰 | 전역 | UI | |

> **원칙**: 백엔드는 enum·수치·자연어 텍스트만 보낸다. 색·아이콘·라벨·정적 카피는 프론트.

---

## 4. 미해결 · 팀 확인 안건

1. **앵커 상태 불일치** 🟡: 스파인 박진철(B-HERO-001)은 **triage D**(0.83, 집중지원)인데, 고객 데모 화면은 `STATUS="주의"`(caution=C)로 표시됨. 고객앱 "오늘"이 위기 이전 달인지, 아니면 의도적 완화인지 정합 필요. → 직원앱 명세 §4(박진설↔박진철)와 함께 **앵커 통일 안건**.
2. **건강도 4축 ← SHAP 피처 묶음 규칙** 🟡: 매출흐름/거래지속성/상환성실도/현금흐름 4개 축에 모델 피처를 어떻게 배정할지(이재용 피처명↔축 매핑) 확정 필요. 직원앱 shap 5종과 다른 그룹핑.
3. **실시간 결제 피드 데이터 소스**: 본선에서 실데이터화할지(결제 API), 데모 목업 유지할지 결정.
4. **인증 방식**: 데모 `X-Borrower-Token` → 본선 JB뱅크앱 임베드 SSO 연동.

---

## 부록. 직원앱 명세와의 대비 (한눈에)

| 항목 | 직원앱 | 고객앱 |
|---|---|---|
| 점수 노출 | `score` 0~100 (높을수록 위험) 노출 | **노출 금지**, 4단계 상태만 |
| 등급 | `grade` A/B/C/D 노출 | D를 "집중지원 필요"로만, 글자만 |
| 항목 점수 축 | 위험점수(높을수록 나쁨) | **건강도(높을수록 좋음)** ← 반전 |
| 차단(fail-closed) | "차단됨" 명시 노출 | 비대출 옵션만 노출, 차단 사유 숨김 |
| id 전달 | 경로 `/{id}` | 세션에서 도출, 경로에 없음 |
| 상담 흐름 | `app_requests` **수신** | `app_requests`로 **발신**(⑤) |
| 톤 | 분석·판정 | 코칭·완화 |
