import * as React from 'react'
import { createPortal } from 'react-dom'

/**
 * GuidedTour — 고객 앱 인앱 가이드 투어(둘러보기).
 *
 * 데모 HTML(#atour)의 스포트라이트 + 코치마크 카드를 React로 자기완결적으로 이식.
 * 4스텝: 오늘 매출 → 방금 들어온 결제 → 하단 탭바 → 미리 도우미 FAB.
 * 나레이션 문안은 "투어 나레이션 스크립트.md"(TOUR A) 기반으로 4스텝에 맞춰 압축.
 *
 * 동작:
 *  - 각 스텝의 data-tour 앵커를 getBoundingClientRect로 측정해 스포트라이트(컷아웃)와
 *    카드를 뷰포트 좌표(fixed)에 배치한다. PhoneFrame은 데스크톱에서 scale() 변환을 쓰는데,
 *    transform된 조상 안에서는 position:fixed가 뷰포트가 아닌 그 조상 기준이 되어 좌표가
 *    어긋난다 → createPortal로 document.body에 렌더해 변환 서브트리를 빠져나간다(화면 px 1:1).
 *  - 카드는 타깃이 화면 아래쪽이면 위에, 위쪽이면 아래에 띄우고 뷰포트 안으로 clamp.
 *  - ESC / 스크림(딤 영역) 클릭 → 종료. 이전·다음·건너뛰기 + n/N 표시.
 *  - prefers-reduced-motion 존중(트랜지션 제거).
 *  - resize·scroll 시 재배치. 타깃이 아직 레이아웃 전이면 rAF로 잠시 재시도.
 *
 * 시작: Home 앱바의 ‹둘러보기›(눈 아이콘) 버튼이 window 'miri:tour-start' 이벤트를 디스패치.
 * 마운트 위치: CustomerLayout(PhoneFrame 내부) — 앱 셸 안에서만 보인다.
 */

interface TourStep {
  /** 스포트라이트를 맞출 앵커: [data-tour="key"] */
  key: string
  title: string
  desc: string
  /** 카드 선호 위치(타깃 대비). 'auto'면 타깃 위치로 자동 결정. */
  prefer?: 'above' | 'below' | 'auto'
}

const STEPS: TourStep[] = [
  {
    key: 'today-sales',
    title: '오늘 매출, 바로 확인',
    desc: '가게 문을 열면 오늘 매출과 어제 비교를 실시간으로 보여드려요. 매일 아침 가장 먼저 확인하는 화면이에요.',
    prefer: 'below',
  },
  {
    key: 'pay-feed',
    title: '방금 들어온 결제',
    desc: '카드·간편결제가 들어오는 대로 바로 쌓여요. 오늘 장사가 어떻게 흘러가는지 흐름이 한눈에 보여요.',
    prefer: 'above',
  },
  {
    key: 'tabbar',
    title: '화면 이동은 여기서',
    desc: '홈·진단·상담·내정보를 아래 탭으로 오가요. 진단에서 가게 흐름을 더 자세히 보고, 상담으로 바로 이어갈 수 있어요.',
    prefer: 'above',
  },
  {
    key: 'fab',
    title: '미리 도우미',
    desc: '궁금한 점은 오른쪽 아래 버튼으로 언제든 미리에게 물어봐요. 동의한 데이터로 함께 살펴보고, 필요하면 상담으로 자연스럽게 이어집니다.',
    prefer: 'above',
  },
]

/** 측정한 타깃 사각형(뷰포트 px) */
interface Rect {
  top: number
  left: number
  width: number
  height: number
}

const SPOT_PAD = 8 // 스포트라이트가 타깃을 감싸는 여백
const CARD_GAP = 14 // 카드와 스포트라이트 사이 간격
const EDGE = 12 // 뷰포트 가장자리 안전 여백

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export default function GuidedTour() {
  const [open, setOpen] = React.useState(false)
  const [i, setI] = React.useState(0)
  const [rect, setRect] = React.useState<Rect | null>(null)
  const cardRef = React.useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = React.useState(168)
  const reduce = React.useMemo(() => prefersReducedMotion(), [])

  const step = STEPS[i]
  const isLast = i === STEPS.length - 1

  // 외부 트리거(둘러보기 버튼)에서 시작
  React.useEffect(() => {
    const start = () => {
      setI(0)
      setRect(null)
      setOpen(true)
    }
    window.addEventListener('miri:tour-start', start as EventListener)
    return () => window.removeEventListener('miri:tour-start', start as EventListener)
  }, [])

  const close = React.useCallback(() => setOpen(false), [])
  const next = React.useCallback(() => {
    setI((prev) => {
      if (prev < STEPS.length - 1) return prev + 1
      setOpen(false)
      return prev
    })
  }, [])
  const back = React.useCallback(() => setI((prev) => Math.max(0, prev - 1)), [])

  // 현재 스텝 앵커 측정 — 레이아웃 전이면 rAF로 잠깐 재시도.
  React.useEffect(() => {
    if (!open) return undefined
    let raf = 0
    let tries = 0

    const measure = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.key}"]`)
      const r = el?.getBoundingClientRect()
      if (r && r.width > 0 && r.height > 0) {
        setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
        return
      }
      if (tries++ < 40) raf = requestAnimationFrame(measure)
    }
    measure()

    const onChange = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.key}"]`)
      const r = el?.getBoundingClientRect()
      if (r && r.width > 0 && r.height > 0) {
        setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
      }
    }
    window.addEventListener('resize', onChange)
    window.addEventListener('scroll', onChange, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onChange)
      window.removeEventListener('scroll', onChange, true)
    }
  }, [open, step.key])

  // 카드 높이 추적(배치 계산용)
  React.useLayoutEffect(() => {
    if (open && cardRef.current) setCardH(cardRef.current.offsetHeight || 168)
  }, [open, i, rect])

  // 키보드: ESC 종료 / ←→ 이동
  React.useEffect(() => {
    if (!open) return undefined
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      } else if (e.key === 'ArrowRight') {
        next()
      } else if (e.key === 'ArrowLeft') {
        back()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close, next, back])

  if (!open) return null

  const vw = window.innerWidth
  const vh = window.innerHeight

  // 스포트라이트 사각형(여백 포함, 뷰포트 안으로 clamp)
  const spot = rect
    ? {
        top: Math.max(EDGE, rect.top - SPOT_PAD),
        left: Math.max(EDGE, rect.left - SPOT_PAD),
        width: Math.min(rect.width + SPOT_PAD * 2, vw - EDGE * 2),
        height: Math.min(rect.height + SPOT_PAD * 2, vh - EDGE * 2),
      }
    : null

  // 카드 위치 — 타깃 위/아래 중 선호 + 공간에 맞춰 결정, 뷰포트 안으로 clamp
  let cardTop = Math.round((vh - cardH) / 2)
  if (spot) {
    const spotBottom = spot.top + spot.height
    const spaceAbove = spot.top - EDGE
    const spaceBelow = vh - spotBottom - EDGE
    const fitsAbove = spaceAbove >= cardH + CARD_GAP
    const fitsBelow = spaceBelow >= cardH + CARD_GAP
    let placeAbove: boolean
    if (step.prefer === 'above') placeAbove = fitsAbove || !fitsBelow
    else if (step.prefer === 'below') placeAbove = !(fitsBelow || !fitsAbove)
    else placeAbove = spot.top + spot.height / 2 > vh / 2 ? fitsAbove || !fitsBelow : !(fitsBelow || !fitsAbove)

    cardTop = placeAbove ? spot.top - CARD_GAP - cardH : spotBottom + CARD_GAP
    cardTop = Math.max(EDGE, Math.min(cardTop, vh - cardH - EDGE))
  }

  const trans = reduce ? 'none' : 'top .26s cubic-bezier(.4,0,.2,1), left .26s cubic-bezier(.4,0,.2,1), width .26s cubic-bezier(.4,0,.2,1), height .26s cubic-bezier(.4,0,.2,1)'

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="앱 둘러보기 가이드"
      style={{ position: 'fixed', inset: 0, zIndex: 1100, fontFamily: 'var(--font-ui)' }}
    >
      {/* 스크림 — 클릭 시 종료. 스포트라이트가 없으면 전체 딤. */}
      <button
        type="button"
        aria-label="둘러보기 닫기"
        onClick={close}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 0,
          padding: 0,
          margin: 0,
          cursor: 'pointer',
          background: spot ? 'transparent' : 'rgba(15,23,42,.58)',
        }}
      />

      {/* 스포트라이트 — box-shadow로 주변을 어둡게(컷아웃). 타깃은 클릭 통과(pointerEvents none). */}
      {spot && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            borderRadius: 14,
            pointerEvents: 'none',
            background: 'rgba(23,105,224,.10)',
            border: '2.5px solid var(--miri-primary)',
            boxShadow: '0 0 0 9999px rgba(15,23,42,.58), 0 0 0 5px rgba(23,105,224,.22)',
            transition: trans,
          }}
        />
      )}

      {/* 코치마크 카드 */}
      <div
        ref={cardRef}
        style={{
          position: 'absolute',
          top: cardTop,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(360px, calc(100vw - 36px))',
          background: 'var(--miri-surface)',
          borderRadius: 18,
          boxShadow: 'var(--shadow-float)',
          padding: '22px 20px 18px',
          transition: reduce ? 'none' : 'top .26s cubic-bezier(.4,0,.2,1)',
        }}
      >
        {/* 닫기 ✕ */}
        <button
          type="button"
          aria-label="둘러보기 닫기"
          onClick={close}
          className="miri-focusable"
          style={{
            position: 'absolute',
            top: 13,
            right: 13,
            width: 28,
            height: 28,
            display: 'grid',
            placeItems: 'center',
            border: 0,
            background: 'none',
            color: 'var(--miri-muted)',
            fontSize: 20,
            lineHeight: 1,
            cursor: 'pointer',
            borderRadius: 8,
          }}
        >
          ×
        </button>

        <div
          style={{
            fontSize: 19,
            fontWeight: 700,
            letterSpacing: '-.01em',
            color: 'var(--miri-ink)',
            paddingRight: 26,
            lineHeight: '26px',
            wordBreak: 'keep-all',
          }}
        >
          {step.title}
        </div>
        <div
          style={{
            fontSize: 14.5,
            lineHeight: '22px',
            color: 'var(--miri-ink-soft)',
            marginTop: 9,
            textWrap: 'pretty',
            wordBreak: 'keep-all',
          }}
        >
          {step.desc}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginTop: 20,
          }}
        >
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: 'var(--miri-muted)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {i + 1} / {STEPS.length}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {!isLast && (
              <button
                type="button"
                onClick={close}
                className="miri-focusable"
                style={{
                  background: 'none',
                  border: 0,
                  color: 'var(--miri-muted)',
                  fontSize: 13,
                  fontWeight: 600,
                  padding: '8px 6px',
                  cursor: 'pointer',
                  borderRadius: 9,
                  fontFamily: 'var(--font-ui)',
                }}
              >
                건너뛰기
              </button>
            )}
            {i > 0 && (
              <button
                type="button"
                onClick={back}
                className="miri-focusable"
                style={{
                  background: 'var(--miri-surface)',
                  border: '1px solid var(--miri-hairline-strong)',
                  color: 'var(--miri-ink-soft)',
                  fontSize: 14,
                  fontWeight: 600,
                  padding: '9px 14px',
                  cursor: 'pointer',
                  borderRadius: 9,
                  fontFamily: 'var(--font-ui)',
                }}
              >
                이전
              </button>
            )}
            <button
              type="button"
              onClick={next}
              className="miri-focusable"
              style={{
                background: 'var(--miri-primary)',
                border: '1px solid transparent',
                color: 'var(--miri-on-dark)',
                fontSize: 14,
                fontWeight: 600,
                padding: '9px 18px',
                cursor: 'pointer',
                borderRadius: 9,
                fontFamily: 'var(--font-ui)',
              }}
            >
              {isLast ? '완료' : '다음'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
