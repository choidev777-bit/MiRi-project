import React from 'react';

/**
 * MIRI RegionMap — 시·군 choropleth 지도 (관제실 차트 규약).
 * · 값 없는 구역은 dim 회색, 값 있는 구역만 신호색.
 * · 지역명은 지도 안에 쓰지 않는다 — 호버 시 툴팁(이름 · 건수)으로.
 * · 구역 위에는 건수 숫자만.
 * viewBox 320×300 (≈1.07:1) — 실제 경계 데이터는 region-maps.js 참고
 * (전북·광주·전남: window.MIRI_REGION_MAPS, 통계청 2013 GeoJSON 근사).
 */
const { useState: useStateRM } = React;

function defaultChoro(n) {
  return n >= 3 ? 'var(--miri-risk)' : n === 2 ? 'var(--miri-caution)' : n === 1 ? 'var(--miri-watch)' : '#EDEFF3';
}

export function RegionMap({ map, values = {}, choro = defaultChoro, width = 320, height = 300, style }) {
  const [hover, setHover] = useStateRM(null);
  if (!map || !map.districts) return null;
  const countOf = (d) => values[d.name] || 0;
  const hd = hover ? map.districts.find((d) => d.name === hover) : null;
  return (
    <svg viewBox={'0 0 ' + width + ' ' + height} style={{ width: '100%', height: 'auto', display: 'block', fontFamily: 'var(--font-ui)', ...style }}
      onMouseLeave={() => setHover(null)} role="img" aria-label={(map.full || map.label || '') + ' 지역별 현황'}>
      {map.districts.map((d) => {
        const n = countOf(d), on = n > 0, isHover = hover === d.name;
        return (d.rings || [d.pts]).map((pts, ri) => (
          <polygon key={d.name + ri} points={pts}
            fill={on ? choro(n) : '#EDEFF3'}
            stroke={isHover ? 'rgba(17,24,39,.55)' : '#fff'}
            strokeWidth={isHover ? 1.6 : 1.2}
            style={{ transition: 'fill .14s ease' }}
            onMouseEnter={() => setHover(d.name)} />
        ));
      })}
      {map.districts.map((d) => {
        const n = countOf(d);
        if (!n || hover === d.name) return null;
        return (
          <text key={'n' + d.name} x={d.cx} y={d.cy + 3.5} textAnchor="middle" pointerEvents="none"
            style={{ fontSize: '10px', fontWeight: 700, fill: n >= 2 ? '#fff' : 'var(--miri-ink)', fontVariantNumeric: 'tabular-nums' }}>{n}</text>
        );
      })}
      {hd && (
        <g pointerEvents="none">
          <rect x={hd.cx - 32} y={hd.cy - 14} width="64" height="21" rx="5" fill="rgba(17,24,39,.92)" />
          <text x={hd.cx} y={hd.cy + 0.5} textAnchor="middle" dominantBaseline="middle"
            style={{ fontSize: '11px', fontWeight: 700, fill: '#fff', fontVariantNumeric: 'tabular-nums' }}>
            {hd.name} · {countOf(hd)}
          </text>
        </g>
      )}
    </svg>
  );
}
