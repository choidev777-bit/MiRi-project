import React from 'react';

/**
 * MIRI Select — a styled NATIVE <select> (full keyboard + screen-reader
 * support for free). White surface, hairline, low radius, a quiet chevron.
 * States: default · focus · invalid · disabled. Options: [{value,label}] or
 * plain strings. `placeholder` renders a disabled first option.
 */
export function Select({
  value,
  onChange,
  options = [],
  placeholder,
  disabled = false,
  invalid = false,
  size = 'md',
  id,
  style,
  ...rest
}) {
  const [focus, setFocus] = React.useState(false);
  const h = size === 'sm' ? 34 : 40;
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)';
  const ring = invalid ? 'rgba(217,48,37,.14)' : 'rgba(23,105,224,.14)';
  const norm = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const empty = value == null || value === '';

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
      <select
        id={id}
        value={value ?? ''}
        onChange={onChange}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={{
          fontFamily: 'var(--font-ui)',
          appearance: 'none',
          WebkitAppearance: 'none',
          width: '100%',
          height: h + 'px',
          padding: '0 34px 0 12px',
          fontSize: '14px',
          color: empty ? 'var(--miri-muted)' : 'var(--miri-ink)',
          background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
          border: '1px solid ' + border,
          borderRadius: 'var(--radius-md)',
          outline: 'none',
          boxShadow: focus ? '0 0 0 3px ' + ring : 'none',
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'border-color 120ms ease, box-shadow 120ms ease',
          ...style,
        }}
        {...rest}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {norm.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span aria-hidden="true" style={{ position: 'absolute', right: '12px', display: 'inline-flex', color: 'var(--miri-muted)', pointerEvents: 'none' }}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </span>
    </div>
  );
}
