import React from 'react';

/**
 * MIRI BottomSheet — the customer-app counterpart to the staff Modal. Mobile
 * surfaces that keep context (신호 자세히 · 동의 범위 · 상담 신청 확인) slide up
 * from the bottom instead of pushing a new page. Bank-calm: white surface, soft
 * top radius, a drag handle, a quiet scrim — no glass, no heavy shadow.
 *
 * Drag the handle down to dismiss; scrim-tap and Esc also close; focus moves in
 * and body scroll locks on open. role="dialog" + aria-modal + aria-labelledby.
 * Put the primary action in `footer` (one primary per sheet).
 */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  closeOnScrim = true,
  style,
}) {
  const sheetRef = React.useRef(null);
  const startY = React.useRef(null);
  const [drag, setDrag] = React.useState(0);
  const labelId = React.useId();

  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => { if (sheetRef.current) sheetRef.current.focus(); }, 0);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; clearTimeout(t); };
  }, [open, onClose]);

  if (!open) return null;

  const onDown = (e) => { startY.current = e.clientY; if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e) => { if (startY.current == null) return; setDrag(Math.max(0, e.clientY - startY.current)); };
  const onUp = () => { if (startY.current == null) return; if (drag > 90 && onClose) onClose(); setDrag(0); startY.current = null; };

  return (
    <div
      onMouseDown={(e) => { if (closeOnScrim && e.target === e.currentTarget && onClose) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', background: 'rgba(17,24,39,0.34)' }}
    >
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? labelId : undefined}
        tabIndex={-1}
        style={{
          fontFamily: 'var(--font-ui)',
          width: '100%',
          maxWidth: '480px',
          maxHeight: '88vh',
          background: 'var(--miri-surface)',
          borderRadius: '18px 18px 0 0',
          boxShadow: '0 -6px 24px rgba(17,24,39,0.14)',
          outline: 'none',
          display: 'flex',
          flexDirection: 'column',
          transform: `translateY(${drag}px)`,
          transition: drag ? 'none' : 'transform .2s ease',
          ...style,
        }}
      >
        <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
          style={{ flex: 'none', padding: '10px 0 4px', cursor: 'grab', touchAction: 'none' }}>
          <div aria-hidden="true" style={{ width: '38px', height: '4px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', margin: '0 auto' }} />
        </div>

        {(title || onClose) && (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '4px 18px 12px', borderBottom: '1px solid var(--miri-hairline)' }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              {title && <div id={labelId} style={{ fontSize: '16px', fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--miri-ink)' }}>{title}</div>}
              {description && <div style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--miri-muted)', marginTop: '3px', textWrap: 'pretty' }}>{description}</div>}
            </div>
            {onClose && (
              <button type="button" className="miri-focusable" aria-label="닫기" onClick={onClose}
                style={{ flex: 'none', width: '30px', height: '30px', display: 'grid', placeItems: 'center', borderRadius: '999px', border: 0, background: 'transparent', color: 'var(--miri-muted)', cursor: 'pointer' }}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            )}
          </div>
        )}

        <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '14px 18px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>{children}</div>

        {footer && (
          <div style={{ flex: 'none', padding: '12px 18px', borderTop: '1px solid var(--miri-hairline)', background: 'var(--miri-surface)' }}>{footer}</div>
        )}
      </div>
    </div>
  );
}
