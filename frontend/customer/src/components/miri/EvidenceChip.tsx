import * as React from 'react'

/**
 * MIRI EvidenceChip — 모든 AI 판단 카드에 붙는 조용한 신뢰 메타데이터.
 * 출처 / 동의 범위 / 근거 / 최근 업데이트 / 직원 승인·검토를 라벨 주도로 표기.
 * 헤어라인 아웃라인 + 모노크롬 — 틴트·스파클 금지, 은행 서비스의 차분한 각주처럼 읽힌다.
 * (이식 원본: DS components/core/EvidenceChip.jsx + .d.ts)
 */
export interface EvidenceChipProps extends React.ComponentPropsWithoutRef<'span'> {
  /** 이 칩이 문서화하는 항목. @default "source" */
  kind?: 'source' | 'consent' | 'evidence' | 'updated' | 'approval' | 'review' | 'ai'
  /** 값 텍스트, 예: "카드매출·정산" */
  children: React.ReactNode
}

const LABELS: Record<NonNullable<EvidenceChipProps['kind']>, string> = {
  source: '출처',
  consent: '동의 범위',
  evidence: '근거',
  updated: '최근 업데이트',
  approval: '직원 승인',
  review: '직원 검토',
  ai: '직원 검토', // back-compat: "AI 설명" 배지가 아니라 사람 검토로 격하 표기
}

export function EvidenceChip({ kind = 'source', children, style, ...rest }: EvidenceChipProps) {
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
      {...rest}
    >
      <span
        aria-hidden="true"
        style={{ width: '4px', height: '4px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', flex: 'none' }}
      />
      <span style={{ fontWeight: 600, color: 'var(--miri-ink-soft)' }}>{label}</span>
      <span>{children}</span>
    </span>
  )
}
