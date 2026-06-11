import { useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'

/**
 * MIRI RegionMap — 시·군 choropleth 지도 (관제실 차트 규약).
 * · 값(건수) 없는 구역은 dim 회색, 값 있는 구역만 신호색.
 * · 지역명은 지도 안에 쓰지 않는다 — 호버 시 타이틀(이름 · 건수)로.
 * · 구역 위에는 건수 숫자만.
 *
 * 데이터는 반드시 props로 받는다(mock 직접 import 금지).
 * group은 mock/regionMaps.ts의 REGION_MAPS['전북'|'광주'|'전남'] 항목 형태.
 */
export interface RegionMapRegion {
  name: string
  /** SVG path data (d 속성). */
  path: string
  /** 건수 라벨 앵커(중심 근사). */
  labelX: number
  labelY: number
}

export interface RegionMapGroup {
  viewBox: string
  regions: RegionMapRegion[]
}

export interface RegionMapProps {
  /** REGION_MAPS의 한 지역그룹 항목 ({ viewBox, regions }). */
  group: RegionMapGroup
  /** 구역명 → 건수. */
  counts: Record<string, number>
  /** 구역 클릭/Enter 시 호출. */
  onSelect?: (name: string) => void
  /** 건수 → 채움색. 기본: 0 dim · 1 watch · 2 caution · 3+ risk. */
  choro?: (n: number) => string
  /** 지도 aria-label 접두 (예: '전라북도'). */
  title?: string
  style?: CSSProperties
}

function defaultChoro(n: number): string {
  return n >= 3
    ? 'var(--miri-risk)'
    : n === 2
      ? 'var(--miri-caution)'
      : n === 1
        ? 'var(--miri-watch)'
        : 'var(--miri-surface-cool)'
}

export function RegionMap({ group, counts, onSelect, choro = defaultChoro, title, style }: RegionMapProps) {
  const [hover, setHover] = useState<string | null>(null)
  if (!group || !group.regions || group.regions.length === 0) return null

  const countOf = (name: string) => counts[name] ?? 0
  const interactive = !!onSelect

  const onKeyDown = (e: KeyboardEvent<SVGPathElement>, name: string) => {
    if (!onSelect) return
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault()
      onSelect(name)
    }
  }

  return (
    <svg
      viewBox={group.viewBox}
      style={{ width: '100%', height: 'auto', display: 'block', fontFamily: 'var(--font-ui)', ...style }}
      onMouseLeave={() => setHover(null)}
      role="img"
      aria-label={`${title ?? ''} 지역별 현황`.trim()}
    >
      {group.regions.map((d) => {
        const n = countOf(d.name)
        const on = n > 0
        const isHover = hover === d.name
        return (
          <path
            key={d.name}
            d={d.path}
            className={interactive ? 'miri-focusable' : undefined}
            fill={on ? choro(n) : 'var(--miri-surface-cool)'}
            stroke={isHover ? 'var(--miri-ink-soft)' : 'var(--miri-surface)'}
            strokeWidth={isHover ? 1.6 : 1.2}
            opacity={on || isHover ? 1 : 0.6}
            style={{ transition: 'fill .14s ease, opacity .14s ease', cursor: interactive ? 'pointer' : 'default' }}
            tabIndex={interactive ? 0 : undefined}
            role={interactive ? 'button' : undefined}
            aria-label={interactive ? `${d.name} ${n}건` : undefined}
            onMouseEnter={() => setHover(d.name)}
            onFocus={() => setHover(d.name)}
            onBlur={() => setHover(null)}
            onClick={onSelect ? () => onSelect(d.name) : undefined}
            onKeyDown={onSelect ? (e) => onKeyDown(e, d.name) : undefined}
          >
            <title>{`${d.name} · ${n}건`}</title>
          </path>
        )
      })}
      {group.regions.map((d) => {
        const n = countOf(d.name)
        if (!n || hover === d.name) return null
        return (
          <text
            key={'n' + d.name}
            x={d.labelX}
            y={d.labelY + 3.5}
            textAnchor="middle"
            pointerEvents="none"
            style={{
              fontSize: '10px',
              fontWeight: 700,
              fill: n >= 2 ? 'var(--miri-on-dark)' : 'var(--miri-ink)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {n}
          </text>
        )
      })}
      {hover &&
        (() => {
          const hd = group.regions.find((d) => d.name === hover)
          if (!hd) return null
          return (
            <g pointerEvents="none">
              <rect
                x={hd.labelX - 36}
                y={hd.labelY - 14}
                width="72"
                height="21"
                rx="5"
                style={{ fill: 'color-mix(in srgb, var(--miri-ink) 92%, transparent)' }}
              />
              <text
                x={hd.labelX}
                y={hd.labelY + 0.5}
                textAnchor="middle"
                dominantBaseline="middle"
                style={{ fontSize: '11px', fontWeight: 700, fill: 'var(--miri-on-dark)', fontVariantNumeric: 'tabular-nums' }}
              >
                {hd.name} · {countOf(hd.name)}
              </text>
            </g>
          )
        })()}
    </svg>
  )
}

export default RegionMap
