# 05 · API 엔드포인트 초안

프레임워크 중립 **REST 제안**입니다. 경로/필드명은 합의 전 제안이며, GraphQL/RPC로 바꿔도 무방합니다.
목적은 "어떤 데이터 묶음이 어떤 화면을 채우는지"를 BE가 한눈에 보게 하는 것.

공통:
- 인증: 고객앱=고객 토큰, 직원 콘솔=직원 토큰(+담당 RM 스코프).
- 통화는 정수(원), 프런트에서 콤마 포맷. 시각은 ISO8601, 상대표기는 프런트 계산.
- 등급 enum: `A|B|C|D` (= safe|watch|caution|risk). 고객 응답엔 등급 동봉 가능하나 화면 노출은 완화 카피.

---

## A. 고객앱

### A-1 매장/계정
```
GET /me/store
→ { storeId, name, owner, biz, region, address(masked), bizNo(masked), since, jbYears }
GET /me/consents
→ { required:[{key,label,granted}], optional:[{key,label,granted}], sources:[{id,name,status}] }
PATCH /me/consents { key, granted }           # 🟨→🟦
POST  /me/connect  { sourceId } → { status }   # 데이터 소스 연결
```

### A-2 홈
```
GET /home/summary
→ {
    status: "A|B|C|D",                          # 화면엔 완화 카피
    todaySales:{ amount, vsYesterdayPct, count, avgTicket, spark:[..7] },
    payFeed:[{ at, brand, brandName, amount }], # 방금 들어온 결제
    goodNews:[{ key, value, note }],            # 단골 재방문 등
    headsUp:{ title, desc, at }                 # 예측 신호(완화 카피)
  }
```

### A-3 진단(컨설팅 리포트)
```
GET /diagnosis
→ {
    status, summary,
    sales6:[{ month, value }],                  # 라인 차트 (증감률은 프런트 계산)
    areaCompare:[{ key, mine, area, note }],
    assess:[{ name, grade, dir:"up|down|flat", note, desc }],
    why:[{ tag, head, detail }],
    evidence:{ sources:[..], scope:[..] }
  }
GET /diagnosis/market-map?storeId=
→ { mine:{x,y}, competitors:[{x,y}], footfall:[{x,y,weight}] }  # ※확인필요(익명·추상 좌표)
```

### A-4 지원/상담
```
GET  /support/recommend → { situation, options:[{id,title,desc,type}] }   # 🟦 추천
POST /consult           { selectedOptionIds, preferredTime, interests, note }
                        → { requestId, status:"received", nextSteps:[{step,desc,eta}] }
GET  /consult/{id}      → { status, assignee?, contactEta? }
```
> 이 `POST /consult` 가 **직원 콘솔 인박스(B-2)** 의 소스입니다.

### A-5 AI 도우미
```
POST /assistant/ask { question } → { answer, sources:[..], scope:[..] }   # 🟦 생성형, 동의범위 내
```

---

## B. 직원 콘솔 (직원 토큰 + RM 스코프)

### B-1 포트폴리오 / 케어 홈
```
GET /staff/portfolio?rm=&filter=attn|mine|all|A|B|C|D&sort=urgency&page=
→ {
    total, items:[{
      id, name, owner, store, biz, region,
      grade, score, delta, reasons:[..], arche, status
    }],
    distribution:{ A,B,C,D },                  # 없으면 프런트 집계(🟩)
    regionCounts:{ "전주":n, ... },
    riskReasons:[{ label, count }]
  }
GET /staff/borrower/{id}
→ { ...item, trend12m:[..12], evidence:{..} }   # 상세 팝업
```

### B-2 앱 상담 신청 인박스
```
GET /staff/inbox → [{ requestId, borrowerId, name, at, topic, message }]
```

### B-3 상담 준비
```
GET  /staff/prep/recommend?borrowerId=
→ { finance:[{ key,title,type,org,limit,rate,term,reason,lead }], careActions:[{ key,title,desc,basis }] }
POST /staff/prep/script
     { borrowerId, financeKeys:[..], actionKeys:[..] }
→ { script, draft }                             # 🟦 생성형 (데모의 buildScript 대체)
POST /staff/prep/records
     { borrowerId, finance:[..], actions:[..], script, draft, status:"ready" }
→ { recordId }                                  # ← 데모 localStorage 대체
```

### B-4 상담 기록
```
GET   /staff/records?status=ready|done → [{ recordId, name, ... , status, completedAt }]
GET   /staff/records/{id}              → { ...full(finance, script, draft, actions, memo) }
PATCH /staff/records/{id}              { memo }            # 즉시 저장
PATCH /staff/records/{id}/status       { status:"done" }   # 상담 완료
```

### B-5 케어 성과
```
GET  /staff/outcomes?period=&result=all|improved|held|worse&grade=
→ { kpis:{..}, rows:[{ borrowerId, name, grade, before, after, change, result, nextAction }], model:{ auc, ... } }
POST /staff/outcomes/{id}/escalate { type:"recall|face|debt|restart" }
```

---

## C. HITL 상태 머신 (공통)

연락/발송/추천 적용은 아래 상태를 따르며, `approved` 이전엔 고객에게 아무 것도 자동 전송하지 않습니다.

```
draft → pending → needs-review → approved → sent
                              ↘ held / rejected
```
```
PATCH /staff/actions/{id} { transition:"submit|approve|hold|reject|send" }
```

---

## D. 연동 우선순위 (제안)

1. **B-1 포트폴리오 + A-2 홈 요약** — 두 제품의 첫 화면을 살아있게.
2. **A-4 상담 신청 → B-2 인박스 → B-3/B-4 준비·기록** — 핵심 엔드투엔드(데모 localStorage 제거).
3. **A-3 진단 / B-5 성과** — 분석·검증 데이터.
4. **A-5 AI 도우미 / B-3 대본 생성** — 생성형(HITL 게이트 필수).
5. 나머지(동의·연결·에스컬레이션) — 정책 확정 후.

> ⬜ 유지: 지도 경계, 동네 약도 도형, 정적 카피/법적 문구 — API 불필요.
