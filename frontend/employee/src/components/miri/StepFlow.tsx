import type { CSSProperties } from 'react'

/**
 * MIRI StepFlow — 작업 흐름 단계 바. 페이지 최상단 중앙에 sticky로 고정한다.
 * 상태는 두 가지뿐: 진행중(파랑, 도달한 단계) / 대기(회색, 아직).
 * 초록 '완료' 상태를 따로 두지 않는다 — 단순함이 규칙.
 */
export interface StepFlowProps {
  /** 단계 라벨들. 예: ['금융·케어 선택', 'AI 대본 생성', '저장 → 상담 대기'] */
  steps: string[]
  /** 도달한 단계(1-기준). current 이하 = 진행중, 초과 = 대기. @default 1 */
  current?: number
  /** 상단 고정 여부. @default true */
  sticky?: boolean
  style?: CSSProperties
}

export function StepFlow({ steps = [], current = 1, sticky = true, style }: StepFlowProps) {
  return (
    <div
      style={{
        position: sticky ? 'sticky' : 'static',
        top: 0,
        zIndex: 30,
        display: 'flex',
        gap: '10px',
        flexWrap: 'wrap',
        justifyContent: 'center',
        padding: '14px 30px',
        background: 'var(--miri-surface)',
        borderBottom: '1px solid var(--miri-hairline)',
        fontFamily: 'var(--font-ui)',
        ...style,
      }}
    >
      {steps.map((label, i) => {
        const active = current >= i + 1
        return (
          <div
            key={i}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              fontSize: '12px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              color: active ? 'var(--miri-primary)' : 'var(--miri-muted)',
              background: 'var(--miri-surface)',
              border: `1px solid ${active ? 'var(--miri-primary)' : 'var(--miri-hairline)'}`,
              borderRadius: '999px',
              padding: '5px 13px 5px 6px',
            }}
          >
            <span
              style={{
                width: '19px',
                height: '19px',
                borderRadius: '999px',
                display: 'grid',
                placeItems: 'center',
                fontSize: '11px',
                fontWeight: 700,
                background: active ? 'var(--miri-primary)' : 'var(--miri-surface)',
                border: `1px solid ${active ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)'}`,
                color: active ? 'var(--miri-on-dark)' : 'var(--miri-ink-soft)',
              }}
            >
              {i + 1}
            </span>
            {label}
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                marginLeft: '3px',
                color: active ? 'var(--miri-primary)' : 'var(--miri-muted)',
              }}
            >
              {active ? '진행중' : '대기'}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export default StepFlow
