import type { CSSProperties } from 'react'

/**
 * MIRI Delta — 색 들어간 ▲▼ 변화량. 위험점수처럼 "오르면 나쁜" 지표가 기본
 * (▲ = risk red, ▼ = safe green). 매출처럼 오르면 좋은 지표는 goodWhenUp.
 * 숫자는 tabular-nums, 0이면 ± 회색. 색+숫자 병행 — 색 단독 전달 금지.
 */
export interface DeltaProps {
  /** 변화량(부호 포함). */
  value: number
  /** 오르면 좋은 지표인가(매출 등). 위험점수는 false. @default false */
  goodWhenUp?: boolean
  /** 폰트 크기(px). @default 13 */
  size?: number
  style?: CSSProperties
}

export function Delta({ value = 0, goodWhenUp = false, size = 13, style }: DeltaProps) {
  const up = value > 0
  const flat = value === 0
  const improving = flat ? null : up ? goodWhenUp : !goodWhenUp
  const color = flat
    ? 'var(--miri-muted)'
    : improving
      ? 'var(--miri-safe-text)'
      : 'var(--miri-risk-text)'
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'baseline',
        gap: '1px',
        fontFamily: 'var(--font-ui)',
        fontSize: `${size}px`,
        fontWeight: 700,
        color,
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      <span aria-hidden="true">{flat ? '±' : up ? '▲' : '▼'}</span>
      {Math.abs(value)}
      <span className="miri-visually-hidden">
        {flat ? '변화 없음' : `${up ? '상승' : '하락'} ${Math.abs(value)}${improving ? ' (개선)' : ' (악화)'}`}
      </span>
    </span>
  )
}

export default Delta
