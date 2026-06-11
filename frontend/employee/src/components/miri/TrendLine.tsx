import type { CSSProperties } from 'react'
import type { SignalState } from '@/components/miri/SignalDot'

/**
 * MIRI TrendLine — 위험점수 추이 라인 차트 (관제실 차트 규약, 12개월 SVG).
 * · Y축 숫자 라벨 없음 — 기준선(점선 + 짧은 라벨)만 (예: D 75 · C 55).
 * · X축은 월 단위 눈금 (마지막 점 = 이번 달).
 * · 비율 ≈ 2.2:1 (기본 340×150), 최소 높이 150px. 색은 전부 var(--miri-*).
 */
export interface TrendThreshold {
  value: number
  /** 기준선 라벨 (예: 'D 75'). */
  label?: string
  tone?: SignalState
  color?: string
}

export interface TrendLineProps {
  /** 시점별 값 (왼쪽=과거, 마지막=이번 달). 최소 2개. */
  points: number[]
  /** 라인 색 톤. @default "caution" */
  tone?: SignalState | 'primary'
  /** 값 스케일 최대치. @default 100 */
  max?: number
  /** 점선 기준선들 (예: D 75 · C 55). */
  thresholds?: TrendThreshold[]
  /** 차트 아래 오른쪽 캡션 (예: '최근 12개월 · 월 단위'). */
  caption?: string
  /** viewBox 크기 — 비율 2:1~2.5:1 유지. @default 340×150 */
  width?: number
  height?: number
  style?: CSSProperties
}

const TONE_COLOR: Record<string, string> = {
  safe: 'var(--miri-safe)',
  watch: 'var(--miri-watch)',
  caution: 'var(--miri-caution)',
  risk: 'var(--miri-risk)',
  primary: 'var(--miri-primary)',
}
const TONE_TEXT: Record<string, string> = {
  safe: 'var(--miri-safe-text)',
  watch: 'var(--miri-watch-text)',
  caution: 'var(--miri-caution-text)',
  risk: 'var(--miri-risk-text)',
}

export function TrendLine({
  points = [],
  tone = 'caution',
  max = 100,
  thresholds = [],
  caption,
  width = 340,
  height = 150,
  style,
}: TrendLineProps) {
  if (points.length < 2) return null
  const padL = 12
  const padR = 12
  const padT = 12
  const padB = 28
  const innerW = width - padL - padR
  const innerH = height - padT - padB
  const x = (i: number) => padL + (i / (points.length - 1)) * innerW
  const y = (v: number) => padT + (1 - v / max) * innerH
  const line = points.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ')
  const last = points.length - 1
  const now = new Date()
  const months = points.map((_, i) => new Date(now.getFullYear(), now.getMonth() - (points.length - 1 - i), 1).getMonth() + 1)
  const stroke = TONE_COLOR[tone] ?? tone

  return (
    <div style={{ fontFamily: 'var(--font-ui)', ...style }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', minHeight: `${Math.max(150, Math.round(height * 0.85))}px` }}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <line x1={padL} y1={y(0)} x2={width - padR} y2={y(0)} stroke="var(--miri-hairline-strong)" strokeWidth="1" />
        {thresholds.map((th, i) => (
          <g key={i}>
            <line
              x1={padL}
              y1={y(th.value)}
              x2={width - padR}
              y2={y(th.value)}
              stroke={(th.tone && TONE_COLOR[th.tone]) || th.color || 'var(--miri-hairline-strong)'}
              strokeWidth="1.1"
              strokeDasharray="4 3"
            />
            {th.label && (
              <text
                x={width - padR}
                y={y(th.value) - 4}
                textAnchor="end"
                style={{ fontSize: '8.5px', fontWeight: 700, fill: (th.tone && TONE_TEXT[th.tone]) || th.color || 'var(--miri-muted)' }}
              >
                {th.label}
              </text>
            )}
          </g>
        ))}
        <path d={line} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((v, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(v)}
            r={i === last ? 4 : 2.3}
            fill={i === last ? stroke : 'var(--miri-surface)'}
            stroke={stroke}
            strokeWidth="1.8"
          />
        ))}
        {months.map((m, i) => (
          <text
            key={'m' + i}
            x={x(i)}
            y={height - 9}
            textAnchor="middle"
            style={{ fontSize: '8.5px', fill: 'var(--miri-muted)', fontVariantNumeric: 'tabular-nums' }}
          >
            {m}
          </text>
        ))}
      </svg>
      {caption && <div style={{ fontSize: '10.5px', color: 'var(--miri-muted)', textAlign: 'right', marginTop: '2px' }}>{caption}</div>}
    </div>
  )
}

export default TrendLine
