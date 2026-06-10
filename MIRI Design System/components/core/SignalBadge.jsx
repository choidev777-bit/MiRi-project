import React from 'react';

/**
 * MIRI SignalBadge — a state badge that ALWAYS carries a text label.
 * Outlined style: solid surface, a 1.5px border in the pure signal color, dot
 * in the pure color, and a darker readable label. No tinted/translucent fill.
 * Color never communicates state alone. Customer-facing copy softens "risk".
 */
export function SignalBadge({ state = 'safe', audience = 'customer', label, size = 'md', style, ...rest }) {
  const copy = {
    safe: { customer: '좋아요', staff: '정상' },
    watch: { customer: '살펴볼 점', staff: '관찰' },
    caution: { customer: '이번 주 확인', staff: '주의' },
    risk: { customer: '도움 필요 신호', staff: '우선 개입' },
  };
  const tones = {
    safe: { line: 'var(--miri-safe)', text: 'var(--miri-safe-text)', ring: 'rgba(24,160,88,0.16)' },
    watch: { line: 'var(--miri-watch)', text: 'var(--miri-watch-text)', ring: 'rgba(236,164,0,0.18)' },
    caution: { line: 'var(--miri-caution)', text: 'var(--miri-caution-text)', ring: 'rgba(244,115,30,0.16)' },
    risk: { line: 'var(--miri-risk)', text: 'var(--miri-risk-text)', ring: 'rgba(217,48,37,0.16)' },
  };
  const t0 = tones[state] || tones.safe;
  // Customer screens never show a red alarm: the most-severe state is reframed
  // as a calm, official bank-blue "let's talk" invitation, not a 위험/경고.
  const t = (audience === 'customer' && state === 'risk')
    ? { line: 'var(--miri-consult)', text: 'var(--miri-consult-text)', ring: 'rgba(0,94,176,0.16)' }
    : t0;
  const text = label || (copy[state] ? copy[state][audience] : state);
  const fz = size === 'sm' ? '11px' : '12px';

  // Staff (control-room) register: a clean dot + label status indicator,
  // no container — reads tidy in dense tables instead of a floating outline.
  if (audience === 'staff') {
    return (
      <span
        style={{
          fontFamily: 'var(--font-ui)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
          color: 'var(--miri-ink)',
          fontSize: fz,
          fontWeight: 600,
          letterSpacing: '0.005em',
          lineHeight: 1.4,
          whiteSpace: 'nowrap',
          ...style,
        }}
        {...rest}
      >
        <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '999px', background: t.line, flex: 'none' }} />
        {text}
      </span>
    );
  }

  // Customer (store-coach) register: gentle outlined pill, no tinted fill.
  const pad = size === 'sm' ? '3px 9px' : '4px 11px';
  return (
    <span
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        background: 'var(--miri-surface)',
        color: t.text,
        padding: pad,
        borderRadius: 'var(--radius-pill)',
        border: `1.5px solid ${t.line}`,
        fontSize: fz,
        fontWeight: 600,
        letterSpacing: '0.01em',
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
        ...style,
      }}
      {...rest}
    >
      <span aria-hidden="true" style={{ width: '6px', height: '6px', borderRadius: '999px', background: t.line, flex: 'none' }} />
      {text}
    </span>
  );
}
