import React from 'react';

/**
 * MIRI Modal — the staff-console dialog (approval / review / edit). Bank-flat:
 * white card, low radius, a single soft float shadow — no glass, no blur. The
 * scrim dims context without hiding it. Esc closes, scrim-click closes
 * (optional), focus moves into the dialog on open and the body scroll locks.
 * role="dialog" + aria-modal + aria-labelledby for screen readers.
 *
 * Approval pattern: render the EVIDENCE and a comment field together in the
 * body, and the approve/hold actions in `footer` — never an action without its
 * reason on screen.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnScrim = true,
  style,
}) {
  const ref = React.useRef(null);
  const labelId = React.useId();

  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow; };
  }, [open, onClose]);

  // Move focus into the dialog ONLY when it opens — not on every re-render.
  // (Depending on onClose here would re-steal focus on each keystroke when the
  // parent passes a fresh onClose, breaking typing in fields inside the modal.)
  React.useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => { if (ref.current) ref.current.focus(); }, 0);
    return () => clearTimeout(t);
  }, [open]);

  if (!open) return null;
  const maxW = size === 'sm' ? 380 : size === 'lg' ? 720 : 520;

  return (
    <div
      onMouseDown={(e) => { if (closeOnScrim && e.target === e.currentTarget && onClose) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'rgba(17,24,39,0.42)' }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? labelId : undefined}
        tabIndex={-1}
        style={{
          fontFamily: 'var(--font-ui)',
          width: '100%',
          maxWidth: maxW + 'px',
          maxHeight: 'calc(100vh - 48px)',
          background: 'var(--miri-surface)',
          border: '1px solid var(--miri-hairline)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-float)',
          outline: 'none',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          ...style,
        }}
      >
        {(title || onClose) && (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '18px 20px', borderBottom: '1px solid var(--miri-hairline)' }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              {title && <div id={labelId} style={{ fontSize: '16px', fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--miri-ink)' }}>{title}</div>}
              {description && <div style={{ fontSize: '13px', color: 'var(--miri-muted)', marginTop: '4px', textWrap: 'pretty' }}>{description}</div>}
            </div>
            {onClose && (
              <button type="button" className="miri-focusable" aria-label="닫기" onClick={onClose}
                style={{ flex: 'none', width: '30px', height: '30px', display: 'grid', placeItems: 'center', borderRadius: 'var(--radius-sm)', border: 0, background: 'transparent', color: 'var(--miri-muted)', cursor: 'pointer' }}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            )}
          </div>
        )}
        <div style={{ flex: '1 1 auto', minHeight: 0, padding: '18px 20px', overflowY: 'auto' }}>{children}</div>
        {footer && (
          <div style={{ flex: 'none', display: 'flex', justifyContent: 'flex-end', gap: '8px', padding: '14px 20px', borderTop: '1px solid var(--miri-hairline)', background: 'var(--miri-surface)' }}>{footer}</div>
        )}
      </div>
    </div>
  );
}
