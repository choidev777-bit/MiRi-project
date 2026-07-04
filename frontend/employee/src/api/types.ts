/* 직원앱 API 타입 — "API명세_직원화면_v1.md" 전사.
   백엔드는 코드값(enum)만 보내고, 표시 라벨은 프론트 상수(@/lib/labels)로 매핑한다.
   score = 위험점수 0~100 (높을수록 위험, 고객앱 안심점수와 반대 축). */

// ── enum 유니온 ─────────────────────────────────────────────
export type Grade = 'A' | 'B' | 'C' | 'D'
export type Arche =
  | 'cashgap'
  | 'sales'
  | 'cost'
  | 'settle'
  | 'seasonal'
  | 'card'
  | 'newstore'
  | 'stable'
export type BorrowerStatus = 'new' | 'confirmed' | 'preparing' | 'done' | 'reopen'
export type FinanceType = 'loan' | 'gov' | 'extend' | 'restart'
export type ShapDir = 'up' | 'down'
export type CareResult = 'better' | 'progress' | 'worse'
export type PrepStatus = 'ready' | 'done'
export type BorrowerFilter = 'attn' | 'mine' | 'all' | Grade

// ── 차주 seed (mock 데이터 원형) ────────────────────────────
export interface BorrowerSeed {
  id: string
  name: string
  owner: string
  store: string
  biz: string
  region: string
  score: number
  delta: number
  rm: string
  arche: Arche
  status: BorrowerStatus
}

// ── ① 차주 목록 — GET /api/staff/borrowers ─────────────────
export interface PrimaryAction {
  key: string
  label: string
}

export interface BorrowerSummary {
  id: string
  name: string
  owner: string
  store: string
  biz: string
  region: string
  rm: string
  /** 위험점수 0~100, 높을수록 위험 */
  score: number
  /** 최근 1개월 변화 (+면 악화) */
  delta: number
  grade: Grade
  arche: Arche
  status: BorrowerStatus
  /** 카드용 핵심 사유 1줄 */
  reasonLead: string
  action: PrimaryAction
}

export interface BorrowerListResponse {
  total: number
  items: BorrowerSummary[]
}

// ── ② 차주 전체 평가 — GET /api/staff/borrowers/{id} ───────
export interface Forecast {
  m3: number
  m6: number
  m12: number
}

export interface ShapFactor {
  name: string
  /** 0~100 */
  impact: number
  /** up=위험↑ / down=보호 */
  dir: ShapDir
}

/** [지표, 값, 출처] 3원소 배열 */
export type EvidenceRow = [metric: string, value: string, source: string]

export interface Evidence {
  sales: EvidenceRow[]
  market: EvidenceRow[]
  finance: EvidenceRow[]
}

export interface FinanceRec {
  /** PRODUCT 카탈로그 조인 키 (sangsaeng·bridge·extend·policy·interest·guarantee·restart·consult) */
  key: string
  type: FinanceType
  title: string
  tag: string
  reason: string
  /** true = AI 우선 추천 */
  lead: boolean
}

export interface CareAction {
  key: string
  title: string
  desc: string
  basis: string
  /** 기본 선택 여부 */
  on: boolean
}

export interface ChecklistItem {
  key: string
  text: string
}

export interface BorrowerDetail extends BorrowerSummary {
  /** 3·6·12개월 위험 전망 (0~100) */
  forecast: Forecast
  /** 최근 12개월 위험점수 추이 (라인차트, 길이 12) */
  trend: number[]
  /** 예상 위험 시점 문자열 (확정 아님) */
  horizon: string
  shap: ShapFactor[]
  reasons: string[]
  evidence: Evidence
  /** LLM 케어 톤 해석 요약 */
  ai: string
  finance: FinanceRec[]
  careActions: CareAction[]
  /** LLM 고객 안내 문구 초안 */
  draft: string
  /** HITL 검증 체크리스트 (승인 전 확인) */
  checklist: ChecklistItem[]
}

// ── 금융상품 카탈로그 (프론트 상수, key로 조인) ─────────────
export interface Product {
  type: FinanceType
  title: string
  tag: string
  org: string
  limit: string
  rate: string
  term: string
  terms: string[]
  note: string
}

// ── ③ 고객앱 상담신청 — GET /api/staff/app-requests ────────
export interface AppRequest {
  borrowerId: string
  at: string
  topic: string
  msg: string
}

export interface AppRequestsResponse {
  items: AppRequest[]
}

// ── ④ 차주 상태 변경 — POST /api/staff/borrowers/{id}/status ─
export interface StatusChangeResponse {
  id: string
  status: BorrowerStatus
}

// ── ④+ MiRi 분석 트리거 — POST /api/staff/analyze ───────────
// ML 배치(전 차주 재평가) + 상위 위험 N명 LLM 에이전트 라이브 실행(assess_borrower tool).
export interface AnalyzeLive {
  id: string
  name: string
  grade: Grade | ''
  score: number
  headline: string
  llmLive: boolean // 이번 호출에서 LLM이 도구를 호출해 서술을 새로 생성했는가
}

export interface AnalyzeBrief {
  headline: string
  summary: string
  fallback: boolean // true면 LLM 없이 결정적으로 생성된 총평
}

export interface AnalyzeResponse {
  analyzed: number
  llmEnabled: boolean
  agentToolCalled: boolean // LLM 에이전트가 assess_portfolio 도구로 배치를 실행했는가
  brief?: AnalyzeBrief | null
  live: AnalyzeLive[]
  elapsedMs: number
}

// ── ⑤ AI 상담 대본 생성 — POST /api/staff/script:generate ──
export interface ScriptRequest {
  caseId: string
  financeKeys: string[]
  careKeys: string[]
}

export interface ScriptResponse {
  script: string
  draft: string
}

// ── ⑥ 상담 기록 — /api/staff/prep-records ──────────────────
/** 저장 시점 스냅샷 (상품 조건 동결) */
export interface PrepFinance {
  title: string
  type: FinanceType
  org: string
  limit: string
  rate: string
  term: string
  reason: string
  lead: boolean
}

export interface PrepRecord {
  id: string
  caseId: string
  name: string
  owner: string
  region: string
  biz: string
  rm: string
  grade: Grade
  score: number
  horizon: string
  reasons: string[]
  actions: string[]
  finance: PrepFinance[]
  script: string
  draft: string
  memo: string
  /** ready(상담 대기) → done(상담 완료) */
  status: PrepStatus
  /** epoch ms */
  completedAt: number
}

export interface PrepRecordsResponse {
  items: PrepRecord[]
}

// ── ⑦ 케어 성과 · 사후관리 — GET /api/staff/verification ───
export interface VerificationKpi {
  /** 최근 90일 개입 케이스 수 */
  intervened: number
  better: number
  progress: number
  worse: number
  /** 개입 전 대비 평균 위험점수 변화 (−면 개선) */
  avgChange: number
  /** 모델 조기경보 판별력 (0~1) */
  auc: number
}

export interface VerificationRow {
  borrowerId: string
  name: string
  grade: Grade
  /** 개입 전 위험점수 */
  before: number
  /** 현재 위험점수 */
  after: number
  result: CareResult
  /** 권장 다음 조치 문구 */
  next: string
}

export interface ModelStats {
  auc: number
  recall: number
  precision: number
  updatedAt: string
  version: string
}

export interface VerificationData {
  kpi: VerificationKpi
  rows: VerificationRow[]
  model: ModelStats
}
