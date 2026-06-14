import React from 'react';

/**
 * MIRI DonutChart — 등급/구성 분포 도넛. 가운데 큰 숫자 + 그 아래 작은 라벨.
 * 범례는 도넛 안에 넣지 않는다(밖에서 행으로). 지름 120–170px 권장 —
 * 너무 작으면 가운데 숫자가 답답해진다.
 */
const TONE_COLOR = {
  safe: 'var(--miri-safe)', watch: 'var(--miri-watch)',
  caution: 'var(--miri-caution)', risk: 'var(--miri-risk)',
};

export function DonutChart({ segments = [], centerValue, centerLabel, size = 146, thickness = 16, style }) {
  const R = 46, C = 2 * Math.PI * R;
  const total = segments.reduce((s, x) => s + (x.value || 0), 0) || 1;
  let acc = 0;
  return (
    <svg viewBox="0 0 130 130" style={{ width: size + 'px', height: size + 'px', display: 'block', ...style }} aria-hidden="true">
      <circle cx="65" cy="65" r={R} fill="none" stroke="#EEF0F2" strokeWidth={thickness} />
      <g transform="rotate(-90 65 65)">
        {segments.map((seg, i) => {
          if (!seg.value) return null;
          const frac = seg.value / total, dash = frac * C;
          const el = (
            <circle key={i} cx="65" cy="65" r={R} fill="none"
              stroke={seg.color || TONE_COLOR[seg.tone] || 'var(--miri-primary)'}
              strokeWidth={thickness} strokeDasharray={dash + ' ' + (C - dash)}
              strokeDashoffset={-acc * C} strokeLinecap="butt" />
          );
          acc += frac; return el;
        })}
      </g>
      <text x="65" y={centerLabel ? 63 : 65} textAnchor="middle" dominantBaseline={centerLabel ? undefined : 'central'}
        style={{ fontFamily: 'var(--font-number)', fontSize: '31px', fontWeight: 800, fill: 'var(--miri-ink)', letterSpacing: '-0.02em' }}>
        {centerValue != null ? centerValue : total}
      </text>
      {centerLabel && (
        <text x="65" y="84" textAnchor="middle" style={{ fontFamily: 'var(--font-ui)', fontSize: '9.5px', fontWeight: 600, fill: 'var(--miri-muted)' }}>
          {centerLabel}
        </text>
      )}
    </svg>
  );
}
