import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '@/components/layout/Sidebar'
import { SIDEBAR_ITEMS } from '@/components/layout/sidebarItems'
import PageLoader from '@/components/ui/PageLoader'

/**
 * MIRI 직원 콘솔 셸 — 좌측 240px 네이비 사이드바 + 우측 작업면.
 * 작업면: 상단 공통 바(브레드크럼 · 업데이트 · 기준일 · 승인 대기) +
 * max-width 1440px(var(--layout-content-max)) 콘텐츠 스크롤 영역.
 * 시각 기준: "MIRI 직원 데모.html" 사이드바/상단바 구조.
 */
const BASE_DATE = '2026.06.11'
const PENDING_APPROVALS = 3

export default function AppShell() {
  const location = useLocation()
  const current = SIDEBAR_ITEMS.find(
    (it) => location.pathname === it.to || location.pathname.startsWith(it.to + '/')
  )

  return (
    <div className="flex h-full overflow-hidden bg-miri-surface-staff text-miri-ink">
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
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] text-miri-muted">업데이트</span>
              <span className="text-[12.5px] font-bold tabular-nums text-miri-ink">오늘 09:20</span>
            </div>
            <span aria-hidden="true" className="text-[11px] text-miri-hairline-strong">
              ·
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] text-miri-muted">기준일</span>
              <span className="text-[12.5px] font-bold tabular-nums text-miri-ink">{BASE_DATE}</span>
            </div>
            <span aria-hidden="true" className="text-[11px] text-miri-hairline-strong">
              ·
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] text-miri-muted">승인 대기</span>
              <span className="text-[12.5px] font-bold tabular-nums text-miri-ink">{PENDING_APPROVALS}건</span>
            </div>
          </div>
        </header>

        {/* 작업면 */}
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[var(--layout-content-max)] px-6 py-5">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  )
}
