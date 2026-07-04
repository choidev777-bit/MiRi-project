import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * MiRi 분석 중 오버레이 — 직원 콘솔 시연용.
 * 고객앱 온보딩 4단계(AnalyzingScreen)의 시각효과를 전체화면 스크림으로 이식.
 * open이 true가 되면 스텝 체크가 순차 완료되고 2초 뒤 onDone()을 호출한다.
 * .miri-spin 키프레임과 --miri-* 토큰은 employee 앱 styles/tokens.css 에 이미 존재.
 */

/** 체크 아이콘 (완료 스텝) */
function CheckIcon({ size = 12 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.4 4.4L19 7" />
    </svg>
  )
}

/** MiRi 브랜드 마크(지켜보는 점) — 파랑 라운드 사각 + 동심원 */
function MiriMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="52" height="52" rx="16" fill="var(--miri-primary)" />
      <circle cx="28" cy="28" r="11" fill="var(--miri-on-dark)" />
      <circle cx="28" cy="28" r="4.8" fill="var(--miri-primary-strong)" />
    </svg>
  )
}

/** 토큰색 스피너 — .miri-spin(reduced-motion 시 CSS가 정지) 크기·색만 덮어쓴다 */
function Spinner({ size, thickness = 2 }: { size: number; thickness?: number }) {
  return (
    <span
      className="miri-spin"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderWidth: thickness,
        borderColor: 'var(--miri-hairline)',
        borderTopColor: 'var(--miri-primary)',
      }}
    />
  )
}

const LABELS = ['매출·정산 흐름 분석', '상권·평판 신호 대조', '위험 근거·케어 정리']

export interface AnalyzingOverlayProps {
  /** 2초 뒤 호출 — 결과 공개(팝업 오픈 / 표 점수 공개)를 여기서 처리한다. */
  onDone: () => void
}

// 부모에서 analyzing !== null 일 때만 마운트(분석마다 새 인스턴스) → doneCount 자동 초기화.
export default function AnalyzingOverlay({ onDone }: AnalyzingOverlayProps) {
  const [reduced] = useState(
    () => (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) || false,
  )
  const [doneCount, setDoneCount] = useState(0)
  // 최신 onDone을 ref에 보관(render 중이 아닌 effect에서 갱신) — 부모 폴링 재렌더가
  // 2초 타이머를 리셋하지 않도록 타이머 effect는 mount 시 1회만 실행한다.
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  })

  useEffect(() => {
    const timers: number[] = []
    if (!reduced) {
      // 데모 타이밍: 0.5s + i*0.42s 에 스텝별 체크 완료
      ;[500, 920, 1340].forEach((ms, i) => {
        timers.push(window.setTimeout(() => setDoneCount(i + 1), ms))
      })
    }
    timers.push(window.setTimeout(() => onDoneRef.current(), 2000))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [reduced])

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: 'color-mix(in srgb, var(--miri-ink) 42%, transparent)',
      }}
    >
      <div
        style={{
          fontFamily: 'var(--font-ui)',
          width: '100%',
          maxWidth: '420px',
          background: 'var(--miri-surface)',
          border: '1px solid var(--miri-hairline)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-float)',
          padding: '40px 30px 34px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <div className="relative mb-6 grid h-[78px] w-[78px] place-items-center">
          {!reduced && (
            <span className="absolute inset-0">
              <Spinner size={78} thickness={2.5} />
            </span>
          )}
          <MiriMark size={34} />
        </div>
        <div className="text-[19px] font-bold tracking-tight text-miri-ink">MiRi가 분석 중이에요</div>
        <div className="mt-2 text-[12.5px] text-miri-muted">매출·상권·금융행태를 종합해 근거를 정리하고 있어요</div>

        <div className="mb-4 mt-[26px] flex w-full max-w-[272px] flex-col gap-2">
          {LABELS.map((label, i) => {
            const done = reduced || i < doneCount
            return (
              <div
                key={label}
                className="flex items-center gap-3 rounded-md border border-miri-hairline bg-miri-surface px-3.5 py-3 text-left"
              >
                <span className="relative grid h-[18px] w-[18px] flex-none place-items-center">
                  {done ? (
                    <span className="grid h-full w-full place-items-center rounded-full bg-miri-primary text-miri-on-dark">
                      <CheckIcon size={12} />
                    </span>
                  ) : (
                    <Spinner size={18} />
                  )}
                </span>
                <span
                  className={cn(
                    'whitespace-nowrap text-[13.5px] font-semibold transition-colors',
                    done ? 'text-miri-ink' : 'text-miri-muted',
                  )}
                >
                  {label}
                </span>
              </div>
            )
          })}
        </div>
        <div className="mt-1 text-[12.5px] text-miri-muted">잠시만 기다려 주세요</div>
      </div>
    </div>
  )
}
