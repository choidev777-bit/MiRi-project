# 01 · UX 흐름도

화면 전이(이 버튼 → 이 화면)를 Mermaid로 정리합니다. 화면 ID는 데모의 라우팅 키와 동일합니다.

---

## A. 고객앱 (가게 코치 · 모바일)

라우터: `MIRI 고객앱 데모.html`의 `screens{}` / `go(screen)` / URL 해시(`#home` 등). 하단 4탭: 홈·진단·상담·내정보.

```mermaid
flowchart TD
  subgraph 온보딩 [온보딩 · 최초 1회]
    O1[onboard1\n서비스 소개] --> O2[onboard2\n내 매장 확인]
    O2 --> O3[onboard3\n데이터 동의·연결]
    O3 --> O4[onboard4\n분석 중 로딩]
    O1 -. 먼저 둘러볼게요 .-> HOME
  end
  O4 --> HOME

  subgraph 메인 [하단 탭]
    HOME[home\n홈 대시보드]
    DIAG[diagnosis\n가게 흐름 점검·컨설팅 리포트]
    CONSULT_T[consult\n상담]
    INFO[info\n내정보]
  end

  HOME -->|오늘 매출 카드| DIAG
  HOME -->|미리 챙기면 좋은 점 → 부담 줄이는 방법| SUP[support\n맞춤 지원 방법]
  HOME -->|상담 연결| CONSULT_T
  HOME -->|상단 신호 배너| SHEET{{시그널 시트\nBottomSheet}}
  HOME -->|FAB 미리 도우미| AI{{AI 도우미 시트}}

  DIAG -->|다음 단계: 상담으로 확인| SUP
  SUP -->|방법 선택 → 상담 시작| CONSULT_T
  CONSULT_T -->|상담 신청하기 submit| DONE[complete\n신청 접수 완료]
  DONE --> HOME

  INFO -->|동의 항목 상세| CONSENT[consentDetail\n동의/데이터 연결 관리]
  AI -->|상담으로 같이 확인| CONSULT_T
  SHEET -->|상담으로 같이 확인| CONSULT_T
```

**뒤로가기 맵**(`historyBack`): onboard2→1, onboard3→2, onboard4→3, support→home, consult→support, diagnosis→home, info→home, complete→home.

---

## B. 직원 콘솔 (관계금융 관제실 · 데스크톱)

라우터: `MIRI 직원 데모.html`의 좌측 사이드바 `[data-go="..."]` → 화면별 마운트(`#care-mount` 등). 화면: 고객 케어 홈 · 상담 준비 · 상담 기록 · 케어 성과.

```mermaid
flowchart TD
  subgraph 사이드바 [좌측 내비게이션]
    CARE[care\n고객 케어 홈]
    PREP[prep\n상담 준비]
    REC[record\n상담 기록]
    VERI[verification\n케어 성과·사후관리]
  end

  CARE -->|현황 타일·지도| CARE
  CARE -->|고객앱 상담 신청 카드 → 상담 준비| PREP
  CARE -->|차주 행 클릭| MODAL{{차주 상세 팝업\n근거·추이·등급}}
  MODAL -->|상담 준비로 →| PREP

  PREP -->|① 금융·케어 선택| PREP
  PREP -->|② AI 상담 대본 생성 loading| PREP
  PREP -->|③ 저장 → 상담 대기| REC

  REC -->|고객 리스트 선택| RECDETAIL[상세: 금융지원·대본·메모]
  RECDETAIL -->|상담 완료 처리| RECDONE[상태: 상담 완료]

  VERI -->|개입 전/후 비교·필터| VERI
  VERI -->|미개선 건 에스컬레이션| ESC[재상담·대면·채무조정·재기지원 배정]
```

**핵심 연결 고리** — 고객앱에서 들어온 상담 신청(🟦 API) → 직원 콘솔 **고객 케어 홈 인박스**에 표시 → **상담 준비**에서 금융·케어 선택 + AI 대본 생성 → 저장 시 **상담 기록**에 "상담 대기"로 적재 → 상담 진행/메모 → "상담 완료".

---

## C. 두 제품을 잇는 엔드투엔드 흐름

```mermaid
sequenceDiagram
  participant C as 고객앱(사장님)
  participant S as 서버/API
  participant E as 직원 콘솔(담당)
  C->>S: 상담 신청 제출 (consult submit) 🟦
  S->>E: 신규 상담 신청 인박스에 노출 🟦
  E->>E: 상담 준비 — 금융·케어 선택 + AI 대본 생성
  E->>S: 상담 준비 기록 저장(상담 대기) 🟦
  E->>C: (승인 후) 담당자 배정·연락 — HITL 게이트
  E->>S: 상담 완료 처리 + 메모 🟦
```
