import { useState } from 'react'
import type { CSSProperties, SelectHTMLAttributes } from 'react'

/** Select 옵션 — 또는 평문 문자열. */
export interface SelectOption {
  value: string
  label: string
}

/**
 * MIRI Select — 스타일된 네이티브 <select> (키보드·스크린리더 완전 지원).
 * 흰 면, 헤어라인, 낮은 radius, 조용한 셰브론.
 * 상태: default · focus · invalid · disabled. placeholder는 비활성 첫 옵션.
 */
export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  options?: Array<SelectOption | string>
  /** 값이 없을 때 보여줄 비활성 첫 옵션. */
  placeholder?: string
  invalid?: boolean
  /** @default "md" (40px); "sm" = 34px */
  size?: 'sm' | 'md'
  style?: CSSProperties
}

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
}: SelectProps) {
  const [focus, setFocus] = useState(false)
  const h = size === 'sm' ? 34 : 40
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)'
  const ring = invalid
    ? 'color-mix(in srgb, var(--miri-risk) 14%, transparent)'
    : 'color-mix(in srgb, var(--miri-primary) 14%, transparent)'
  const norm = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  const empty = value == null || value === ''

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
          height: `${h}px`,
          padding: '0 34px 0 12px',
          fontSize: '14px',
          color: empty ? 'var(--miri-muted)' : 'var(--miri-ink)',
          background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
          border: `1px solid ${border}`,
          borderRadius: 'var(--radius-md)',
          outline: 'none',
          boxShadow: focus ? `0 0 0 3px ${ring}` : 'none',
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'border-color 120ms ease, box-shadow 120ms ease',
          ...style,
        }}
        {...rest}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {norm.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        style={{ position: 'absolute', right: '12px', display: 'inline-flex', color: 'var(--miri-muted)', pointerEvents: 'none' }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </span>
    </div>
  )
}

export default Select
