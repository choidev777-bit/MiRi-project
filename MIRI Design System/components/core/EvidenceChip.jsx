import React from 'react';

/**
 * MIRI EvidenceChip — attaches to every judgement card as quiet trust metadata.
 * Surfaces source / consent scope / evidence / last-update / staff-approval —
 * NOT an AI showcase. Label-led, no bright glyph, no sparkle: it reads like a
 * calm footnote inside a bank service, not a tech badge.
 */
export function EvidenceChip({ kind = 'source', children, style, ...rest }) {
  const labels = {
    source: '출처',
    consent: '동의 범위',
    evidence: '근거',
    updated: '최근 업데이트',
    approval: '직원 승인',
    review: '직원 검토',
    ai: '직원 검토', // back-compat: de-emphasised, no longer an "AI 설명" badge
  };
  const label = labels[kind] || labels.source;

  return (
    <span
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        background: 'transparent',
        color: 'var(--miri-muted)',
        padding: '5px 11px',
        borderRadius: 'var(--radius-pill)',
        border: '1px solid var(--miri-hairline-strong)',
        fontSize: '12px',
        lineHeight: 1.5,
        fontWeight: 400,
        whiteSpace: 'nowrap',
        ...style,
      }}
      {...rest}
    >
      <span aria-hidden="true" style={{ width: '4px', height: '4px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', flex: 'none' }} />
      <span style={{ fontWeight: 600, color: 'var(--miri-ink-soft)' }}>{label}</span>
      <span>{children}</span>
    </span>
  );
}
