import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import type { SalesPoint } from '@/api/types'

/**
 * 최근 6개월 매출 추이 — 데모 lineChart()의 Recharts 이식.
 * 라인 var(--miri-primary), 채움 var(--miri-soft) 그라데이션(차트 채움은 틴트 허용).
 * 마지막 달 점·라벨 강조 + 하단 "6개월 전 대비" 파생 증감 표시.
 */
export interface Sales6ChartProps {
  data: SalesPoint[]
}

interface DotRenderProps {
  cx?: number
  cy?: number
  index?: number
}

interface TickRenderProps {
  x?: string | number
  y?: string | number
  index?: number
  payload?: { value?: string | number }
}

export default function Sales6Chart({ data }: Sales6ChartProps) {
  const vals = data.map((d) => d.v)
  const mx = vals.length ? Math.max(...vals) : 0
  const mn = vals.length ? Math.min(...vals) : 0
  const span = mx - mn || 1
  const lo = mn - span * 0.35
  const hi = mx + span * 0.35
  const lastIdx = data.length - 1

  const firstV = data[0]?.v ?? 0
  const lastV = data[lastIdx]?.v ?? 0
  const pct = firstV ? Math.round(((lastV - firstV) / firstV) * 100) : 0
  const down = pct < 0

  const renderDot = ({ cx, cy, index }: DotRenderProps) => {
    const last = index === lastIdx
    return (
      <circle
        key={`sales6-dot-${index ?? 0}`}
        cx={cx}
        cy={cy}
        r={last ? 4.5 : 2.6}
        fill={last ? 'var(--miri-primary)' : 'var(--miri-surface)'}
        stroke="var(--miri-primary)"
        strokeWidth={1.8}
      />
    )
  }

  const renderTick = ({ x, y, index, payload }: TickRenderProps) => {
    const last = index === lastIdx
    return (
      <text
        x={x}
        y={y}
        dy={10}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight={last ? 700 : 400}
        fill={last ? 'var(--miri-ink)' : 'var(--miri-muted)'}
      >
        {payload?.value}
      </text>
    )
  }

  return (
    <div>
      <div style={{ width: '100%', height: 140 }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 16, right: 10, bottom: 0, left: 10 }}>
            <defs>
              <linearGradient id="miriSales6Fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--miri-soft)" stopOpacity={0.9} />
                <stop offset="100%" stopColor="var(--miri-soft)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="m" axisLine={false} tickLine={false} interval={0} height={24} tick={renderTick} />
            <YAxis hide domain={[lo, hi]} />
            <Area
              type="linear"
              dataKey="v"
              stroke="var(--miri-primary)"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="url(#miriSales6Fill)"
              dot={renderDot}
              activeDot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* 6개월 전 대비 파생 증감 (데모 .lc-foot) */}
      <div className="mt-[10px] flex items-center justify-between text-[12.5px] text-miri-ink-soft">
        <span>6개월 전 대비</span>
        <span
          className={`inline-flex items-baseline gap-[2px] font-bold tabular-nums ${
            down ? 'text-miri-caution-text' : 'text-miri-safe-text'
          }`}
        >
          {down ? '▼' : '▲'} {Math.abs(pct)}%
        </span>
      </div>
    </div>
  )
}
