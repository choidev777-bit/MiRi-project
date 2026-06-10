import React from 'react';

/**
 * MIRI Textarea — multi-line input for staff notes & approval comments
 * (the "CommentBox" pattern: pair it with FormField + an approve/hold action).
 * Optional live character count when `maxLength` or `showCount` is set; the
 * count turns to the risk tone as it nears the limit. States: default · focus ·
 * invalid · disabled.
 */
export function Textarea({
  value = '',
  onChange,
  placeholder,
  rows = 3,
  maxLength,
  showCount = false,
  disabled = false,
  invalid = false,
  id,
  style,
  ...rest
}) {
  const [focus, setFocus] = React.useState(false);
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)';
  const ring = invalid ? 'rgba(217,48,37,.14)' : 'rgba(23,105,224,.14)';
  const count = (value || '').length;
  const near = maxLength != null && count >= maxLength * 0.9;
  const withCount = showCount || maxLength != null;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <textarea
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={{
          fontFamily: 'var(--font-ui)',
          width: '100%',
          padding: '10px 12px',
          paddingBottom: withCount ? '24px' : '10px',
          fontSize: '14px',
          lineHeight: '21px',
          color: 'var(--miri-ink)',
          background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
          border: '1px solid ' + border,
          borderRadius: 'var(--radius-md)',
          outline: 'none',
          boxShadow: focus ? '0 0 0 3px ' + ring : 'none',
          resize: 'vertical',
          minHeight: '64px',
          transition: 'border-color 120ms ease, box-shadow 120ms ease',
          ...style,
        }}
        {...rest}
      />
      {withCount && (
        <span aria-hidden="true" style={{ position: 'absolute', right: '10px', bottom: '8px', fontSize: '11px', fontVariantNumeric: 'tabular-nums', color: near ? 'var(--miri-risk-text)' : 'var(--miri-muted)' }}>
          {count}{maxLength != null ? ' / ' + maxLength : ''}
        </span>
      )}
    </div>
  );
}
