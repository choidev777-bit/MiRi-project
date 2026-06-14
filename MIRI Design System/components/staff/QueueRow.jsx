import React from 'react';
import { SignalBadge } from '../core/SignalBadge.jsx';
import { ApprovalStatus } from './ApprovalStatus.jsx';

/**
 * MIRI QueueRow — a row in the 주목 차주 큐. Never just numbers: always a
 * one-line "why look now" reason, plus assignee, approval status, last contact.
 *
 * Accessible & selectable: rendered as role="button" with full keyboard support
 * (Tab to focus, Enter/Space to open), a visible focus ring, aria-pressed for the
 * selected state, and a composed aria-label so screen readers hear name → state →
 * reason → score in one breath. Selection shows a left rail + soft tint (no pill).
 *
 * States: default · hover (tint) · selected (rail+tint) · focus (ring) ·
 * unread (leading marker) · disabled (locked, non-interactive).
 */
export function QueueRow({
  name,
  segment,
  state = 'watch',
  stateLabel,
  reason,
  score,
  scoreDelta,
  assignee,
  approval = 'pending',
  lastContact,
  selected = false,
  unread = false,
  disabled = false,
  onClick,
  style,
}) {
  const deltaColor = scoreDelta == null ? 'var(--miri-muted)'
    : scoreDelta > 0 ? 'var(--miri-risk-text)' : 'var(--miri-safe-text)';

  const interactive = !disabled && !!onClick;
  const activate = () => { if (interactive) onClick(); };
  const onKeyDown = (e) => {
    if (!interactive) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      onClick();
    }
  };

  // Compose a single spoken summary so SR users don't hear a wall of cells.
  const ariaLabel = [
    name,
    segment,
    stateLabel || state,
    typeof reason === 'string' ? reason : null,
    score != null ? `관찰 점수 ${score}` : null,
  ].filter(Boolean).join(', ');

  return (
    <div
      className={'miri-row miri-focusable miri-focusable--inset' + (unread ? ' is-unread' : '')}
      role="button"
      tabIndex={interactive ? 0 : -1}
      aria-pressed={interactive ? selected : undefined}
      aria-disabled={disabled || undefined}
      aria-label={ariaLabel}
      onClick={activate}
      onKeyDown={onKeyDown}
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'grid',
        gridTemplateColumns: '200px 1fr 96px 150px',
        alignItems: 'center',
        gap: '16px',
        minHeight: 'var(--layout-table-row)',
        padding: '12px 18px',
        background: 'var(--miri-surface)',
        borderBottom: '1px solid var(--miri-hairline)',
        borderLeft: selected ? '3px solid var(--miri-primary)' : '3px solid transparent',
        boxShadow: selected ? 'inset 0 0 0 1px var(--miri-primary)' : 'none',
        cursor: interactive ? 'pointer' : 'default',
        opacity: disabled ? 0.55 : 1,
        transition: 'background 120ms ease',
        ...style,
      }}
      onMouseEnter={(e) => { if (interactive && !selected) e.currentTarget.style.background = 'var(--miri-surface-cool)'; }}
      onMouseLeave={(e) => { if (!selected) e.currentTarget.style.background = 'var(--miri-surface)'; }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {unread && (
            <span
              aria-hidden="true"
              title="새 항목"
              style={{ width: '7px', height: '7px', borderRadius: '999px', background: 'var(--miri-primary)', flex: 'none' }}
            />
          )}
          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--miri-ink)' }}>{name}</span>
          <SignalBadge state={state} audience="staff" label={stateLabel} size="sm" />
        </div>
        <div style={{ fontSize: '12px', color: 'var(--miri-muted)', marginTop: '3px' }}>{segment}</div>
      </div>

      <div style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--miri-ink-soft)', textWrap: 'pretty' }}>
        {reason}
      </div>

      <div style={{ textAlign: 'right' }}>
        <div style={{ fontFamily: 'var(--font-number)', fontSize: '20px', fontWeight: 700, color: 'var(--miri-ink)', fontVariantNumeric: 'tabular-nums' }}>{score}</div>
        {scoreDelta != null && (
          <div style={{ fontSize: '12px', fontWeight: 600, color: deltaColor, fontVariantNumeric: 'tabular-nums' }}>
            <span aria-hidden="true">{scoreDelta > 0 ? '▲' : '▼'}</span> {Math.abs(scoreDelta)}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
        <ApprovalStatus status={approval} assignee={assignee} />
        {lastContact && <span style={{ fontSize: '11px', color: 'var(--miri-muted)' }}>최근 접촉 {lastContact}</span>}
      </div>
    </div>
  );
}
