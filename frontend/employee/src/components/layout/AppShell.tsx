import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '@/components/layout/Sidebar'
import { SIDEBAR_ITEMS } from '@/components/layout/sidebarItems'
import PageLoader from '@/components/ui/PageLoader'
import GuidedTour from '@/components/tour/GuidedTour'
import ChunkErrorBoundary from '@/components/ChunkErrorBoundary'
import UpdateBanner from '@/components/UpdateBanner'

/**
 * MIRI 직원 콘솔 셸 — 좌측 240px 네이비 사이드바 + 우측 작업면.
 * 작업면: 상단 공통 바(브레드크럼 · 현재시간 · 기준일) +
 * max-width 1440px(var(--layout-content-max)) 콘텐츠 스크롤 영역.
 * 시각 기준: "MIRI 직원 데모.html" 사이드바/상단바 구조.
 */

const pad = (n: number) => String(n).padStart(2, '0')
/** YYYY.MM.DD */
const fmtDate = (d: Date) => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
/** HH:MM (현재 시각) */
const fmtTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

export default function AppShell() {
  const location = useLocation()
  const current = SIDEBAR_ITEMS.find(
    (it) => location.pathname === it.to || location.pathname.startsWith(it.to + '/')
  )

  // 기준일 = 오늘(라이브 날짜) · 현재시간 = 라이브 시각.
  // 백엔드 미연동 — TODO: 기준일을 백엔드 기준 시점으로 동기화.
  const [baseDate] = useState(() => new Date())
  const [updatedAt, setUpdatedAt] = useState(() => new Date())

  // 현재 시각 라이브 반영(주기적 갱신).
  useEffect(() => {
    const id = window.setInterval(() => setUpdatedAt(new Date()), 15000)
    return () => window.clearInterval(id)
  }, [])

  // 가이드 투어(둘러보기) — 상단바 버튼으로 시작.
  const [tourOpen, setTourOpen] = useState(false)

  return (
    <div className="flex h-full overflow-hidden bg-miri-surface-staff text-miri-ink">
      <UpdateBanner />
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* 상단 공통 바 */}
        <header className="flex h-[50px] flex-none items-center justify-between gap-3 border-b border-miri-hairline bg-miri-surface pr-[18px] pl-4">
          <nav className="flex min-w-0 items-center gap-[7px] overflow-hidden" aria-label="현재 위치">
            <span className="whitespace-nowrap text-[12.5px] text-miri-muted">관계금융 관제실</span>
            {current && (
              <>
                <span aria-hidden="true" className="text-xs text-miri-hairline-strong">
                  ›
                </span>
                <span className="whitespace-nowrap text-[13px] font-bold text-miri-primary-bank">{current.label}</span>
              </>
            )}
          </nav>
          <div className="flex flex-none items-center gap-3">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="miri-focusable inline-flex items-center gap-1.5 rounded-md border border-miri-hairline-strong bg-miri-surface px-2.5 py-1 text-[12.5px] font-semibold text-miri-ink-soft transition-colors hover:border-miri-primary hover:text-miri-primary"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              둘러보기
            </button>
            <span aria-hidden="true" className="text-[11px] text-miri-hairline-strong">
              ·
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] text-miri-muted">현재시간</span>
              <span className="text-[12.5px] font-bold tabular-nums text-miri-ink">{fmtTime(updatedAt)}</span>
            </div>
            <span aria-hidden="true" className="text-[11px] text-miri-hairline-strong">
              ·
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] text-miri-muted">기준일</span>
              <span className="text-[12.5px] font-bold tabular-nums text-miri-ink">{fmtDate(baseDate)}</span>
            </div>
          </div>
        </header>

        {/* 작업면 */}
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[var(--layout-content-max)] px-6 py-5">
            <ChunkErrorBoundary>
              <Suspense fallback={<PageLoader />}>
                <Outlet />
              </Suspense>
            </ChunkErrorBoundary>
          </div>
        </main>
      </div>

      <GuidedTour open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  )
}
