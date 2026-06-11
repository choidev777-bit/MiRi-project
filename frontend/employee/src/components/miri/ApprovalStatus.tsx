import type { CSSProperties } from 'react'

/**
 * MIRI ApprovalStatus — Human-in-the-loop(HITL) 게이트 표시기.
 * AI 초안 → 직원 승인 → 고객 연락의 경계를 명시한다. 승인 전 고객 연락 자동 실행 금지.
 *
 * 관제실 규칙: 기본은 조용한 점+라벨(컬러 필/필 금지). variant="outline"은
 * 승인 패널 한 곳에서만 쓰는 1px 사각 외곽선 강조.
 */
export type ApprovalStatusValue =
  | 'draft'
  | 'pending'
  | 'needs-review'
  | 'approved'
  | 'rejected'
  | 'auto-blocked'
  | 'held'
  | 'sent'

export interface ApprovalStatusProps {
  /** @default "pending" */
  status?: ApprovalStatusValue
  /** "plain" = 점+라벨(기본, 밀집 행용); "outline" = 1px 사각 태그. @default "plain" */
  variant?: 'plain' | 'outline'
  /** 라벨 뒤에 붙는 담당자 이름. */
  assignee?: string
  style?: CSSProperties
}

const MAP: Record<ApprovalStatusValue, { label: string; dot: string; fg: string }> = {
  draft: { label: '초안', dot: 'var(--miri-primary-action)', fg: 'var(--miri-ink)' },
  pending: { label: '승인 대기', dot: 'var(--miri-watch)', fg: 'var(--miri-ink)' },
  'needs-review': { label: '검토 필요', dot: 'var(--miri-caution)', fg: 'var(--miri-ink)' },
  approved: { label: '승인 완료', dot: 'var(--miri-safe)', fg: 'var(--miri-ink)' },
  rejected: { label: '반려', dot: 'var(--miri-risk)', fg: 'var(--miri-ink)' },
  'auto-blocked': { label: '자동 차단', dot: 'var(--miri-risk)', fg: 'var(--miri-ink)' },
  held: { label: '보류', dot: 'var(--miri-hairline-strong)', fg: 'var(--miri-ink-soft)' },
  sent: { label: '연락 완료', dot: 'var(--miri-primary)', fg: 'var(--miri-ink)' },
}

export function ApprovalStatus({ status = 'pending', variant = 'plain', assignee, style }: ApprovalStatusProps) {
  const s = MAP[status] ?? MAP.pending
  const outlined = variant === 'outline'

  return (
    <span
      role="status"
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        color: s.fg,
        fontSize: '12px',
        fontWeight: 600,
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
        ...(outlined
          ? {
              background: 'var(--miri-surface)',
              padding: '4px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--miri-hairline-strong)',
            }
          : null),
        ...style,
      }}
    >
      <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '999px', background: s.dot, flex: 'none' }} />
      {s.label}
      {assignee && <span style={{ color: 'var(--miri-muted)', fontWeight: 400 }}>· {assignee}</span>}
    </span>
  )
}

export default ApprovalStatus
