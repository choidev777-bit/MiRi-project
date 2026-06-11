import { useState } from 'react'
import type { CSSProperties, InputHTMLAttributes, KeyboardEvent } from 'react'

/**
 * MIRI SearchInput — 직원 목록·테이블용 필터/검색 필드. 선행 검색 글리프,
 * 값 있을 때 지우기(✕) 버튼, Enter 제출, Esc 지우기. 키보드 완전 지원.
 */
export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'onSubmit'> {
  value?: string
  /** Enter 시 현재 값으로 호출. */
  onSubmit?: (value?: string) => void
  /** 지우기 버튼·Esc 시 호출. */
  onClear?: () => void
  /** @default "md" (40px); "sm" = 34px */
  size?: 'sm' | 'md'
  style?: CSSProperties
}

export function SearchInput({
  value,
  onChange,
  onSubmit,
  onClear,
  placeholder = '검색',
  disabled = false,
  size = 'md',
  id,
  style,
  ...rest
}: SearchInputProps) {
  const [focus, setFocus] = useState(false)
  const h = size === 'sm' ? 34 : 40
  const border = focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)'
  const hasText = value != null && value !== ''

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && onSubmit) onSubmit(value)
    else if (e.key === 'Escape' && hasText) {
      e.preventDefault()
      if (onClear) onClear()
    }
  }

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
      <span
        aria-hidden="true"
        style={{ position: 'absolute', left: '11px', display: 'inline-flex', color: 'var(--miri-muted)', pointerEvents: 'none' }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>
      </span>
      <input
        id={id}
        type="search"
        role="searchbox"
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={{
          fontFamily: 'var(--font-ui)',
          width: '100%',
          height: `${h}px`,
          padding: `0 ${hasText ? '34px' : '12px'} 0 34px`,
          fontSize: '14px',
          color: 'var(--miri-ink)',
          background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
          border: `1px solid ${border}`,
          borderRadius: 'var(--radius-md)',
          outline: 'none',
          boxShadow: focus ? '0 0 0 3px color-mix(in srgb, var(--miri-primary) 14%, transparent)' : 'none',
          transition: 'border-color 120ms ease, box-shadow 120ms ease',
          ...style,
        }}
        {...rest}
      />
      {hasText && (
        <button
          type="button"
          className="miri-focusable"
          aria-label="검색어 지우기"
          onClick={() => {
            if (onClear) onClear()
          }}
          style={{
            position: 'absolute',
            right: '8px',
            width: '22px',
            height: '22px',
            display: 'grid',
            placeItems: 'center',
            borderRadius: '999px',
            border: 0,
            background: 'transparent',
            color: 'var(--miri-muted)',
            cursor: 'pointer',
          }}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      )}
    </div>
  )
}

export default SearchInput
