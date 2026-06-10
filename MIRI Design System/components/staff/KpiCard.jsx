import React from 'react';

/**
 * MIRI KpiCard — a staff dashboard metric. Low radius, clear border, minimal
 * shadow for data density. Pairs a number with a labeled change and meta line.
 */
export function KpiCard({ label, value, unit, delta, deltaTone = 'neutral', meta, accent = false, style }) {
  const tones = {
    up: 'var(--miri-safe-text)',
    down: 'var(--miri-risk-text)',
    neutral: 'var(--miri-muted)',
  };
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
      <div style={{ fontSize: '13px', fontWeight: 600, color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
        <span style={{
          fontFamily: 'var(--font-number)', fontSize: 'var(--type-kpi-size)', lineHeight: 'var(--type-kpi-line)',
          fontWeight: 700, letterSpacing: 'var(--type-kpi-tracking)', fontVariantNumeric: 'tabular-nums',
          color: accent ? '#fff' : 'var(--miri-ink)',
        }}>{value}</span>
        {unit && <span style={{ fontSize: '15px', fontWeight: 600, color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-ink-soft)' }}>{unit}</span>}
        {delta && (
          <span style={{ fontSize: '13px', fontWeight: 600, marginLeft: '2px', color: accent ? '#fff' : tones[deltaTone], fontVariantNumeric: 'tabular-nums' }}>{delta}</span>
        )}
      </div>
      {meta && <div style={{ fontSize: '12px', color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)' }}>{meta}</div>}
    </div>
  );
}
