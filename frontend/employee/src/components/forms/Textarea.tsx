import { useState } from 'react'
import type { CSSProperties, TextareaHTMLAttributes } from 'react'

/**
 * MIRI Textarea — 직원 메모·승인 코멘트용 멀티라인 입력(CommentBox 패턴:
 * FormField + 승인/보류 액션과 함께 사용). maxLength나 showCount 지정 시
 * 실시간 글자 수(한도 근접 시 risk 톤). 상태: default · focus · invalid · disabled.
 */
export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean
  /** maxLength 없이도 카운터 강제 표시. */
  showCount?: boolean
  /** flex 부모(높이)를 꽉 채우도록 늘림 — 컬럼 높이 정렬용. */
  fill?: boolean
  style?: CSSProperties
}

export function Textarea({
  value = '',
  onChange,
  placeholder,
  rows = 3,
  maxLength,
  showCount = false,
  disabled = false,
  invalid = false,
  fill = false,
  id,
  style,
  ...rest
}: TextareaProps) {
  const [focus, setFocus] = useState(false)
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)'
  const ring = invalid
    ? 'color-mix(in srgb, var(--miri-risk) 14%, transparent)'
    : 'color-mix(in srgb, var(--miri-primary) 14%, transparent)'
  const count = String(value ?? '').length
  const near = maxLength != null && count >= maxLength * 0.9
  const withCount = showCount || maxLength != null

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        ...(fill ? { display: 'flex', flexDirection: 'column', flex: '1 1 0', minHeight: 0 } : null),
      }}
    >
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
          border: `1px solid ${border}`,
          borderRadius: 'var(--radius-md)',
          outline: 'none',
          boxShadow: focus ? `0 0 0 3px ${ring}` : 'none',
          resize: 'vertical',
          minHeight: '64px',
          transition: 'border-color 120ms ease, box-shadow 120ms ease',
          ...(fill ? { flex: '1 1 0', minHeight: '96px' } : null),
          ...style,
        }}
        {...rest}
      />
      {withCount && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: '10px',
            bottom: '8px',
            fontSize: '11px',
            fontVariantNumeric: 'tabular-nums',
            color: near ? 'var(--miri-risk-text)' : 'var(--miri-muted)',
          }}
        >
          {count}
          {maxLength != null ? ` / ${maxLength}` : ''}
        </span>
      )}
    </div>
  )
}

export default Textarea
