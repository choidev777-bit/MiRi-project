/* 직원앱 표시 라벨/메타 상수 — API명세 §3 "프론트 하드코딩" 영역.
   백엔드는 grade/arche/status 같은 코드값만 보내고, 화면 라벨·토큰은 여기서 매핑한다.
   색은 절대 하드코딩하지 않는다 — 전부 var(--miri-*) 토큰 참조 문자열. */

import type {
  Arche,
  BorrowerStatus,
  CareResult,
  FinanceType,
  Grade,
} from '@/api/types'

// ── 등급 메타 (A 안정 / B 양호 / C 주의 / D 우선 케어) ──────
export interface GradeMeta {
  label: string
  tone: 'a' | 'b' | 'c' | 'd'
  care: string
  /** 신호 색 토큰 (점·차트용) */
  color: string
  /** 텍스트 강조용 토큰 */
  textColor: string
}

export const GRADE_META: Record<Grade, GradeMeta> = {
  A: { label: '안정', tone: 'a', care: '정기 점검', color: 'var(--miri-grade-a)', textColor: 'var(--miri-grade-a-text)' },
  B: { label: '양호', tone: 'b', care: '경과 관찰', color: 'var(--miri-grade-b)', textColor: 'var(--miri-grade-b-text)' },
  C: { label: '주의', tone: 'c', care: '선제 관리 필요', color: 'var(--miri-grade-c)', textColor: 'var(--miri-grade-c-text)' },
  D: { label: '우선 케어', tone: 'd', care: '우선 케어 대상', color: 'var(--miri-grade-d)', textColor: 'var(--miri-grade-d-text)' },
}

export const GRADE_ORDER: Grade[] = ['D', 'C', 'B', 'A']

// ── 케이스 상태 라벨 (데모 원문) ─────────────────────────────
export interface StatusMeta {
  label: string
  tone: BorrowerStatus
}

export const STATUS_META: Record<BorrowerStatus, StatusMeta> = {
  new: { label: '미확인', tone: 'new' },
  confirmed: { label: '확인 완료', tone: 'confirmed' },
  preparing: { label: '상담 준비중', tone: 'preparing' },
  done: { label: '상담 완료', tone: 'done' },
  reopen: { label: '재개입 필요', tone: 'reopen' },
}

// ── 위험사유 라벨 (arche 8종 → 한글) ────────────────────────
export const ARCHE_LABEL: Record<Arche, string> = {
  cashgap: '자금 공백',
  sales: '매출 급감',
  cost: '고정비 부담',
  settle: '정산 지연',
  seasonal: '계절 둔화',
  card: '한도 근접',
  newstore: '개업 초기',
  stable: '안정',
}

// ── 금융지원 타입 라벨 ──────────────────────────────────────
export const TYPE_LABEL: Record<FinanceType, string> = {
  loan: '대출',
  gov: '정부지원',
  extend: '만기연장',
  restart: '재기지원',
}

// ── 에스컬레이션 4단계 (검증 화면 — 데모 원문) ──────────────
export interface EscalationStep {
  key: string
  step: string
  title: string
  desc: string
}

export const ESCALATION: EscalationStep[] = [
  { key: 'recall', step: '1', title: '재상담', desc: '추가 자료를 확인하고 다시 상담 일정을 잡습니다.' },
  { key: 'face', step: '2', title: '대면 상담', desc: '지점 방문으로 깊이 있는 점검을 진행합니다.' },
  { key: 'debt', step: '3', title: '채무조정 연계', desc: '새출발기금 등 채무조정으로 상환 부담을 조정합니다.' },
  { key: 'restart', step: '4', title: '재기지원 연계', desc: '재기지원 컨설팅·정책자금으로 재기를 돕습니다.' },
]

// ── 개입 결과 라벨 (검증 화면) ──────────────────────────────
export interface ResultMeta {
  label: string
  tone: 'a' | 'b' | 'd'
  /** 기본 다음 조치 문구 */
  next: string
}

export const RESULT_META: Record<CareResult, ResultMeta> = {
  better: { label: '개선', tone: 'a', next: '정기 점검 유지' },
  progress: { label: '진행 중', tone: 'b', next: '상담 진행 · 경과 관찰' },
  worse: { label: '미개선', tone: 'd', next: '에스컬레이션 검토' },
}

// ── 상담 기록 상태 라벨 ─────────────────────────────────────
export const PREP_STATUS_LABEL: Record<'ready' | 'done', string> = {
  ready: '상담 대기',
  done: '상담 완료',
}
