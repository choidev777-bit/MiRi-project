import * as React from 'react'

/**
 * MIRI BottomSheet — 직원 Modal의 고객 앱 카운터파트. 컨텍스트를 유지하는
 * 모바일 표면(신호 자세히 · 동의 범위 · 상담 신청 확인)이 아래에서 올라온다.
 * 은행처럼 차분하게: 흰 면, 부드러운 상단 라운드, 그랩 핸들, 조용한 스크림.
 *
 * 핸들 드래그로 닫기 / 스크림 탭·Esc 닫기 / 열릴 때 포커스 이동 + body 스크롤 락.
 * role="dialog" + aria-modal + aria-labelledby. 주요 액션은 footer에 (시트당 primary 1개).
 * (이식 원본: DS components/customer/BottomSheet.jsx + .d.ts)
 */
export interface BottomSheetProps {
  open: boolean
  onClose?: () => void
  title?: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  /** 푸터 액션 — 시트당 primary 1개. */
  footer?: React.ReactNode
  /** 스크림 탭으로 닫기. @default true */
  closeOnScrim?: boolean
  style?: React.CSSProperties
}

export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  closeOnScrim = true,
  style,
}: BottomSheetProps) {
  const sheetRef = React.useRef<HTMLDivElement>(null)
  const startY = React.useRef<number | null>(null)
  const [drag, setDrag] = React.useState(0)
  const labelId = React.useId()

  React.useEffect(() => {
    if (!open) return undefined
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => {
      sheetRef.current?.focus()
    }, 0)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      clearTimeout(t)
    }
  }, [open, onClose])

  if (!open) return null

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startY.current = e.clientY
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startY.current == null) return
    setDrag(Math.max(0, e.clientY - startY.current))
  }
  const onUp = () => {
    if (startY.current == null) return
    if (drag > 90 && onClose) onClose()
    setDrag(0)
    startY.current = null
  }

  return (
    <div
      onMouseDown={(e) => {
        if (closeOnScrim && e.target === e.currentTarget && onClose) onClose()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        background: 'rgba(17,24,39,0.34)',
      }}
    >
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? labelId : undefined}
        tabIndex={-1}
        style={{
          fontFamily: 'var(--font-ui)',
          width: '100%',
          maxWidth: '480px',
          maxHeight: '88vh',
          background: 'var(--miri-surface)',
          borderRadius: '18px 18px 0 0',
          boxShadow: 'var(--shadow-float)',
          outline: 'none',
          display: 'flex',
          flexDirection: 'column',
          transform: `translateY(${drag}px)`,
          transition: drag ? 'none' : 'transform .2s ease',
          ...style,
        }}
      >
        <div
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          style={{ flex: 'none', padding: '10px 0 4px', cursor: 'grab', touchAction: 'none' }}
        >
          <div
            aria-hidden="true"
            style={{ width: '38px', height: '4px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', margin: '0 auto' }}
          />
        </div>

        {(title || onClose) && (
          <div
            style={{
              flex: 'none',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              padding: '4px 18px 12px',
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
                <div style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--miri-muted)', marginTop: '3px', textWrap: 'pretty' }}>
                  {description}
                </div>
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
                  borderRadius: '999px',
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

        <div
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            overflowY: 'auto',
            padding: '14px 18px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {children}
        </div>

        {footer && (
          <div style={{ flex: 'none', padding: '12px 18px', borderTop: '1px solid var(--miri-hairline)', background: 'var(--miri-surface)' }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
