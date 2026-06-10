# 미리(Miri) — 직원 앱 API 명세 v1 (프론트 연동용)

> 작성: 최연준(백엔드) → 안치수(프론트). 기준 산출물: `MIRI Design System`(2026-06-10 김민기 2차 갱신).
> 데이터 SSOT = `care-data.js`의 `MIRICareData.enrich()` 출력. 이 문서는 그 구조를 API 계약으로 옮긴 것.

---

## 0. 시작 전 반드시 읽을 것 (3가지)

1. **레거시 무시**: `MIRI 직원 데모.html` 안의 vanilla `BORROWERS`(`title/store/state/stateLabel/priority`)는 **폴백용 죽은 코드**다. 실제 React island(`staff-care.app.js` 등)는 전부 `window.MIRICareData`를 쓴다. **연동은 이 문서(=enrich 스키마)만 따른다.**
2. **enum과 라벨 분리**: 백엔드는 `grade:"C"`, `arche:"cost"`, `status:"preparing"` 같은 **코드값**만 보낸다. 화면 표시 라벨("주의", "고정비 부담", "상담 준비중")은 **프론트 상수**로 매핑한다(§4).
3. **데모 기준 스코프**: 예선 데모는 SQLite + 더미 데이터. 모든 금액/날짜/AUC는 데모값이며, 실서비스 연동 아님. 자동 발송·자동 판정 없음(거버넌스).

### 공통 규약
- Base URL: `/api/staff`
- 인증: 데모는 `X-RM-Id` 헤더로 담당자 식별(예선 단순화). 본선에서 세션 토큰으로 교체 예정.
- 응답: `200 OK` + JSON. 에러는 `{ "error": { "code": "...", "message": "..." } }`.
- 점수 체계: `score` = 위험점수 **0~100 정수, 높을수록 위험**(고객앱의 0~100 안심점수와 반대 축 주의). `delta` = 최근 1개월 변화(+면 악화).
- 등급 임계값: D≥75 / C≥55 / B≥40 / A<40.

---

## 1. 화면 ↔ 엔드포인트 매핑

| 직원 화면 | 파일 | 사용 엔드포인트 |
|---|---|---|
| 케어 홈(판단) | `staff-care.app.js` | ① 목록 · ③ 상담신청 · ② 상세(모달) · ④ 상태변경 |
| 상담 준비(행동) | `intervention.app.js` | ② 상세 · ⑤ 대본생성 · ⑥ 기록저장 |
| 상담 기록 | `record.app.js` | ⑥ 기록 조회/수정 |
| 케어 성과(검증) | `verification.app.js` | ⑦ 검증 |
| 리포트 | `report.app.js` | ② 상세(차트용 필드 재사용) |

이재용 모델 진입점 매핑: **② = `assess_borrower()`→`RiskAssessment`** / shap = `contribs_borrower()` / arche = `shap_to_crisis_type()` / finance = `funding_plan()`+`match_for_borrower()` / ai·draft·script = 백엔드 LLM(Sonnet 4.6) 자연어화.

---

## 2. 🟢 백엔드 제공 엔드포인트 (내가 쏨)

### ① 차주 목록 — `GET /api/staff/borrowers`
케어 홈 목록 + 등급 도넛 + 지역 지도 + 위험사유 집계에 사용. **요약 필드만**(상세는 ②에서).

Query: `?filter=attn|mine|all|D|C|B|A` (선택) · `?rm=김상담` (선택)

```json
{
  "total": 90,
  "items": [
    {
      "id": "park",
      "name": "정읍 한식당",
      "owner": "박진설",
      "store": "정읍 본점",
      "biz": "외식업",
      "region": "정읍",
      "rm": "김상담",
      "score": 72,
      "delta": 6,
      "grade": "C",
      "arche": "cost",
      "status": "preparing",
      "reasonLead": "고정비(임대·인건비) 비중 상승으로 이익여력 축소",
      "action": { "key": "extend", "label": "만기연장 검토" }
    }
  ]
}
```
> 도넛/지도/사유 집계는 프론트가 `items`에서 직접 계산한다(grade·region·arche 카운트). 백엔드는 차주별 `region`만 주면 됨, 지도 도형은 §4 상수.

---

### ② 차주 전체 평가 — `GET /api/staff/borrowers/{id}`
상세 모달 · 상담준비 상단 · 리포트 차트. **= 이재용 `assess_borrower()` 래핑**.

```json
{
  "id": "park",
  "name": "정읍 한식당", "owner": "박진설", "store": "정읍 본점",
  "biz": "외식업", "region": "정읍", "rm": "김상담",
  "score": 72, "delta": 6, "grade": "C", "arche": "cost", "status": "preparing",

  "forecast": { "m3": 76, "m6": 80, "m12": 85 },
  "trend": [55, 58, 60, 61, 63, 64, 66, 67, 69, 70, 71, 72],
  "horizon": "5~7개월 내",

  "shap": [
    { "name": "고정비(임대·인건비) 비중", "impact": 79, "dir": "up" },
    { "name": "임대 갱신 임박",          "impact": 61, "dir": "up" },
    { "name": "매출 대비 이익여력 축소",  "impact": 52, "dir": "up" },
    { "name": "카드 한도 사용률",         "impact": 38, "dir": "up" },
    { "name": "거래 지속기간",            "impact": 35, "dir": "down" }
  ],

  "reasons": [
    "고정비(임대·인건비) 비중 상승으로 이익여력 축소",
    "임대 갱신 시점 임박"
  ],

  "evidence": {
    "sales":   [["월 카드매출","전월 −6%","카드매출 데이터"],
                ["시간대 구성","저녁 비중 감소","결제 시간대 분석"],
                ["객단가","소폭 하락","결제 단가 추이"]],
    "market":  [["상권 매출지수","정읍 둔화","상권정보 데이터"],
                ["동종업종 비교","평균 이하","외식업 평균 대비"],
                ["경쟁 밀집도","보통","반경 500m 동종"]],
    "finance": [["정산 입금","지연 없음","입금·정산 패턴"],
                ["카드 한도 사용률","64%","카드 사용 패턴"],
                ["상환 이력","지연 없음","상환 이력"]]
  },

  "ai": "거래는 견조하나 고정비 부담이 커지며 이익여력이 좁아졌습니다. 비용 구조 점검과 만기연장·정책자금으로 숨통을 틔울 여지가 있습니다. 점수보다 맥락을 함께 보는 것이 중요합니다.",

  "finance": [
    { "key": "extend", "type": "extend", "title": "기존 대출 만기연장 · 거치 전환", "tag": "만기연장", "reason": "고정비 부담 구간 · 만기연장으로 월 부담 축소", "lead": true },
    { "key": "policy", "type": "gov",    "title": "소상공인 경영안정자금", "tag": "정책자금", "reason": "경영안정자금으로 비용 구조 숨통 확보", "lead": false }
  ],

  "careActions": [
    { "key": "schedule", "title": "상담 일정 제안", "desc": "이번 주 내 전화 또는 방문 상담을 제안합니다.", "basis": "5~7개월 내 위험 예상 · 선제 접촉 권장", "on": true },
    { "key": "recover",  "title": "매출 회복 관리 포인트 정리", "desc": "시간대·메뉴·재방문 등 매출 회복 여지를 함께 정리해 전달합니다.", "basis": "매출 추세 둔화 · 회복 여지 점검", "on": true },
    { "key": "cost",     "title": "비용 구조 점검", "desc": "고정비(임대·인건비) 비중과 이익여력을 같이 점검합니다.", "basis": "고정비 비중 상승 · 임대 갱신 임박", "on": true }
  ],

  "draft": "박진설 사장님, 안녕하세요. 전북은행 김상담입니다. 임대 갱신 시점이 가까워 비용 구조를 함께 점검해보면 좋겠습니다. 만기연장이나 정책자금으로 월 부담을 낮출 방법을 준비했어요. 편하신 시간에 연락 주시면 자세히 안내드리겠습니다."
}
```

**필드 의미**
| 필드 | 출처 | 설명 |
|---|---|---|
| `score/delta/grade/arche` | ML(LightGBM) | 정형 평가 결과 |
| `forecast{m3,m6,m12}` | 백엔드 외삽 | 3·6·12개월 위험전망(0~100) |
| `trend[12]` | 백엔드 | 최근 12개월 위험점수 추이(라인차트) |
| `horizon` | 백엔드 | 예상 위험 시점 문자열(확정 아님) |
| `shap[5]` | `contribs_borrower` | `dir:"up"`=위험↑, `"down"`=보호 / `impact` 0~100 |
| `reasons[]` | 백엔드 | 카드용 1~2줄 핵심 사유 |
| `evidence{}` | 백엔드 | 각 항목 `[지표, 값, 출처]` 3원소 배열 |
| `ai` | **LLM** | 케어 톤 해석 요약 |
| `finance[]` | `funding_plan`+`matching` | 추천 금융지원. `key`로 §4 상품 카탈로그 조인. `lead:true`=AI 우선추천 |
| `careActions[]` | 백엔드 | 관계·관리 행동. `on`=기본 선택 여부 |
| `draft` | **LLM** | 고객 안내 문구 초안 |

> `type` enum: `loan`(대출) · `gov`(정부지원) · `extend`(만기연장) · `restart`(재기지원).
> `arche` enum(8종): `cashgap·sales·cost·settle·seasonal·card·newstore·stable`.

---

### ③ 고객앱 상담신청 — `GET /api/staff/app-requests`
케어 홈 "고객앱에서 들어온 상담 신청" 카드. (고객앱↔관제실 연동)

```json
{
  "items": [
    { "borrowerId": "haeng", "at": "오늘 08:12", "topic": "상환 유예 문의", "msg": "원금 상환 유예와 연체 이자 관련해서 문의드려요." },
    { "borrowerId": "seo",   "at": "오늘 09:03", "topic": "중도상환 수수료 문의", "msg": "중도상환 시 수수료가 어떻게 되는지 문의드립니다." },
    { "borrowerId": "min",   "at": "어제 18:40", "topic": "대환 대출 문의", "msg": "지금 대출을 다른 상품으로 갈아탈 수 있을까요?" }
  ]
}
```
> 프론트는 `borrowerId`로 ①목록과 조인해 등급/이름을 붙인다.

---

### ④ 차주 상태 변경 — `POST /api/staff/borrowers/{id}/status`
케어 홈 "확인 완료" / "상담 준비로" 버튼.

Request `{ "status": "confirmed" }` → enum: `new|confirmed|preparing|done|reopen`
Response `{ "id": "park", "status": "confirmed" }`

---

### ⑤ AI 상담 대본 생성 — `POST /api/staff/script:generate`
상담 준비의 "AI 상담 대본 생성" 버튼. **백엔드 LLM(Sonnet 4.6)** — 선택된 금융지원·케어를 반영.

Request
```json
{ "caseId": "park", "financeKeys": ["extend", "policy"], "careKeys": ["schedule", "cost"] }
```
Response
```json
{
  "script": "① 인사 · 최근 흐름 공유 — \"박진설 사장님, 최근 가게 흐름을 함께 살펴봤습니다.\"\n② 상황 짚기 — 고정비(임대·인건비) 비중 상승으로 이익여력 축소\n③ 금융지원 제안 (핵심) —\n   ③-1 만기연장 · 기존 대출 만기연장 · 거치 전환 — 한도 기존 잔액 유지 / 기존 금리 유지 / 6~12개월 거치\n   ③-2 정부지원 · 소상공인 경영안정자금 — 한도 최대 7,000만원 / 연 2.0%대(정책) / 5년(2년 거치)\n④-1 케어 — 상담 일정 제안: 이번 주 내 전화 또는 방문 상담을 제안합니다.\n④-2 케어 — 비용 구조 점검: 고정비 비중과 이익여력을 같이 점검합니다.\n⑤ 마무리 — 후속 연락 일정 합의 · 필요 서류 안내",
  "draft": "박진설 사장님, 안녕하세요. 전북은행 김상담입니다. 임대 갱신 시점이 가까워 …"
}
```
> 데모 폴백: 모델 호출 실패 시 프론트는 ②의 `draft`를 그대로 노출(자동 발송 없음).

---

### ⑥ 상담 기록 (상담 준비 저장 → 상담 기록)
현재 프론트 `localStorage('miri_prep_records_v7')` → 백엔드 SQLite로 승격.

**목록** `GET /api/staff/prep-records` → `{ "items": [PrepRecord, ...] }`
**단건** `GET /api/staff/prep-records/{id}` → `PrepRecord`
**저장** `POST /api/staff/prep-records` (상담준비 "저장 · 상담 대기")
**수정** `PATCH /api/staff/prep-records/{id}` (메모 작성 / status `ready`→`done`)

`PrepRecord` 스키마:
```json
{
  "id": "rec_park_1781050000000",
  "caseId": "park",
  "name": "정읍 한식당", "owner": "박진설", "region": "정읍", "biz": "외식업", "rm": "김상담",
  "grade": "C", "score": 72, "horizon": "5~7개월 내",
  "reasons": ["고정비(임대·인건비) 비중 상승으로 이익여력 축소", "임대 갱신 시점 임박"],
  "actions": ["상담 일정 제안", "비용 구조 점검"],
  "finance": [
    { "title": "기존 대출 만기연장 · 거치 전환", "type": "extend", "org": "전북은행", "limit": "기존 잔액 유지", "rate": "기존 금리 유지", "term": "6~12개월 거치", "reason": "고정비 부담 구간 · 만기연장으로 월 상환 부담 축소", "lead": true }
  ],
  "script": "① 인사 …",
  "draft": "박진설 사장님, 안녕하세요 …",
  "memo": "",
  "status": "ready",
  "completedAt": 1781050000000
}
```
> `status`: `ready`(상담 대기) → `done`(상담 완료). `finance[]`는 저장 시점 스냅샷(상품 조건 동결).
> `completedAt`: epoch ms. 동일 `caseId` 다건 저장 허용(프론트가 중복 경고 표시).

---

### ⑦ 케어 성과 · 사후관리 — `GET /api/staff/verification`
개입 전후 효과 추적 + 모델 성능. **STAGE 4(검증)·5(개선)**.

```json
{
  "kpi": {
    "intervened": 23,
    "better": 12,
    "progress": 6,
    "worse": 2,
    "avgChange": -8.4,
    "auc": 0.86
  },
  "rows": [
    { "borrowerId": "doori", "name": "두리김밥", "grade": "C",
      "before": 79, "after": 67, "result": "better", "next": "정기 점검 유지" },
    { "borrowerId": "narae", "name": "나래국밥", "grade": "D",
      "before": 71, "after": 78, "result": "worse",  "next": "에스컬레이션 검토" }
  ]
}
```
**필드**
| 필드 | 설명 |
|---|---|
| `kpi.intervened` | 최근 90일 개입 케이스 수 |
| `kpi.better/progress/worse` | 개선/진행중/미개선 건수 |
| `kpi.avgChange` | 개입 전 대비 평균 위험점수 변화(−면 개선) |
| `kpi.auc` | 모델 조기경보 판별력(0~1) |
| `rows[].before/after` | 개입 전/현재 위험점수 |
| `rows[].result` | `better`/`progress`/`worse` |
| `rows[].next` | 권장 다음 조치 문구 |

> 에스컬레이션 배정(재상담/대면/채무조정/재기지원)은 데모상 프론트 상태로만 처리(§4). 실제 배정 API는 본선 과제.

---

## 3. 🟡 프론트 하드코딩 (백엔드 안 쏨)

UI 메타·정적 카탈로그는 전부 프론트 상수. **enum 값은 백엔드가, 표시 라벨은 프론트가.**

### 등급 라벨/색 (`GRADE_META`)
```js
A: { label: "안정",     tone: "a" }   // 초록
B: { label: "양호",     tone: "b" }   // 앰버
C: { label: "주의",     tone: "c" }   // 주황
D: { label: "우선 케어", tone: "d" }   // 빨강
```

### 상태 라벨 (`STATUS_META`)
```js
new: "미확인" · confirmed: "확인 완료" · preparing: "상담 준비중" · done: "상담 완료" · reopen: "재개입 필요"
```

### 위험사유 라벨 (`REASON_LABEL`, arche→한글)
```js
cashgap:"자금 공백" · sales:"매출 급감" · cost:"고정비 부담" · settle:"정산 지연"
seasonal:"계절 둔화" · card:"한도 근접" · newstore:"개업 초기" · stable:"안정"
```

### 타입 라벨 (`TYPE_LABEL`)
```js
loan:"대출" · gov:"정부지원" · extend:"만기연장" · restart:"재기지원"
```

### 금융상품 카탈로그 (`PRODUCT`) — **중요**
백엔드 ②/⑤는 추천 `key`(+reason/lead)만 보낸다. **상품의 한도/금리/기간/조건 상세는 프론트 카탈로그**에서 `key`로 조인. (변경 잦으면 추후 `GET /api/staff/products`로 분리 가능 — 데모는 상수 유지)
키 8종: `sangsaeng · bridge · extend · policy · interest · guarantee · restart · consult`
(각 `{type, title, tag, org, limit, rate, term, terms[], note}` — 값은 `care-data.js:197-206` 그대로 사용)

### 지역 지도 (`region-maps.js`)
전북/광주/전남 행정경계 GeoJSON 단순화 = **프론트 상수**. 백엔드는 차주별 `region` 문자열만 제공 → 프론트가 구역별 카운트.

### 에스컬레이션 4단계 (`ESCALATION`)
```js
1 재상담 · 2 대면 상담 · 3 채무조정 · 4 재기지원 연계
```

### 검증 체크리스트 (HITL 거버넌스 고정 문구, `checklist`)
동의 범위/보조자료 고지/자격요건/비낙인 4문항 — 고정 문구, 프론트 상수.

### 기타
KPI 라벨·아이콘·SVG·토스트 문구 등 일체.

---

## 4. 미해결 / 협의 필요 (안치수↔최연준)

1. **앵커 차주 이름 불일치**: 데모 `park` = 박진설 / 정읍 한식당. 프로젝트 스파인 `B-HERO-001` = **박진철**. 데모 앵커월(2026-02) 시연 시 어느 이름으로 통일할지 확정 필요.
2. **arche(8) ↔ crisis_type(6) 매핑**: 화면은 arche 8종 사용, 모델 위기유형은 6종. 백엔드 어댑터가 흡수하되 **표시 라벨 매핑표는 김민기와 1:1 확정** 후 §3 REASON_LABEL 갱신.
3. **score 축 방향**: 직원앱 `score`=위험점수(높을수록 위험). 고객앱은 안심점수(반대). 같은 화면에 섞지 말 것.
4. **인증/세션**: 데모는 `X-RM-Id` 헤더. 본선 토큰 방식 확정 시 본 문서 §0 갱신.

---

_v1 · 2026-06-10 · 엔드포인트 확정 후 안치수에게 OpenAPI(swagger) 스텁 별도 전달 예정._
