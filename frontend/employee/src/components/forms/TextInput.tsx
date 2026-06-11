import { useState } from 'react'
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react'

/**
 * MIRI TextInput — 직원 콘솔 기본 텍스트 필드. 흰 면, 1px 헤어라인, 낮은 radius,
 * 차분한 포커스 링(invalid 시 risk 톤). FormField로 감싸면 라벨/에러/aria 배선.
 * 상태: default · focus · invalid · disabled.
 */
export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  invalid?: boolean
  /** 선행 글리프 (인라인 SVG 등). */
  iconLeft?: ReactNode
  /** 후행 슬롯 (단위 라벨·버튼 등). */
  rightSlot?: ReactNode
  /** @default "md" (40px); "sm" = 34px */
  size?: 'sm' | 'md'
  style?: CSSProperties
}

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
}: TextInputProps) {
  const [focus, setFocus] = useState(false)
  const h = size === 'sm' ? 34 : 40
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)'
  const ring = invalid
    ? 'color-mix(in srgb, var(--miri-risk) 14%, transparent)'
    : 'color-mix(in srgb, var(--miri-primary) 14%, transparent)'

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
      {iconLeft && (
        <span
          aria-hidden="true"
          style={{ position: 'absolute', left: '11px', display: 'inline-flex', color: 'var(--miri-muted)', pointerEvents: 'none' }}
        >
          {iconLeft}
        </span>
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
          height: `${h}px`,
          padding: `0 ${rightSlot ? '36px' : '12px'} 0 ${iconLeft ? '34px' : '12px'}`,
          fontSize: '14px',
          color: 'var(--miri-ink)',
          background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
          border: `1px solid ${border}`,
          borderRadius: 'var(--radius-md)',
          outline: 'none',
          boxShadow: focus ? `0 0 0 3px ${ring}` : 'none',
          cursor: disabled ? 'not-allowed' : 'text',
          transition: 'border-color 120ms ease, box-shadow 120ms ease',
          ...style,
        }}
        {...rest}
      />
      {rightSlot && <span style={{ position: 'absolute', right: '8px', display: 'inline-flex', alignItems: 'center' }}>{rightSlot}</span>}
    </div>
  )
}

export default TextInput
