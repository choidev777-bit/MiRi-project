import React from 'react';

/**
 * MIRI ApprovalStatus — the human-in-the-loop (HITL) gate indicator. Makes the
 * boundary between an AI-drafted intervention and a real customer contact
 * explicit; customer contact never auto-executes before staff approval.
 *
 * Control-room rule (5b): the DEFAULT is a quiet `dot + label` — no pill, no
 * color-filled chip — so it reads tidy in dense queues. `variant="outline"`
 * adds a thin 1px SQUARED outline (radius-sm, not a pill) for the one place it
 * needs emphasis: the detail/approval panel.
 */
export function ApprovalStatus({
  status = 'pending',
  variant = 'plain',
  assignee,
  style,
  ...rest
}) {
  const map = {
    draft:        { label: '초안',      dot: 'var(--miri-primary-action)', fg: 'var(--miri-ink)' },
    pending:      { label: '승인 대기',  dot: 'var(--miri-watch)',          fg: 'var(--miri-ink)' },
    'needs-review': { label: '검토 필요', dot: 'var(--miri-caution)',        fg: 'var(--miri-ink)' },
    approved:     { label: '승인 완료',  dot: 'var(--miri-safe)',           fg: 'var(--miri-ink)' },
    rejected:     { label: '반려',      dot: 'var(--miri-risk)',           fg: 'var(--miri-ink)' },
    'auto-blocked': { label: '자동 차단', dot: 'var(--miri-risk)',          fg: 'var(--miri-ink)' },
    held:         { label: '보류',      dot: 'var(--miri-hairline-strong)', fg: 'var(--miri-ink-soft)' },
    sent:         { label: '연락 완료',  dot: 'var(--miri-primary)',        fg: 'var(--miri-ink)' },
  };
  const s = map[status] || map.pending;
  const outlined = variant === 'outline'; // plain = bare dot+label (control-room default)

  return (
    <span
      role="status"
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        color: s.fg,
        fontSize: '12px',
        fontWeight: 600,
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
        // outline variant: thin squared tag for the approval panel; plain: bare dot+label
        ...(outlined ? {
          background: 'var(--miri-surface)',
          padding: '4px 10px',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--miri-hairline-strong)',
        } : null),
        ...style,
      }}
      {...rest}
    >
      <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '999px', background: s.dot, flex: 'none' }} />
      {s.label}
      {assignee && <span style={{ color: 'var(--miri-muted)', fontWeight: 400 }}>· {assignee}</span>}
    </span>
  );
}
