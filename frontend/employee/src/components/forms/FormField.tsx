import { cloneElement, isValidElement, useId } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'

/**
 * MIRI FormField — 직원 콘솔의 모든 입력이 들어가는 라벨 래퍼.
 * 라벨(+필수 표시), 우측 힌트, helper/error 줄을 소유하고 단일 자식 입력에
 * id / aria-required / aria-invalid / aria-describedby / disabled 를 자동 배선.
 * 에러는 점+텍스트 — 색 단독 전달 금지(관제실 규칙).
 */
export interface FormFieldProps {
  label?: ReactNode
  /** 자식 입력 + label htmlFor에 부여할 id. 생략 시 자동 생성. */
  htmlFor?: string
  required?: boolean
  /** 라벨 우측 정렬 힌트 (예: "선택"). */
  hint?: ReactNode
  /** 에러가 없을 때 보여줄 도움말. */
  helper?: ReactNode
  /** 에러 메시지 — 필드를 invalid 톤(점+텍스트)으로 전환. */
  error?: ReactNode
  disabled?: boolean
  children: ReactNode
  style?: CSSProperties
}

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
}: FormFieldProps) {
  const autoId = useId()
  const id = htmlFor || autoId
  const msgId = id + '-msg'
  const hasMsg = !!(error || helper)

  const child = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id: (children.props as Record<string, unknown>).id ?? id,
        disabled: (children.props as Record<string, unknown>).disabled ?? disabled,
        invalid: (children.props as Record<string, unknown>).invalid ?? !!error,
        'aria-required': required || undefined,
        'aria-describedby': hasMsg ? msgId : (children.props as Record<string, unknown>)['aria-describedby'],
      })
    : children

  return (
    <div style={{ fontFamily: 'var(--font-ui)', display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, ...style }}>
      {label && (
        <label
          htmlFor={id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '13px',
            fontWeight: 600,
            color: disabled ? 'var(--miri-muted)' : 'var(--miri-ink)',
          }}
        >
          <span>{label}</span>
          {required && (
            <span aria-hidden="true" style={{ color: 'var(--miri-risk-text)', fontWeight: 700 }}>
              *
            </span>
          )}
          {hint && <span style={{ marginLeft: 'auto', fontSize: '12px', fontWeight: 400, color: 'var(--miri-muted)' }}>{hint}</span>}
        </label>
      )}
      {child}
      {error ? (
        <span
          id={msgId}
          role="alert"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', lineHeight: 1.5, color: 'var(--miri-risk-text)' }}
        >
          <span aria-hidden="true" style={{ width: '5px', height: '5px', borderRadius: '999px', background: 'var(--miri-risk)', flex: 'none' }} />
          {error}
        </span>
      ) : helper ? (
        <span id={msgId} style={{ fontSize: '12px', lineHeight: 1.5, color: 'var(--miri-muted)' }}>
          {helper}
        </span>
      ) : null}
    </div>
  )
}

export default FormField
