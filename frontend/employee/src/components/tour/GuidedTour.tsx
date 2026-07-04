/**
 * GuidedTour — 직원 콘솔 가이드 투어(스포트라이트 코치마크).
 *
 * 자기완결적 컴포넌트. 화면을 어둡게 덮고 현재 단계의 타깃 요소 위에 스포트라이트
 * '구멍'(getBoundingClientRect 기반)을 뚫은 뒤, 위치 카드(제목·나레이션·n/N·이전·
 * 다음·건너뛰기)를 띄운다. 다른 화면 단계로 넘어가면 react-router로 이동한 뒤
 * 타깃이 마운트될 때까지 폴링/재시도해 위치를 잡는다.
 *
 * - prefers-reduced-motion 존중(전환/스크롤 애니메이션 생략).
 * - ESC 키 · 스크림(어두운 배경) 클릭 = 종료. ← / → 키로 이전/다음.
 * - 창 resize / 콘텐츠 스크롤 시 위치 갱신.
 *
 * 데모("MIRI 직원 데모.html")의 tour 엔진(spotlight ring + popup + page-jump 큐)을
 * React/react-router 기준으로 재구성. DS 9스텝을 FE 실제 화면(고객 케어·상담 준비·
 * 상담 진행·케어 성과)에 맞게 적응했다. 나레이션은 "투어 나레이션 스크립트.md"를 활용.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

// ── 단계 정의 ───────────────────────────────────────────────
type Place = 'top' | 'bottom' | 'left' | 'right'

interface TourStep {
  /** 어느 라우트에서 보여줄 단계인가 (없으면 현재 화면 유지) */
  route?: string
  /** 스포트라이트를 둘 요소의 data-tour 키 (interstitial이면 생략) */
  anchor?: string
  /** 카드 선호 배치 방향 */
  place?: Place
  title: string
  /** 나레이션 본문 (script.md 발췌) */
  desc: string
  /** 스포트라이트 없이 화면 중앙 카드로만 보여주는 쉬어가기/마무리 단계 */
  interstitial?: boolean
  /** 매우 큰 타깃의 스포트라이트 높이 상한(px) */
  maxH?: number
}

/**
 * DS 24스텝(직원 파트)을 FE 4화면 핵심 흐름으로 압축한 9스텝.
 * 케어홈: 사이드바 플로우 → 상담 신청 인박스 → 케어 현황 타일 → 케어 큐
 * → (쉬어가기) → 상담 준비 → 상담 진행 → 케어 성과 → (마무리).
 */
const STEPS: TourStep[] = [
  {
    route: '/care',
    anchor: 'nav-flow',
    place: 'right',
    title: '고객 케어 운영 흐름',
    desc:
      '한 건의 상담은 이 4단계를 따라 흐릅니다 — 고객 케어 홈에서 오늘 볼 고객을 추리고, 상담 준비로 패키지를 만들고, 상담 진행에서 상담하고, 케어 성과로 효과를 확인합니다.',
  },
  {
    route: '/care',
    anchor: 'care-inbox',
    place: 'bottom',
    title: '고객앱에서 들어온 상담 신청',
    desc:
      '앱에서 박진철 사장님(정읍 한식당)이 보낸 상담 신청이 인박스 맨 위에 막 도착했어요. 신청 시각과 문의 내용이 그대로 넘어옵니다.',
    maxH: 320,
  },
  {
    route: '/care',
    anchor: 'care-status',
    place: 'right',
    title: '오늘의 케어 현황',
    desc:
      '담당 차주의 등급 구성을 도넛 차트로 보고, 이번 주 우선 케어(C·D) 수와 주요 위험 사유를 한 화면에서 파악합니다.',
  },
  {
    route: '/care',
    anchor: 'care-queue',
    place: 'top',
    title: '오늘 먼저 볼 고객',
    desc:
      '신호 등급과 변화량으로 오늘 먼저 볼 고객을 추립니다. 상담 신청이 들어온 박진철 사장님 같은 D 등급이 명단 가장 위에 올라옵니다. 행을 누르면 근거·12개월 추이·맞춤 금융지원 상세가 열려요.',
    maxH: 360,
  },
  {
    interstitial: true,
    title: '오늘 볼 고객을 정했어요',
    desc:
      '신청을 확인하고, 명단에서 박진철 사장님을 골라, 왜 챙겨야 하는지 근거까지 봤어요. 이제 이 고객의 상담을 준비해 볼까요?',
  },
  {
    route: '/prep',
    anchor: 'prep-finance',
    place: 'right',
    title: '맞춤 금융지원·정부지원 선택',
    desc:
      '상담 준비의 핵심입니다. 대출·정부지원·만기연장·재기지원을 묶어 제안하면 고객 부담은 낮추고 은행은 거래를 잇습니다. 선택 뒤 AI 상담 대본을 생성해 저장하면 ‘상담 진행’ 탭에 ‘상담 대기’로 넘어가요.',
    maxH: 420,
  },
  {
    route: '/record',
    anchor: 'record-finance',
    place: 'right',
    title: '상담 진행 · 맞춤 금융지원',
    desc:
      '준비 단계에서 고른 대출·정부지원·만기연장이 그대로 정리돼, 상담에서 바로 안내하고 연결할 수 있어요. 진행하며 메모를 남기고, 끝나면 상담 완료로 종결합니다.',
    maxH: 400,
  },
  {
    route: '/verification',
    anchor: 'verify-kpi',
    place: 'bottom',
    title: '케어 성과 지표',
    desc:
      '최근 90일 개입 케이스 중 얼마나 개선됐는지·미개선이 몇 건인지 한눈에 봅니다. 개입 전후 점수를 비교하고, 미개선 케이스는 재상담·대면·채무조정 등 다음 단계로 연계해요.',
  },
  {
    interstitial: true,
    title: '케어 한 바퀴를 마쳤어요',
    desc:
      '앱에서 들어온 한 건의 상담 신청을 우선순위 선별 → 근거 확인 → 상담 준비 → 기록 → 성과 검증까지 끝까지 돌봤습니다. 이게 미리의 관계금융 케어예요.',
  },
]

const ROUTE_LABEL: Record<string, string> = {
  '/care': '고객 케어 홈',
  '/prep': '상담 준비',
  '/record': '상담 진행',
  '/verification': '케어 성과',
}

const CARD_W = 340
const RING_PAD = 8
const GAP = 14
const VIEWPORT_MARGIN = 8

/** prefers-reduced-motion 질의 (SSR-safe) */
function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface RingRect {
  top: number
  left: number
  width: number
  height: number
}

interface CardPos {
  top: number
  left: number
}

export interface GuidedTourProps {
  open: boolean
  onClose: () => void
}

export default function GuidedTour({ open, onClose }: GuidedTourProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const [stepIdx, setStepIdx] = useState(0)
  /** 타깃을 찾는 동안 ring/card를 잠시 숨긴다(스크롤·마운트 대기) */
  const [hidden, setHidden] = useState(false)
  const [ring, setRing] = useState<RingRect | null>(null)
  const [card, setCard] = useState<CardPos>({ top: 0, left: 0 })
  const cardRef = useRef<HTMLDivElement | null>(null)
  /** 스테일 폴링 루프 차단용 — 단계가 바뀌면 증가 */
  const seqRef = useRef(0)
  /** positionStep 폴링 재귀가 자기 자신을 안전하게 재호출하도록 최신 참조 보관(TDZ/자기참조 회피) */
  const positionStepRef = useRef<(s: TourStep, mySeq: number, tries?: number) => void>(() => {})
  const reduce = prefersReducedMotion()

  const step = STEPS[stepIdx]
  const total = STEPS.length
  const isLast = stepIdx === total - 1

  // 투어 시작 시 첫 단계로 리셋 — open prop과의 동기화(외부 상태 sync, 의도적 effect-setState)
  useEffect(() => {
    if (open) {
      /* eslint-disable react-hooks/set-state-in-effect -- open 전환 시 내부 단계 상태를 외부 prop에 동기화 */
      setStepIdx(0)
      setHidden(false)
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [open])

  // ── 스포트라이트 + 카드 배치 ──────────────────────────────
  const placeInterstitial = useCallback(() => {
    setRing(null)
    const cw = cardRef.current?.offsetWidth || 392
    const ch = cardRef.current?.offsetHeight || 200
    setCard({
      top: Math.round((window.innerHeight - ch) / 2),
      left: Math.round((window.innerWidth - cw) / 2),
    })
    setHidden(false)
  }, [])

  const placeForElement = useCallback(
    (el: HTMLElement, s: TourStep) => {
      const r = el.getBoundingClientRect()
      const tall = r.height > window.innerHeight * 0.6
      const padX = tall ? 4 : RING_PAD
      const padY = tall ? 4 : RING_PAD

      const left = Math.max(6, r.left - padX)
      const top = Math.max(6, r.top - padY)
      const right = Math.min(window.innerWidth - 6, r.right + padX)
      let bottom = Math.min(window.innerHeight - 6, r.bottom + padY)
      if (s.maxH) bottom = Math.min(bottom, top + s.maxH)

      const ringRect: RingRect = { top, left, width: right - left, height: bottom - top }

      const cw = cardRef.current?.offsetWidth || CARD_W
      const ch = cardRef.current?.offsetHeight || 180
      const pref = s.place || 'bottom'
      let pt: number
      let pl: number
      const ringCy = top + ringRect.height / 2

      if (pref === 'left' && left - GAP - cw > VIEWPORT_MARGIN) {
        pl = left - GAP - cw
        pt = tall ? (window.innerHeight - ch) / 2 : top
      } else if (pref === 'right' && right + GAP + cw < window.innerWidth) {
        pl = right + GAP
        pt = tall ? (window.innerHeight - ch) / 2 : top
      } else if (pref === 'top' && top - GAP - ch > VIEWPORT_MARGIN) {
        pt = top - GAP - ch
        pl = left
      } else if (bottom + GAP + ch < window.innerHeight) {
        pt = bottom + GAP
        pl = left
      } else if (top - GAP - ch > VIEWPORT_MARGIN) {
        pt = top - GAP - ch
        pl = left
      } else {
        // 화면 옆으로 비켜서 ring과 겹치지 않게
        pt = ringCy - ch / 2
        pl = right + GAP + cw < window.innerWidth ? right + GAP : Math.max(VIEWPORT_MARGIN, left - GAP - cw)
      }

      pl = Math.max(VIEWPORT_MARGIN, Math.min(pl, window.innerWidth - cw - VIEWPORT_MARGIN))
      pt = Math.max(VIEWPORT_MARGIN, Math.min(pt, window.innerHeight - ch - VIEWPORT_MARGIN))

      setRing(ringRect)
      setCard({ top: pt, left: pl })
      setHidden(false)
    },
    [],
  )

  /** 현재 단계의 타깃을 찾아 스크롤·배치. 없으면 마운트될 때까지 폴링. */
  const positionStep = useCallback(
    (s: TourStep, mySeq: number, tries = 0) => {
      if (mySeq !== seqRef.current || !open) return
      if (s.interstitial) {
        placeInterstitial()
        return
      }
      const el = s.anchor ? (document.querySelector<HTMLElement>(`[data-tour="${s.anchor}"]`) ?? null) : null
      if (el && el.getBoundingClientRect().width > 0) {
        const r = el.getBoundingClientRect()
        const fullyVisible = r.top >= 12 && r.bottom <= window.innerHeight - 12
        if (!fullyVisible) {
          // 타깃이 화면 밖이면 ring/card를 숨긴 채 스크롤한 뒤 재배치
          setHidden(true)
          el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
          window.setTimeout(
            () => {
              if (mySeq === seqRef.current) placeForElement(el, s)
            },
            reduce ? 0 : 360,
          )
          return
        }
        placeForElement(el, s)
        return
      }
      if (tries > 60) {
        // 타깃을 끝내 못 찾으면 중앙 카드로 대체(흐름은 유지)
        placeInterstitial()
        return
      }
      window.setTimeout(() => positionStepRef.current(s, mySeq, tries + 1), 80)
    },
    [open, reduce, placeForElement, placeInterstitial],
  )

  // positionStep 최신 참조를 ref에 보관 — 폴링 재귀(setTimeout)가 자기 자신을 안전하게 재호출
  useEffect(() => {
    positionStepRef.current = positionStep
  }, [positionStep])

  // ── 단계 전환: 필요 시 라우트 이동 후 배치 ─────────────────
  useEffect(() => {
    if (!open) return
    const s = STEPS[stepIdx]
    seqRef.current += 1
    const mySeq = seqRef.current

    const needNav = s.route && location.pathname !== s.route
    if (needNav && s.route) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 라우트 전환 중 스포트라이트를 숨김(navigate side-effect와 결합)
      setHidden(true)
      navigate(s.route)
      // 라우트 변경 → 새 페이지 마운트 후 positionStep이 폴링으로 잡는다.
      // location 변화로 이 effect가 재실행되며 needNav=false 경로로 진입.
      return
    }
    // 다음 페인트 후 배치(레이아웃 확정 대기)
    const raf = window.requestAnimationFrame(() => positionStep(s, mySeq))
    return () => window.cancelAnimationFrame(raf)
    // location.pathname을 의존성에 포함해 네비 완료 후 재배치되도록 함
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stepIdx, location.pathname])

  // ── resize / scroll 시 위치 갱신 ──────────────────────────
  useLayoutEffect(() => {
    if (!open) return
    let frame = 0
    const reposition = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const s = STEPS[stepIdx]
        if (s.interstitial) {
          placeInterstitial()
          return
        }
        const el = s.anchor ? document.querySelector<HTMLElement>(`[data-tour="${s.anchor}"]`) : null
        if (el && el.getBoundingClientRect().width > 0) placeForElement(el, s)
      })
    }
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true) // capture: 내부 스크롤 컨테이너 포함
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [open, stepIdx, placeForElement, placeInterstitial])

  // ── 키보드: ESC 종료 · ←/→ 이동 ───────────────────────────
  const goNext = useCallback(() => {
    setStepIdx((i) => {
      if (i >= total - 1) {
        onClose()
        return i
      }
      return i + 1
    })
  }, [total, onClose])

  const goBack = useCallback(() => setStepIdx((i) => Math.max(0, i - 1)), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') goNext()
      else if (e.key === 'ArrowLeft') goBack()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose, goNext, goBack])

  if (!open) return null

  // 페이지-점프 큐: 다음 단계가 다른 화면으로 넘어갈 때 표기
  const fromLabel = ROUTE_LABEL[location.pathname] ?? ''
  const toLabel = step.route ? ROUTE_LABEL[step.route] ?? '' : ''
  const jumping = !!step.route && step.route !== location.pathname

  // 스포트라이트 = ring 요소에 거대한 box-shadow로 주변을 어둡게(구멍 효과).
  const scrimColor = 'rgba(15, 23, 42, 0.62)'
  const ringStyle: React.CSSProperties = ring
    ? {
        position: 'fixed',
        top: ring.top,
        left: ring.left,
        width: ring.width,
        height: ring.height,
        borderRadius: 12,
        boxShadow: `0 0 0 9999px ${scrimColor}`,
        border: '2px solid var(--miri-primary)',
        pointerEvents: 'none',
        transition: reduce ? 'none' : 'top .25s ease, left .25s ease, width .25s ease, height .25s ease, opacity .18s ease',
        opacity: hidden ? 0 : 1,
        zIndex: 401,
      }
    : {
        // interstitial / ring 없음 → 중앙 0px ring로 전체 스크림만
        position: 'fixed',
        top: Math.round(window.innerHeight / 2),
        left: Math.round(window.innerWidth / 2),
        width: 0,
        height: 0,
        boxShadow: `0 0 0 9999px ${scrimColor}`,
        pointerEvents: 'none',
        opacity: hidden ? 0 : 1,
        zIndex: 401,
      }

  return (
    <div
      role="presentation"
      style={{ position: 'fixed', inset: 0, zIndex: 400 }}
    >
      {/* 스크림 클릭 캡처 레이어 (클릭 = 종료). ring/card는 위 z-index로 올라온다. */}
      <button
        type="button"
        aria-label="둘러보기 닫기"
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 0,
          background: 'transparent',
          cursor: 'default',
          zIndex: 400,
        }}
      />

      {/* 스포트라이트 링(구멍) */}
      <div aria-hidden="true" style={ringStyle} />

      {/* 페이지 이동 큐 */}
      {jumping && fromLabel && toLabel && !reduce && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 402,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            background: 'var(--miri-surface)',
            border: '1px solid var(--miri-hairline)',
            borderRadius: 'var(--radius-pill)',
            padding: '10px 16px',
            boxShadow: 'var(--shadow-float)',
            fontSize: '13px',
            fontWeight: 700,
            color: 'var(--miri-ink)',
          }}
        >
          <span style={{ color: 'var(--miri-muted)' }}>{fromLabel}</span>
          <span style={{ color: 'var(--miri-hairline-strong)' }}>→</span>
          <span style={{ color: 'var(--miri-primary)' }}>{toLabel}</span>
        </div>
      )}

      {/* 코치마크 카드 */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-card-title"
        style={{
          position: 'fixed',
          top: card.top,
          left: card.left,
          width: step.interstitial ? 392 : CARD_W,
          maxWidth: 'calc(100vw - 32px)',
          background: 'var(--miri-surface)',
          border: '1px solid var(--miri-hairline)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-float)',
          padding: step.interstitial ? '24px 24px 18px' : '20px 20px 16px',
          textAlign: step.interstitial ? 'center' : 'left',
          fontFamily: 'var(--font-ui)',
          opacity: hidden ? 0 : 1,
          transition: reduce ? 'none' : 'top .25s ease, left .25s ease, opacity .18s ease',
          zIndex: 403,
        }}
      >
        {!step.interstitial && (
          <button
            type="button"
            aria-label="둘러보기 닫기"
            onClick={onClose}
            className="miri-focusable"
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              width: '26px',
              height: '26px',
              display: 'grid',
              placeItems: 'center',
              border: 0,
              borderRadius: 'var(--radius-sm)',
              background: 'none',
              color: 'var(--miri-muted)',
              cursor: 'pointer',
              fontSize: '18px',
              lineHeight: 1,
            }}
          >
            ×
          </button>
        )}

        <div
          id="tour-card-title"
          style={{
            fontSize: step.interstitial ? '18px' : '16px',
            fontWeight: 700,
            letterSpacing: '-0.01em',
            color: 'var(--miri-ink)',
            paddingRight: step.interstitial ? 0 : '24px',
            wordBreak: 'keep-all',
          }}
        >
          {step.title}
        </div>
        <div
          style={{
            fontSize: '13.5px',
            lineHeight: '20px',
            color: 'var(--miri-ink-soft)',
            marginTop: '8px',
            wordBreak: 'keep-all',
          }}
        >
          {step.desc}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: step.interstitial ? 'center' : 'space-between',
            gap: '12px',
            marginTop: '16px',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--miri-muted)', fontVariantNumeric: 'tabular-nums' }}>
            {stepIdx + 1} / {total}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {!isLast && (
              <button
                type="button"
                onClick={onClose}
                className="miri-focusable"
                style={{
                  fontFamily: 'var(--font-ui)',
                  cursor: 'pointer',
                  border: 0,
                  background: 'none',
                  color: 'var(--miri-muted)',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  padding: '7px 6px',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                건너뛰기
              </button>
            )}
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={goBack}
                className="miri-focusable"
                style={{
                  fontFamily: 'var(--font-ui)',
                  cursor: 'pointer',
                  border: '1px solid var(--miri-hairline-strong)',
                  background: 'var(--miri-surface)',
                  color: 'var(--miri-ink-soft)',
                  fontSize: '13px',
                  fontWeight: 600,
                  padding: '7px 13px',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                이전
              </button>
            )}
            <button
              type="button"
              onClick={goNext}
              className="miri-focusable"
              style={{
                fontFamily: 'var(--font-ui)',
                cursor: 'pointer',
                border: '1px solid transparent',
                background: 'var(--miri-primary)',
                color: 'var(--miri-on-dark)',
                fontSize: '13px',
                fontWeight: 600,
                padding: '7px 15px',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              {isLast ? '완료' : '다음'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
