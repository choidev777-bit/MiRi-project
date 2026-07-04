import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * MiRi 분석 중 로더 — 진단 등 LLM 응답을 기다리는 동안 표시.
 * 온보딩 4단계 AnalyzingScreen과 동일 시각효과(링+마크+체크리스트)를 인라인으로.
 * 마운트되어 있는 동안 계속 돌고, 데이터가 도착하면 부모가 언마운트한다(onDone 없음).
 */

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

/** MiRi 브랜드 마크(지켜보는 점) */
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

const LABELS = ['매출·비용 흐름 확인', '주변 상권 비교', '리포트 정리']

export default function AnalyzingLoader() {
  const [reduced] = useState(
    () => (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) || false,
  )
  const [doneCount, setDoneCount] = useState(reduced ? LABELS.length : 0)

  useEffect(() => {
    if (reduced) return undefined
    // 데모 타이밍: 0.5s + i*0.42s 에 스텝별 체크 완료(그 뒤엔 데이터 올 때까지 링만 유지)
    const timers = [500, 920, 1340].map((ms, i) => window.setTimeout(() => setDoneCount(i + 1), ms))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [reduced])

  return (
    <div className="flex min-h-[440px] flex-1 flex-col items-center justify-center px-[30px] py-12 text-center">
      <div className="relative mb-6 grid h-[78px] w-[78px] place-items-center">
        {!reduced && (
          <span className="absolute inset-0">
            <Spinner size={78} thickness={2.5} />
          </span>
        )}
        <MiriMark size={34} />
      </div>
      <div className="text-[19px] font-bold tracking-tight text-miri-ink">MiRi가 분석 중이에요</div>
      <div className="mt-2 text-[12.5px] text-miri-muted">가게 흐름을 살펴보고 리포트를 정리하고 있어요</div>

      <div className="mb-4 mt-[26px] flex w-full max-w-[272px] flex-col gap-2" aria-live="polite">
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
  )
}
