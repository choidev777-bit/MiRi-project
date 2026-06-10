import React from 'react';

/**
 * MIRI Button — the single most important action on a screen.
 * One primary per screen. Customer flows never use a "danger" button;
 * risk paths route to "상담으로 확인" via primary/secondary instead.
 *
 * State matrix: default · hover (filter brightness) · pressed (scale 0.985) ·
 * focus-visible (2px ring via .miri-focusable) · disabled · loading (spinner +
 * aria-busy, non-interactive). Icon-only is discouraged — pass an `aria-label`
 * via ...rest if you must, but prefer a visible text label.
 */
export function Button({
  children,
  variant = 'primary',
  size = 'lg',
  fullWidth = false,
  disabled = false,
  loading = false,
  iconLeft = null,
  iconRight = null,
  onClick,
  style,
  ...rest
}) {
  const inactive = disabled || loading;
  const sizes = {
    lg: { height: 'var(--layout-cta-height)', padding: '0 20px', radius: 'var(--radius-lg)', font: '16px', weight: 600 },
    md: { height: 'var(--layout-btn-desktop)', padding: '0 16px', radius: 'var(--radius-md)', font: '14px', weight: 600 },
    sm: { height: '32px', padding: '0 12px', radius: 'var(--radius-sm)', font: '13px', weight: 600 },
  };
  const s = sizes[size] || sizes.lg;

  const variants = {
    primary: { background: 'var(--miri-primary)', color: '#fff', border: '1px solid transparent', boxShadow: 'var(--shadow-action)' },
    strong: { background: 'var(--miri-primary-strong)', color: '#fff', border: '1px solid transparent', boxShadow: 'none' },
    secondary: { background: 'var(--miri-surface)', color: 'var(--miri-ink)', border: '1px solid var(--miri-hairline-strong)', boxShadow: 'none' },
    ghost: { background: 'transparent', color: 'var(--miri-primary-action)', border: '1px solid transparent', boxShadow: 'none' },
    dashboard: { background: 'var(--miri-primary-strong)', color: '#fff', border: '1px solid transparent', boxShadow: 'none' },
  };
  const v = variants[variant] || variants.primary;

  return (
    <button
      type="button"
      className="miri-focusable"
      onClick={inactive ? undefined : onClick}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={inactive || undefined}
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        width: fullWidth ? '100%' : 'auto',
        height: s.height,
        padding: s.padding,
        borderRadius: s.radius,
        fontSize: s.font,
        fontWeight: s.weight,
        letterSpacing: '-0.01em',
        cursor: inactive ? (loading ? 'progress' : 'not-allowed') : 'pointer',
        opacity: disabled ? 0.45 : 1,
        transition: 'background 140ms ease, filter 140ms ease, transform 80ms ease',
        whiteSpace: 'nowrap',
        ...v,
        ...style,
      }}
      onMouseDown={(e) => { if (!inactive) e.currentTarget.style.transform = 'scale(0.985)'; }}
      onMouseUp={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
      onMouseEnter={(e) => { if (!inactive) e.currentTarget.style.filter = 'brightness(0.95)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.filter = 'none'; }}
      {...rest}
    >
      {loading && <span className="miri-spin" aria-hidden="true" />}
      {!loading && iconLeft}
      {children}
      {!loading && iconRight}
    </button>
  );
}
