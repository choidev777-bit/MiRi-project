/* MIRI customer-app — shared presentational primitives.
   Mirror the canonical components/ definitions, styled via styles.css tokens,
   kept inline so this click-through runs standalone anywhere. */

function CBadge({ state = 'safe', children }) {
  const tones = {
    safe: ['var(--miri-safe)', 'var(--miri-safe-text)'],
    watch: ['var(--miri-watch)', 'var(--miri-watch-text)'],
    caution: ['var(--miri-caution)', 'var(--miri-caution-text)'],
    risk: ['var(--miri-consult)', 'var(--miri-consult-text)'], // calm bank blue, never red
  };
  const copy = { safe: '좋아요', watch: '살펴볼 점', caution: '이번 주 확인', risk: '도움 필요 신호' };
  const [line, fg] = tones[state] || tones.safe;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--miri-surface)', color: fg,
      padding: '4px 11px', borderRadius: 999, border: `1.5px solid ${line}`, fontSize: 12, fontWeight: 600, letterSpacing: '0.01em' }}>
      <span style={{ width: 6, height: 6, borderRadius: 999, background: line }} />
      {children || copy[state]}
    </span>
  );
}

function CChip({ kind = 'source', children }) {
  const labels = { source: '출처', consent: '동의 범위', evidence: '근거', updated: '최근 업데이트', approval: '직원 승인', review: '직원 검토', ai: '직원 검토' };
  const label = labels[kind] || labels.source;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: 'transparent',
      border: '1px solid var(--miri-hairline-strong)', color: 'var(--miri-muted)', padding: '5px 11px',
      borderRadius: 999, fontSize: 12, lineHeight: 1.5 }}>
      <span style={{ width: 4, height: 4, borderRadius: 999, background: 'var(--miri-hairline-strong)', flex: 'none' }} />
      <span style={{ fontWeight: 600, color: 'var(--miri-ink-soft)' }}>{label}</span>
      <span>{children}</span>
    </span>
  );
}

function CButton({ children, variant = 'primary', full = false, onClick, style }) {
  const v = {
    primary: { background: 'var(--miri-primary)', color: '#fff', border: '1px solid transparent', boxShadow: 'var(--shadow-action)' },
    secondary: { background: '#fff', color: 'var(--miri-ink)', border: '1px solid var(--miri-hairline-strong)' },
    ghost: { background: 'transparent', color: 'var(--miri-primary-action)', border: '1px solid transparent' },
  }[variant];
  return (
    <button onClick={onClick} style={{ fontFamily: 'var(--font-ui)', height: 52, padding: '0 20px',
      width: full ? '100%' : 'auto', borderRadius: 'var(--radius-lg)', fontSize: 16, fontWeight: 600,
      letterSpacing: '-0.01em', cursor: 'pointer', display: 'inline-flex', alignItems: 'center',
      justifyContent: 'center', gap: 8, transition: 'filter 120ms ease', ...v, ...style }}
      onMouseDown={(e) => e.currentTarget.style.filter = 'brightness(0.96)'}
      onMouseUp={(e) => e.currentTarget.style.filter = 'none'}
      onMouseLeave={(e) => e.currentTarget.style.filter = 'none'}>
      {children}
    </button>
  );
}

function CCard({ children, style, onClick }) {
  return (
    <div onClick={onClick} style={{ background: 'var(--miri-surface)', border: '1px solid var(--miri-hairline)',
      borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-card)', padding: 20, ...style }}>
      {children}
    </div>
  );
}

/* Full customer signal card with the fixed MIRI structure. */
function CSignalCard({ state, title, reasons = [], evidence = [], ctaLabel, onCta, secondaryLabel, onSecondary }) {
  return (
    <CCard style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div><CBadge state={state} /></div>
      <div style={{ fontSize: 20, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.01em',
        color: 'var(--miri-ink)', textWrap: 'pretty' }}>{title}</div>
      {reasons.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {reasons.map((r, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, fontSize: 14, lineHeight: '21px', color: 'var(--miri-ink-soft)' }}>
              <span style={{ color: 'var(--miri-primary-action)' }}>·</span>
              <span style={{ textWrap: 'pretty' }}>{r}</span>
            </div>
          ))}
        </div>
      )}
      {evidence.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {evidence.map((e, i) => <CChip key={i} kind={e.kind}>{e.text}</CChip>)}
        </div>
      )}
      {(ctaLabel || secondaryLabel) && (
        <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
          {ctaLabel && <CButton variant="primary" full={!secondaryLabel} onClick={onCta}>{ctaLabel}</CButton>}
          {secondaryLabel && <CButton variant="secondary" onClick={onSecondary}>{secondaryLabel}</CButton>}
        </div>
      )}
    </CCard>
  );
}

Object.assign(window, { CBadge, CChip, CButton, CCard, CSignalCard });
