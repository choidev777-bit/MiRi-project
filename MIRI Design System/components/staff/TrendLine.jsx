import React from 'react';

/**
 * MIRI TrendLine — 위험점수 추이 라인 차트 (관제실 차트 규약).
 * · Y축 숫자 라벨 없음 — 기준선(점선 + 짧은 라벨)만.
 * · X축은 월 단위 눈금 (마지막 점 = 이번 달).
 * · 비율 ≈ 2.2:1 (기본 340×150). 너무 납작하면 변화가 안 보인다 —
 *   height는 width의 40% 이상을 유지할 것.
 */
const TONE_COLOR = {
  safe: 'var(--miri-safe)', watch: 'var(--miri-watch)',
  caution: 'var(--miri-caution)', risk: 'var(--miri-risk)',
  primary: 'var(--miri-primary)',
};
const TONE_TEXT = {
  safe: 'var(--miri-safe-text)', watch: 'var(--miri-watch-text)',
  caution: 'var(--miri-caution-text)', risk: 'var(--miri-risk-text)',
};

export function TrendLine({ points = [], tone = 'caution', max = 100, thresholds = [], caption, width = 340, height = 150, style }) {
  if (points.length < 2) return null;
  const padL = 12, padR = 12, padT = 12, padB = 28;
  const innerW = width - padL - padR, innerH = height - padT - padB;
  const x = (i) => padL + i / (points.length - 1) * innerW;
  const y = (v) => padT + (1 - v / max) * innerH;
  const line = points.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const last = points.length - 1;
  const now = new Date();
  const months = points.map((_, i) => new Date(now.getFullYear(), now.getMonth() - (points.length - 1 - i), 1).getMonth() + 1);
  const stroke = TONE_COLOR[tone] || tone;
  return (
    <div style={{ fontFamily: 'var(--font-ui)', ...style }}>
      <svg viewBox={'0 0 ' + width + ' ' + height} style={{ width: '100%', height: 'auto', display: 'block', minHeight: Math.round(height * 0.85) + 'px' }} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <line x1={padL} y1={y(0)} x2={width - padR} y2={y(0)} stroke="var(--miri-hairline-strong)" strokeWidth="1" />
        {thresholds.map((th, i) => (
          <g key={i}>
            <line x1={padL} y1={y(th.value)} x2={width - padR} y2={y(th.value)}
              stroke={TONE_COLOR[th.tone] || th.color || 'var(--miri-hairline-strong)'} strokeWidth="1.1" strokeDasharray="4 3" />
            {th.label && (
              <text x={width - padR} y={y(th.value) - 4} textAnchor="end"
                style={{ fontSize: '8.5px', fontWeight: 700, fill: TONE_TEXT[th.tone] || th.color || 'var(--miri-muted)' }}>{th.label}</text>
            )}
          </g>
        ))}
        <path d={line} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r={i === last ? 4 : 2.3}
            fill={i === last ? stroke : '#fff'} stroke={stroke} strokeWidth="1.8" />
        ))}
        {months.map((m, i) => (
          <text key={'m' + i} x={x(i)} y={height - 9} textAnchor="middle"
            style={{ fontSize: '8.5px', fill: 'var(--miri-muted)', fontVariantNumeric: 'tabular-nums' }}>{m}</text>
        ))}
      </svg>
      {caption && <div style={{ fontSize: '10.5px', color: 'var(--miri-muted)', textAlign: 'right', marginTop: '2px' }}>{caption}</div>}
    </div>
  );
}
