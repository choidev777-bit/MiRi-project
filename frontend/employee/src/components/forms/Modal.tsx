import { useEffect, useId, useRef } from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode } from 'react'

/**
 * MIRI Modal — 직원 콘솔 다이얼로그(승인/검토/편집). 은행-플랫: 흰 카드,
 * 낮은 radius, 단일 float 그림자(var(--shadow-float)) — 글래스·블러 없음.
 * Esc 닫기, 스크림 클릭 닫기(옵션), 열릴 때 포커스 진입 + 포커스 트랩,
 * body 스크롤 락. role="dialog" + aria-modal + aria-labelledby.
 *
 * 승인 패턴: 본문에 근거(EvidenceChip)와 코멘트를 함께, 액션은 footer에 —
 * 이유 없는 액션을 화면에 두지 않는다.
 */
export interface ModalProps {
  open: boolean
  onClose?: () => void
  title?: ReactNode
  description?: ReactNode
  children?: ReactNode
  /** 우측 정렬 푸터 액션 (보류/승인 버튼 등). */
  footer?: ReactNode
  /** @default "md" (520px); sm=380, lg=720 */
  size?: 'sm' | 'md' | 'lg'
  /** 스크림 클릭 시 닫기. @default true */
  closeOnScrim?: boolean
  style?: CSSProperties
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({ open, onClose, title, description, children, footer, size = 'md', closeOnScrim = true, style }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null)
  const labelId = useId()

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [open, onClose])

  // 열릴 때만 포커스 진입 — 매 렌더마다 훔치지 않는다.
  useEffect(() => {
    if (!open) return undefined
    const t = setTimeout(() => {
      if (ref.current) ref.current.focus()
    }, 0)
    return () => clearTimeout(t)
  }, [open])

  if (!open) return null
  const maxW = size === 'sm' ? 380 : size === 'lg' ? 720 : 520

  // 단순 포커스 트랩: Tab/Shift+Tab이 다이얼로그 안에서 순환.
  const trapFocus = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return
    const root = ref.current
    if (!root) return
    const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
    if (nodes.length === 0) {
      e.preventDefault()
      return
    }
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === root)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const onScrimMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (closeOnScrim && e.target === e.currentTarget && onClose) onClose()
  }

  return (
    <div
      onMouseDown={onScrimMouseDown}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: 'color-mix(in srgb, var(--miri-ink) 42%, transparent)',
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? labelId : undefined}
        tabIndex={-1}
        onKeyDown={trapFocus}
        style={{
          fontFamily: 'var(--font-ui)',
          width: '100%',
          maxWidth: `${maxW}px`,
          maxHeight: 'calc(100vh - 48px)',
          background: 'var(--miri-surface)',
          border: '1px solid var(--miri-hairline)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-float)',
          outline: 'none',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          ...style,
        }}
      >
        {(title || onClose) && (
          <div
            style={{
              flex: 'none',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              padding: '18px 20px',
              borderBottom: '1px solid var(--miri-hairline)',
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              {title && (
                <div id={labelId} style={{ fontSize: '16px', fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--miri-ink)' }}>
                  {title}
                </div>
              )}
              {description && (
                <div style={{ fontSize: '13px', color: 'var(--miri-muted)', marginTop: '4px', textWrap: 'pretty' }}>{description}</div>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                className="miri-focusable"
                aria-label="닫기"
                onClick={onClose}
                style={{
                  flex: 'none',
                  width: '30px',
                  height: '30px',
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: 'var(--radius-sm)',
                  border: 0,
                  background: 'transparent',
                  color: 'var(--miri-muted)',
                  cursor: 'pointer',
                }}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            )}
          </div>
        )}
        <div style={{ flex: '1 1 auto', minHeight: 0, padding: '18px 20px', overflowY: 'auto' }}>{children}</div>
        {footer && (
          <div
            style={{
              flex: 'none',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '8px',
              padding: '14px 20px',
              borderTop: '1px solid var(--miri-hairline)',
              background: 'var(--miri-surface)',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

export default Modal
