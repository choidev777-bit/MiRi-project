/* 직원앱 API 서비스 — API명세_직원화면_v1 바인딩 + 엔드포인트별 mock 폴백.
   tryApi: VITE_API_URL 미설정/실패/2.5s 타임아웃 시 mock — 시연은 백엔드 없이 100% 동작.
   상태 변경·상담 기록은 mock에서 localStorage로 지속(데모 흐름 유지). */

import { tryApi, delay, LLM_TIMEOUT_MS } from './http'
import type {
  AnalyzeResponse,
  AppRequestsResponse,
  BorrowerDetail,
  BorrowerListResponse,
  BorrowerStatus,
  BorrowerSummary,
  PrepRecord,
  PrepRecordsResponse,
  ScriptRequest,
  ScriptResponse,
  StatusChangeResponse,
  VerificationData,
} from './types'
import {
  APP_REQUESTS,
  SEED,
  buildScript,
  byId,
  seedPrepRecords,
  toSummary,
} from '@/mock/careData'

/** 데모 담당자(X-RM-Id 단순화 — 명세 §0) */
export const CURRENT_RM = '김상담'

// ── 상태 오버라이드 (④ mock 지속) ──────────────────────────
const STATUS_KEY = 'miri_status_overrides'

function readStatusOverrides(): Record<string, BorrowerStatus> {
  try {
    return JSON.parse(localStorage.getItem(STATUS_KEY) || '{}') as Record<string, BorrowerStatus>
  } catch {
    return {}
  }
}

function writeStatusOverride(id: string, status: BorrowerStatus): void {
  try {
    const map = readStatusOverrides()
    map[id] = status
    localStorage.setItem(STATUS_KEY, JSON.stringify(map))
  } catch {
    /* storage 불가 환경 — 세션 내 무시 */
  }
}

function applyOverride<T extends { id: string; status: BorrowerStatus }>(b: T): T {
  const map = readStatusOverrides()
  return map[b.id] ? { ...b, status: map[b.id] } : b
}

// ── ① 차주 목록 ─────────────────────────────────────────────
export function getBorrowers(filter?: string): Promise<BorrowerListResponse> {
  const q = filter ? '?filter=' + encodeURIComponent(filter) : ''
  return tryApi('/api/staff/borrowers' + q, () => {
    let items: BorrowerSummary[] = SEED.map((b) => applyOverride(toSummary(b)))
    if (filter && filter !== 'all') {
      if (filter === 'attn') {
        items = items.filter((b) => b.grade === 'C' || b.grade === 'D' || b.delta >= 6 || b.status === 'reopen')
      } else if (filter === 'mine') {
        items = items.filter((b) => b.rm === CURRENT_RM)
      } else {
        items = items.filter((b) => b.grade === filter)
      }
    }
    return { total: SEED.length, items }
  })
}

// ── ② 차주 전체 평가 (판단+행동 LLM — 백엔드 응답에 시간 소요 → LLM 타임아웃) ──
export function getBorrower(id: string): Promise<BorrowerDetail | null> {
  return tryApi(
    '/api/staff/borrowers/' + encodeURIComponent(id),
    () => {
      const detail = byId(id)
      return detail ? applyOverride(detail) : null
    },
    undefined,
    LLM_TIMEOUT_MS,
  )
}

// ── ③ 고객앱 상담신청 ───────────────────────────────────────
export function getAppRequests(): Promise<AppRequestsResponse> {
  return tryApi('/api/staff/app-requests', () => ({ items: APP_REQUESTS }))
}

// ── ④ 차주 상태 변경 ────────────────────────────────────────
export function postBorrowerStatus(id: string, status: BorrowerStatus): Promise<StatusChangeResponse> {
  return tryApi(
    '/api/staff/borrowers/' + encodeURIComponent(id) + '/status',
    () => {
      writeStatusOverride(id, status)
      return { id, status }
    },
    { method: 'POST', body: JSON.stringify({ status }) },
  )
}

// ── ④+ MiRi 분석 트리거 (포트폴리오 에이전트 배치 + 상위 위험 개별 LLM — 2단 LLM) ──
// 백엔드 예산이 단계당 20s(배치 총평 → 개별 판단)라 최악 ~40s+오버헤드 — 전용 타임아웃.
const ANALYZE_TIMEOUT_MS = 50000

export function postAnalyze(): Promise<AnalyzeResponse> {
  return tryApi(
    '/api/staff/analyze',
    async () => {
      await delay(2000) // 백엔드 부재 시 기존 2초 연출과 동일한 호흡
      return { analyzed: SEED.length, llmEnabled: false, agentToolCalled: false, live: [], elapsedMs: 2000 }
    },
    { method: 'POST' },
    ANALYZE_TIMEOUT_MS,
  )
}

// ── ⑤ AI 상담 대본 생성 ─────────────────────────────────────
// 대본+draft는 장문 생성이라 백엔드 전용 예산 45s(MIRI_SCRIPT_BUDGET) — 공용 LLM_TIMEOUT_MS(30s)로
// 끊으면 백엔드가 답하기 전에 mock으로 폴백된다. analyze(50s)와 같은 전용 타임아웃 패턴.
const SCRIPT_TIMEOUT_MS = 60000

export function generateScript(req: ScriptRequest): Promise<ScriptResponse> {
  return tryApi(
    '/api/staff/script:generate',
    async () => {
      await delay(900) // LLM 생성 호흡 (시연용)
      const detail = byId(req.caseId)
      if (!detail) return { script: '', draft: '' }
      return buildScript(detail, req.financeKeys, req.careKeys)
    },
    { method: 'POST', body: JSON.stringify(req) },
    SCRIPT_TIMEOUT_MS,
  )
}

// ── ⑥ 상담 기록 (localStorage 'miri_prep_records_v7') ──────
const PREP_KEY = 'miri_prep_records_v7'

function savePrep(records: PrepRecord[]): void {
  try {
    localStorage.setItem(PREP_KEY, JSON.stringify(records))
  } catch {
    /* storage 불가 환경 — 세션 내 무시 */
  }
}

function loadPrep(): PrepRecord[] {
  try {
    const raw = localStorage.getItem(PREP_KEY)
    if (raw) return JSON.parse(raw) as PrepRecord[]
  } catch {
    /* 파싱 실패 → 시드로 복구 */
  }
  const seeded = seedPrepRecords()
  savePrep(seeded)
  return seeded
}

export function getPrepRecords(): Promise<PrepRecordsResponse> {
  return tryApi('/api/staff/prep-records', () => ({ items: loadPrep() }))
}

export function getPrepRecord(id: string): Promise<PrepRecord | null> {
  return tryApi('/api/staff/prep-records/' + encodeURIComponent(id), () => {
    return loadPrep().find((r) => r.id === id) ?? null
  })
}

export function postPrepRecord(rec: PrepRecord): Promise<PrepRecord> {
  return tryApi(
    '/api/staff/prep-records',
    () => {
      const records = loadPrep()
      records.unshift(rec)
      savePrep(records)
      return rec
    },
    { method: 'POST', body: JSON.stringify(rec) },
  )
}

export function patchPrepRecord(id: string, patch: Partial<PrepRecord>): Promise<PrepRecord | null> {
  return tryApi(
    '/api/staff/prep-records/' + encodeURIComponent(id),
    () => {
      let updated: PrepRecord | null = null
      const records = loadPrep().map((r) => {
        if (r.id !== id) return r
        updated = { ...r, ...patch }
        return updated
      })
      savePrep(records)
      return updated
    },
    { method: 'PATCH', body: JSON.stringify(patch) },
  )
}

// ── ⑦ 케어 성과 · 사후관리 ──────────────────────────────────
// 숫자 일관성: 개입 23건 = 개선 12 + 진행 중 6 + 미개선 2 + 평가 대기 3.
// rows는 대표 8건 샘플(미개선 2건은 전건 노출) — 차주명·등급·현재점수는 careData와 일치.
export function getVerification(): Promise<VerificationData> {
  return tryApi('/api/staff/verification', () => ({
    kpi: { intervened: 23, better: 12, progress: 6, worse: 2, avgChange: -8.4, auc: 0.86 },
    rows: [
      { borrowerId: 'doori', name: '두리김밥', grade: 'C', before: 79, after: 67, result: 'better', next: '정기 점검 유지' },
      { borrowerId: 'sodam', name: '소담밥상', grade: 'B', before: 58, after: 47, result: 'better', next: '정기 점검 유지' },
      { borrowerId: 'kim', name: '효자동 분식', grade: 'A', before: 49, after: 38, result: 'better', next: '정기 점검 유지' },
      { borrowerId: 'sol', name: '솔밭삼겹살', grade: 'D', before: 81, after: 76, result: 'progress', next: '상담 진행 · 경과 관찰' },
      { borrowerId: 'park', name: '정읍 한식당', grade: 'C', before: 77, after: 72, result: 'progress', next: '상담 진행 · 경과 관찰' },
      { borrowerId: 'jang', name: '신시가지 카페', grade: 'C', before: 60, after: 55, result: 'progress', next: '상담 진행 · 경과 관찰' },
      { borrowerId: 'narae', name: '나래국밥', grade: 'D', before: 71, after: 78, result: 'worse', next: '에스컬레이션 검토' },
      { borrowerId: 'min', name: '민들레칼국수', grade: 'C', before: 63, after: 70, result: 'worse', next: '에스컬레이션 검토' },
    ],
    model: { auc: 0.86, recall: 0.81, precision: 0.74, updatedAt: '2026-06-08', version: 'miri-lgbm-v3' },
  }))
}
