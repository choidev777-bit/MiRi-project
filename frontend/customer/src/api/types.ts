/* 미리(Miri) 고객 앱 API 타입 — "API명세_고객화면_v1.md" 전사.
   원칙: 점수·등급 원값 노출 금지. 백엔드는 4단계 상태 enum + 건강도(높을수록 좋음)만 보낸다.
   고객 화면 최고 단계는 'consult'(집중지원) — 빨강·경고 어휘로 그리지 않는다. */

/* ===== 공통 enum (명세 §0 공통 규약) ===== */

/** 4단계 상태 — triage A/B/C/D의 고객 마스킹. D는 화면에 "집중지원 필요" 텍스트로만. */
export type CustomerStatus = 'safe' | 'watch' | 'caution' | 'consult'

/** 진단 항목별 건강도 상태 (②) — 항목 레벨은 safe/watch/caution 3단계 */
export type AssessState = 'safe' | 'watch' | 'caution'

/** 데이터 연결 상태 (①): done 연결됨 / connect 연결 필요 / none 선택·미연결 */
export type ConnectionState = 'done' | 'connect' | 'none'

/** 상담 신청 enum (⑤) — 명세 그대로 */
export type ConsultPurpose = '상환조정' | '정책자금' | '비용점검' | '운영자금' | '기타'
export type ConsultMethod = '전화' | '지점' | '비대면'
export type ConsultTime = '오늘 오후' | '내일 오전' | '내일 오후' | '이번 주 중'

/** 상담 진행 상태 (⑤·⑥): received 접수됨 / assigned 담당 배정 / done 완료 */
export type ConsultStatus = 'received' | 'assigned' | 'done'

/** AI 도우미 컨텍스트 (⑦) */
export type AssistantContext = 'home' | 'diagnosis' | 'info' | 'complete'

/* ===== ① 내 정보 — GET /api/customer/me ===== */

export interface StoreInfo {
  name: string
  owner: string
  biz: string
  region: string
  since: string
  bizNoMasked: string
  addrMasked: string
}

export interface Loyalty {
  years: number
  sinceYear: string
}

export interface Connection {
  id: string
  name: string
  desc: string
  state: ConnectionState
}

export interface CustomerMe {
  store: StoreInfo
  loyalty: Loyalty
  connections: Connection[]
}

/* ===== ② 진단 — GET /api/customer/diagnosis ===== */

export interface AssessItem {
  key: 'sales' | 'tenure' | 'repay' | 'cashflow'
  name: string
  state: AssessState
  /** 건강도 0~100 — 높을수록 좋음 (직원앱 위험점수와 정반대 축) */
  score: number
  desc: string
}

export interface SalesPoint {
  m: string
  v: number
}

export interface AreaCompareRow {
  k: string
  mine: string
  area: string
  note: string
}

export interface WhyItem {
  tag: string
  lead: string
  detail: string
}

export interface Diagnosis {
  status: CustomerStatus
  statusLine: string
  lead: string
  summary: string
  assess: AssessItem[]
  sales6: SalesPoint[]
  salesUnit: string
  areaCompare: AreaCompareRow[]
  areaScope: string
  why: WhyItem[]
  whyFoot: { evidence: string; scope: string }
}

/* ===== ③ 홈 신호 — GET /api/customer/home-signal ===== */

export interface HomeSignal {
  headsup: {
    label: string
    updatedAt: string
    title: string
    desc: string
  }
  signalSheet: {
    intro: string
    rows: Array<{ k: string; v: string }>
    /** 예: { "출처": "카드매출·정산", "동의 범위": "운영·매출 분석", "최근 업데이트": "오늘 09:20" } */
    chips: Record<string, string>
  }
}

/* ===== ④ 부담 줄이는 방법 — GET /api/customer/support ===== */

export interface SupportCard {
  purpose: ConsultPurpose
  title: string
  desc: string
}

export interface SupportResponse {
  lead: string
  cards: SupportCard[]
  note: string
}

/* ===== ⑤ 상담 신청 — POST /api/customer/consult ===== */

export interface ConsultRequest {
  purpose: ConsultPurpose
  method: ConsultMethod
  time: ConsultTime
  memo?: string
}

export interface ConsultTicket {
  id: string
  /** 표시 라벨 (예: "상환 일정 조정") */
  purpose: string
  /** 표시 라벨 (예: "전화 상담") */
  method: string
  time: string
  status: ConsultStatus
  contactBy: string
  createdAt: string
}

export interface NextStep {
  n: string
  title: string
  desc: string
}

export interface ConsultResponse {
  ok: boolean
  request: ConsultTicket
  nextSteps: NextStep[]
}

/* ===== ⑥ 상담 내역 — GET /api/customer/consult ===== */

export interface ConsultHistoryItem {
  id: string
  purpose: string
  method: string
  date: string
  status: ConsultStatus
  statusLabel: string
}

export interface ConsultHistory {
  history: ConsultHistoryItem[]
}

/* ===== ⑦ AI 도우미 — POST /api/customer/assistant ===== */

export interface AssistantRequest {
  context: AssistantContext
  question: string
  /** 멀티턴 대화 세션 id — 같은 대화의 직전 맥락을 백엔드가 잇도록. 미전송 시 스테이트리스. */
  sessionId?: string
}

export interface AssistantCta {
  /** 이동할 화면 키 (예: "consult" → /consult) */
  go: string
  label: string
}

export interface AssistantResponse {
  answer: string
  evidence: string
  cta: AssistantCta
}

/* ===== ⑧ 동의·연결 (거버넌스) ===== */

export interface ConsentItem {
  id: string
  name: string
  agreed: boolean
}

export interface ConsentGroup {
  id: string
  label: string
  required: boolean
  agreed: boolean
  items: ConsentItem[]
}

export interface ConsentResponse {
  groups: ConsentGroup[]
}

/** PATCH /api/customer/consent — 그룹 단위 동의 변경 */
export interface ConsentPatchRequest {
  id: string
  agreed: boolean
}

/** PATCH /api/customer/consent/item — 선택 동의 항목 단위 변경(개별 동의) */
export interface ConsentItemPatchRequest {
  /** ConsentItem.id */
  id: string
  agreed: boolean
}

/** POST /api/customer/connect — 데이터 연결 요청 */
export interface ConnectRequest {
  id: string
}

export interface ConnectResponse {
  ok: boolean
  connection: Connection
}
