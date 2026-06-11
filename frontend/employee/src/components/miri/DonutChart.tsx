import type { CSSProperties } from 'react'
import type { SignalState } from '@/components/miri/SignalDot'

/**
 * MIRI DonutChart — 등급/구성 분포 도넛. 가운데 큰 숫자 + 그 아래 작은 라벨.
 * 범례는 도넛 안에 넣지 않는다(밖에서 행으로). 지름 120–170px 권장 —
 * 너무 작으면 가운데 숫자가 답답해진다.
 */
export interface DonutSegment {
  value: number
  /** 신호 톤(safe/watch/caution/risk) — color 미지정 시 사용. */
  tone?: SignalState
  /** 직접 색 지정(토큰 var() 권장). */
  color?: string
}

export interface DonutChartProps {
  segments: DonutSegment[]
  /** 가운데 숫자. 생략 시 합계. */
  centerValue?: number | string
  /** 숫자 아래 작은 라벨 (예: '담당 차주'). */
  centerLabel?: string
  /** 지름(px). 120–170 권장. @default 146 */
  size?: number
  /** 링 두께. @default 16 */
  thickness?: number
  style?: CSSProperties
}

const TONE_COLOR: Record<SignalState, string> = {
  safe: 'var(--miri-safe)',
  watch: 'var(--miri-watch)',
  caution: 'var(--miri-caution)',
  risk: 'var(--miri-risk)',
}

export function DonutChart({ segments = [], centerValue, centerLabel, size = 146, thickness = 16, style }: DonutChartProps) {
  const R = 46
  const C = 2 * Math.PI * R
  const total = segments.reduce((s, x) => s + (x.value || 0), 0) || 1

  // 호 시작 오프셋을 미리 누적 계산 — 렌더 클로저 내 변수 재할당 금지(react-hooks/immutability).
  const arcs: { key: number; color: string; dash: number; offset: number }[] = []
  let acc = 0
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (!seg.value) continue
    const frac = seg.value / total
    arcs.push({
      key: i,
      color: seg.color || (seg.tone && TONE_COLOR[seg.tone]) || 'var(--miri-primary)',
      dash: frac * C,
      offset: -acc * C,
    })
    acc += frac
  }

  return (
    <svg viewBox="0 0 130 130" style={{ width: `${size}px`, height: `${size}px`, display: 'block', ...style }} aria-hidden="true">
      <circle cx="65" cy="65" r={R} fill="none" stroke="var(--miri-surface-cool)" strokeWidth={thickness} />
      <g transform="rotate(-90 65 65)">
        {arcs.map((arc) => (
          <circle
            key={arc.key}
            cx="65"
            cy="65"
            r={R}
            fill="none"
            stroke={arc.color}
            strokeWidth={thickness}
            strokeDasharray={`${arc.dash} ${C - arc.dash}`}
            strokeDashoffset={arc.offset}
            strokeLinecap="butt"
          />
        ))}
      </g>
      <text
        x="65"
        y={centerLabel ? 63 : 65}
        textAnchor="middle"
        dominantBaseline={centerLabel ? undefined : 'central'}
        style={{ fontFamily: 'var(--font-number)', fontSize: '31px', fontWeight: 800, fill: 'var(--miri-ink)', letterSpacing: '-0.02em' }}
      >
        {centerValue != null ? centerValue : total}
      </text>
      {centerLabel && (
        <text
          x="65"
          y="84"
          textAnchor="middle"
          style={{ fontFamily: 'var(--font-ui)', fontSize: '9.5px', fontWeight: 600, fill: 'var(--miri-muted)' }}
        >
          {centerLabel}
        </text>
      )}
    </svg>
  )
}

export default DonutChart
