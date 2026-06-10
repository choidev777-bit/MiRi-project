import React from 'react';

/**
 * MIRI TextInput — the base staff-console text field. White surface, 1px
 * hairline, low radius; a calm 2px focus ring (primary blue, or risk on
 * invalid). States: default · focus · invalid · disabled. Pass `iconLeft` for
 * a leading glyph. Wrap in <FormField> for label/helper/error + aria wiring.
 */
export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  disabled = false,
  invalid = false,
  iconLeft = null,
  rightSlot = null,
  size = 'md',
  id,
  style,
  ...rest
}) {
  const [focus, setFocus] = React.useState(false);
  const h = size === 'sm' ? 34 : 40;
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)';
  const ring = invalid ? 'rgba(217,48,37,.14)' : 'rgba(23,105,224,.14)';

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
      {iconLeft && (
        <span aria-hidden="true" style={{ position: 'absolute', left: '11px', display: 'inline-flex', color: 'var(--miri-muted)', pointerEvents: 'none' }}>{iconLeft}</span>
      )}
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={{
          fontFamily: 'var(--font-ui)',
          width: '100%',
          height: h + 'px',
          padding: '0 ' + (rightSlot ? '36px' : '12px') + ' 0 ' + (iconLeft ? '34px' : '12px'),
          fontSize: '14px',
          color: 'var(--miri-ink)',
          background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
          border: '1px solid ' + border,
          borderRadius: 'var(--radius-md)',
          outline: 'none',
          boxShadow: focus ? '0 0 0 3px ' + ring : 'none',
          cursor: disabled ? 'not-allowed' : 'text',
          transition: 'border-color 120ms ease, box-shadow 120ms ease',
          ...style,
        }}
        {...rest}
      />
      {rightSlot && (
        <span style={{ position: 'absolute', right: '8px', display: 'inline-flex', alignItems: 'center' }}>{rightSlot}</span>
      )}
    </div>
  );
}
