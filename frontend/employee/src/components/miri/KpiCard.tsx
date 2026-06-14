import type { CSSProperties, ReactNode } from 'react'

/**
 * MIRI KpiCard — 직원 대시보드 KPI 카드. 낮은 radius, 1px 헤어라인, 플랫(그림자 없음).
 * 아이콘 + 라벨 + 큰 숫자(tabular-nums) + 변화량 + 메타 한 줄.
 */
export interface KpiCardProps {
  label: string
  value: ReactNode
  unit?: string
  /** 라벨 우측 아이콘 슬롯 (lucide 아이콘 등). */
  icon?: ReactNode
  /** 변화 텍스트, 예: "▲ 3" 또는 "+8.4%". */
  delta?: string
  /** 변화량 색 톤. @default "neutral" */
  deltaTone?: 'up' | 'down' | 'neutral'
  /** 큰 숫자 값 색 톤 — 개선=up(초록)·악화=down(빨강). @default "neutral"(잉크) */
  valueTone?: 'up' | 'down' | 'neutral'
  /** 메타(캡션) 색 톤. @default "neutral"(muted) */
  metaTone?: 'up' | 'down' | 'neutral'
  /** 숫자 아래 캡션 (출처·기간…). */
  meta?: ReactNode
  /** 헤드라인 KPI용 네이비 강조 변형. */
  accent?: boolean
  style?: CSSProperties
}

const TONES: Record<NonNullable<KpiCardProps['deltaTone']>, string> = {
  up: 'var(--miri-safe-text)',
  down: 'var(--miri-risk-text)',
  neutral: 'var(--miri-muted)',
}

export function KpiCard({ label, value, unit, icon, delta, deltaTone = 'neutral', valueTone = 'neutral', metaTone = 'neutral', meta, accent = false, style }: KpiCardProps) {
  return (
    <div
      style={{
        fontFamily: 'var(--font-ui)',
        background: accent ? 'var(--miri-primary-strong)' : 'var(--miri-surface)',
        border: accent ? '1px solid transparent' : '1px solid var(--miri-hairline)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-panel)',
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)' }}>{label}</span>
        {icon && (
          <span aria-hidden="true" style={{ display: 'inline-flex', color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)' }}>
            {icon}
          </span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
        <span
          style={{
            fontFamily: 'var(--font-number)',
            fontSize: 'var(--type-kpi-size)',
            lineHeight: 'var(--type-kpi-line)',
            fontWeight: 700,
            letterSpacing: 'var(--type-kpi-tracking)',
            fontVariantNumeric: 'tabular-nums',
            color: accent ? 'var(--miri-on-dark)' : valueTone !== 'neutral' ? TONES[valueTone] : 'var(--miri-ink)',
          }}
        >
          {value}
        </span>
        {unit && (
          <span style={{ fontSize: '15px', fontWeight: 600, color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-ink-soft)' }}>{unit}</span>
        )}
        {delta && (
          <span
            style={{
              fontSize: '13px',
              fontWeight: 600,
              marginLeft: '2px',
              color: accent ? 'var(--miri-on-dark)' : TONES[deltaTone],
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {delta}
          </span>
        )}
      </div>
      {meta && <div style={{ fontSize: '12px', color: accent ? 'var(--miri-on-dark-soft)' : metaTone !== 'neutral' ? TONES[metaTone] : 'var(--miri-muted)' }}>{meta}</div>}
    </div>
  )
}

export default KpiCard
