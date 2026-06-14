import React from 'react';
import { SignalBadge } from '../core/SignalBadge.jsx';
import { EvidenceChip } from '../core/EvidenceChip.jsx';
import { Button } from '../core/Button.jsx';

/**
 * MIRI SignalCard — the fixed customer recommendation structure:
 * 1) state badge  2) one-line judgement  3) 2–3 plain reasons
 * 4) source/consent chips  5) next-action CTA.
 * Soft white surface, 12px radius, hairline, no shadow.
 *
 * State matrix:
 *  - variant: "default" | "compact" (tighter padding + smaller title for tiles)
 *  - empty: no signal yet — calm placeholder, no alarm
 *  - stale: data is behind — quiet "업데이트 지연" note, never hidden
 *  - consentMissing: needs consent — replaces evidence with a soft consent ask
 *  - approvalPending: HITL note — "직원 확인 후 안내" so nothing feels auto-decided
 */
export function SignalCard({
  state = 'safe',
  title,
  reasons = [],
  evidence = [],
  ctaLabel,
  onCta,
  secondaryLabel,
  onSecondary,
  variant = 'default',
  empty = false,
  emptyText = '아직 살펴볼 신호가 없어요',
  emptySub = '새로운 변화가 보이면 미리가 먼저 알려드릴게요.',
  stale = false,
  staleNote,
  consentMissing = false,
  consentText = '이 신호를 보려면 매출·정산 분석 동의가 필요해요.',
  approvalPending = false,
  style,
}) {
  const compact = variant === 'compact';
  const pad = compact ? '16px' : '20px';
  const gap = compact ? '10px' : '14px';

  const shell = {
    fontFamily: 'var(--font-ui)',
    background: 'var(--miri-surface)',
    border: '1px solid var(--miri-hairline)',
    borderRadius: 'var(--radius-xl)',
    boxShadow: 'var(--shadow-card)',
    padding: pad,
    display: 'flex',
    flexDirection: 'column',
    gap,
    ...style,
  };

  // ---- Empty state: no judgement to show ----
  if (empty) {
    return (
      <div style={{ ...shell, alignItems: 'flex-start', gap: '6px' }}>
        <SignalBadge state="safe" audience="customer" label="확인 완료" style={{ alignSelf: 'flex-start' }} />
        <div style={{ fontSize: compact ? '15px' : '17px', fontWeight: 700, color: 'var(--miri-ink)', marginTop: '6px', textWrap: 'pretty' }}>{emptyText}</div>
        <div style={{ fontSize: '13px', lineHeight: '20px', color: 'var(--miri-muted)', textWrap: 'pretty' }}>{emptySub}</div>
      </div>
    );
  }

  return (
    <div style={shell}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <SignalBadge state={state} audience="customer" />
        {stale && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--miri-muted)' }}>
            <span aria-hidden="true">↻</span>
            업데이트 지연{staleNote ? ` · ${staleNote} 기준` : ''}
          </span>
        )}
      </div>

      <div style={{
        fontSize: compact ? 'var(--type-h2-size)' : 'var(--type-h2-size)', lineHeight: 'var(--type-h2-line)',
        fontWeight: 700, letterSpacing: 'var(--type-h2-tracking)',
        color: 'var(--miri-ink)', textWrap: 'pretty',
      }}>
        {title}
      </div>

      {/* ---- Consent-missing: replace evidence with a soft consent ask ---- */}
      {consentMissing ? (
        <div style={{
          fontSize: '13px', lineHeight: '20px', color: 'var(--miri-ink-soft)',
          background: 'var(--miri-surface)', border: '1px solid var(--miri-hairline-strong)',
          borderRadius: 'var(--radius-md)', padding: '12px 14px', textWrap: 'pretty',
        }}>
          <span aria-hidden="true" style={{ marginRight: '6px' }}>✓</span>{consentText}
        </div>
      ) : (
        <>
          {reasons.length > 0 && (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {reasons.map((r, i) => (
                <li key={i} style={{ display: 'flex', gap: '8px', fontSize: '14px', lineHeight: '21px', color: 'var(--miri-ink-soft)' }}>
                  <span aria-hidden="true" style={{ color: 'var(--miri-primary-action)', marginTop: '1px' }}>·</span>
                  <span style={{ textWrap: 'pretty' }}>{r}</span>
                </li>
              ))}
            </ul>
          )}

          {evidence.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {evidence.map((e, i) => (
                <EvidenceChip key={i} kind={e.kind}>{e.text}</EvidenceChip>
              ))}
            </div>
          )}
        </>
      )}

      {/* ---- HITL note: nothing happens automatically ---- */}
      {approvalPending && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', color: 'var(--miri-muted)' }}>
          <span aria-hidden="true" style={{ width: '5px', height: '5px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', flex: 'none' }} />
          신청 전 전북은행 직원이 함께 확인해 드려요.
        </div>
      )}

      {(ctaLabel || secondaryLabel || consentMissing) && (
        <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}>
          {consentMissing
            ? <Button variant="primary" fullWidth onClick={onCta}>{ctaLabel || '동의하고 보기'}</Button>
            : (
              <>
                {ctaLabel && <Button variant="primary" fullWidth={!secondaryLabel} onClick={onCta}>{ctaLabel}</Button>}
                {secondaryLabel && <Button variant="secondary" onClick={onSecondary}>{secondaryLabel}</Button>}
              </>
            )}
        </div>
      )}
    </div>
  );
}
