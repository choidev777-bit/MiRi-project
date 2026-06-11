import type { CSSProperties, ReactNode } from 'react'

/**
 * MIRI EvidenceChip — 모든 판단 카드에 붙는 조용한 신뢰 메타데이터.
 * 출처 / 동의 범위 / 근거 / 최근 업데이트 / 직원 승인·검토를 표기 —
 * AI 쇼케이스가 아니라 은행 서비스 안의 차분한 각주처럼 읽힌다.
 */
export interface EvidenceChipProps {
  /** 이 칩이 문서화하는 항목. @default "source" */
  kind?: 'source' | 'consent' | 'evidence' | 'updated' | 'approval' | 'review'
  /** 값 텍스트, 예: "카드매출, 배달정산, 리뷰 24건". */
  children: ReactNode
  style?: CSSProperties
}

const LABELS: Record<NonNullable<EvidenceChipProps['kind']>, string> = {
  source: '출처',
  consent: '동의 범위',
  evidence: '근거',
  updated: '최근 업데이트',
  approval: '직원 승인',
  review: '직원 검토',
}

export function EvidenceChip({ kind = 'source', children, style }: EvidenceChipProps) {
  const label = LABELS[kind] ?? LABELS.source

  return (
    <span
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        background: 'transparent',
        color: 'var(--miri-muted)',
        padding: '5px 11px',
        borderRadius: 'var(--radius-pill)',
        border: '1px solid var(--miri-hairline-strong)',
        fontSize: '12px',
        lineHeight: 1.5,
        fontWeight: 400,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      <span aria-hidden="true" style={{ width: '4px', height: '4px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', flex: 'none' }} />
      <span style={{ fontWeight: 600, color: 'var(--miri-ink-soft)' }}>{label}</span>
      <span>{children}</span>
    </span>
  )
}

export default EvidenceChip
