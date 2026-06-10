import React from 'react';

/**
 * MIRI FormField — the labelled wrapper every staff-console input sits in.
 * Owns the label (+ required mark), optional hint (right-aligned), and the
 * helper/error line. Auto-wires accessibility onto its single child input:
 * id (from htmlFor or a generated one), aria-invalid, aria-describedby, and
 * disabled — so the input + its message are correctly associated for SR users.
 * Error uses a dot + text (never color alone), per the control-room rule.
 */
export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  helper,
  error,
  disabled = false,
  children,
  style,
}) {
  const autoId = React.useId();
  const id = htmlFor || autoId;
  const msgId = id + '-msg';
  const hasMsg = !!(error || helper);

  const child = React.isValidElement(children)
    ? React.cloneElement(children, {
        id: children.props.id || id,
        disabled: children.props.disabled ?? disabled,
        invalid: children.props.invalid ?? !!error,
        'aria-describedby': hasMsg ? msgId : children.props['aria-describedby'],
      })
    : children;

  return (
    <div style={{ fontFamily: 'var(--font-ui)', display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, ...style }}>
      {label && (
        <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', fontWeight: 600, color: disabled ? 'var(--miri-muted)' : 'var(--miri-ink)' }}>
          <span>{label}</span>
          {required && <span aria-hidden="true" style={{ color: 'var(--miri-risk-text)', fontWeight: 700 }}>*</span>}
          {hint && <span style={{ marginLeft: 'auto', fontSize: '12px', fontWeight: 400, color: 'var(--miri-muted)' }}>{hint}</span>}
        </label>
      )}
      {child}
      {error ? (
        <span id={msgId} role="alert" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', lineHeight: 1.5, color: 'var(--miri-risk-text)' }}>
          <span aria-hidden="true" style={{ width: '5px', height: '5px', borderRadius: '999px', background: 'var(--miri-risk)', flex: 'none' }} />
          {error}
        </span>
      ) : helper ? (
        <span id={msgId} style={{ fontSize: '12px', lineHeight: 1.5, color: 'var(--miri-muted)' }}>{helper}</span>
      ) : null}
    </div>
  );
}
