/* MIRI staff-dashboard — shared presentational primitives (token-styled, inline). */

function SBadge({ state = 'watch', size = 'md' }) {
  const tones = {
    safe: ['var(--miri-safe)', 'rgba(24,160,88,0.16)', '정상'],
    watch: ['var(--miri-watch)', 'rgba(236,164,0,0.18)', '관찰'],
    caution: ['var(--miri-caution)', 'rgba(244,115,30,0.16)', '주의'],
    risk: ['var(--miri-risk)', 'rgba(217,48,37,0.16)', '우선 개입'],
  };
  const [line, ring, label] = tones[state] || tones.watch;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--miri-ink)',
      fontSize: size === 'sm' ? 11 : 12, fontWeight: 600, letterSpacing: '0.005em', whiteSpace: 'nowrap' }}>
      <span style={{ width: 8, height: 8, borderRadius: 999, background: line, flex: 'none' }} />{label}
    </span>
  );
}

function SChip({ kind = 'source', children }) {
  const labels = { source: '출처', consent: '동의 범위', evidence: '근거', updated: '최근 업데이트', approval: '직원 승인', review: '직원 검토', ai: '근거' };
  const label = labels[kind] || labels.source;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: 'transparent',
      border: '1px solid var(--miri-hairline-strong)', color: 'var(--miri-muted)', padding: '4px 11px',
      borderRadius: 999, fontSize: 12, lineHeight: 1.5 }}>
      <span style={{ width: 4, height: 4, borderRadius: 999, background: 'var(--miri-hairline-strong)', flex: 'none' }} />
      <span style={{ fontWeight: 600, color: 'var(--miri-ink-soft)' }}>{label}</span>
      <span>{children}</span>
    </span>
  );
}

function Approval({ status = 'pending', assignee }) {
  const map = {
    draft: ['var(--miri-primary-action)', 'var(--miri-primary-strong)', '초안'],
    pending: ['var(--miri-watch)', 'var(--miri-watch-text)', '승인 대기'],
    approved: ['var(--miri-safe)', 'var(--miri-safe-text)', '승인 완료'],
    held: ['var(--miri-hairline-strong)', 'var(--miri-ink-soft)', '보류'],
    sent: ['var(--miri-primary)', 'var(--miri-primary-strong)', '연락 완료'],
  };
  const [line, fg, label] = map[status] || map.pending;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: 'var(--miri-surface)', color: fg,
      padding: '3px 10px 3px 8px', borderRadius: 999, border: `1.5px solid ${line}`, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>
      <span style={{ width: 7, height: 7, borderRadius: 999, background: line }} />{label}
      {assignee && <span style={{ color: 'var(--miri-muted)', fontWeight: 400 }}>· {assignee}</span>}
    </span>
  );
}

function SButton({ children, variant = 'dashboard', onClick, style, disabled }) {
  const v = {
    dashboard: { background: 'var(--miri-primary-strong)', color: '#fff', border: '1px solid transparent' },
    primary: { background: 'var(--miri-primary)', color: '#fff', border: '1px solid transparent' },
    secondary: { background: '#fff', color: 'var(--miri-ink)', border: '1px solid var(--miri-hairline-strong)' },
    ghost: { background: 'transparent', color: 'var(--miri-primary-action)', border: '1px solid transparent' },
  }[variant];
  return (
    <button onClick={disabled ? undefined : onClick} disabled={disabled} style={{ fontFamily: 'var(--font-ui)', height: 40, padding: '0 16px',
      borderRadius: 'var(--radius-md)', fontSize: 14, fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.45 : 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
      transition: 'filter 120ms ease', ...v, ...style }}
      onMouseDown={(e) => !disabled && (e.currentTarget.style.filter = 'brightness(0.94)')}
      onMouseUp={(e) => e.currentTarget.style.filter = 'none'}
      onMouseLeave={(e) => e.currentTarget.style.filter = 'none'}>
      {children}
    </button>
  );
}

function Kpi({ label, value, unit, delta, deltaTone = 'neutral', meta, accent }) {
  const tones = { up: 'var(--miri-safe-text)', down: 'var(--miri-risk-text)', neutral: 'var(--miri-muted)' };
  return (
    <div style={{ background: accent ? 'var(--miri-primary-strong)' : 'var(--miri-surface)',
      border: accent ? '1px solid transparent' : '1px solid var(--miri-hairline)', borderRadius: 'var(--radius-md)',
      boxShadow: 'none', padding: '15px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontFamily: 'var(--font-number)', fontSize: 27, fontWeight: 700, letterSpacing: '-0.02em',
          fontVariantNumeric: 'tabular-nums', color: accent ? '#fff' : 'var(--miri-ink)' }}>{value}</span>
        {unit && <span style={{ fontSize: 14, fontWeight: 600, color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-ink-soft)' }}>{unit}</span>}
        {delta && <span style={{ fontSize: 12.5, fontWeight: 600, marginLeft: 2, color: accent ? '#fff' : tones[deltaTone], fontVariantNumeric: 'tabular-nums' }}>{delta}</span>}
      </div>
      {meta && <div style={{ fontSize: 12, color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)' }}>{meta}</div>}
    </div>
  );
}

Object.assign(window, { SBadge, Approval, SChip, SButton, Kpi });
