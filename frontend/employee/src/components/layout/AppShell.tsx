import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '@/components/layout/Sidebar'
import { SIDEBAR_ITEMS } from '@/components/layout/sidebarItems'
import PageLoader from '@/components/ui/PageLoader'
import GuidedTour from '@/components/tour/GuidedTour'

/**
 * MIRI 직원 콘솔 셸 — 좌측 240px 네이비 사이드바 + 우측 작업면.
 * 작업면: 상단 공통 바(브레드크럼 · 업데이트 · 기준일 · 승인 대기) +
 * max-width 1440px(var(--layout-content-max)) 콘텐츠 스크롤 영역.
 * 시각 기준: "MIRI 직원 데모.html" 사이드바/상단바 구조.
 */
const PENDING_APPROVALS = 3

const pad = (n: number) => String(n).padStart(2, '0')
/** YYYY.MM.DD */
const fmtDate = (d: Date) => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
/** 오늘 HH:MM */
const fmtTime = (d: Date) => `오늘 ${pad(d.getHours())}:${pad(d.getMinutes())}`

export default function AppShell() {
  const location = useLocation()
  const current = SIDEBAR_ITEMS.find(
    (it) => location.pathname === it.to || location.pathname.startsWith(it.to + '/')
  )

  // 기준일 = 오늘(라이브 날짜) · 업데이트 = 마지막 새로고침 시각.
  // 백엔드 미연동 — TODO: refresh()에서 데이터 재조회 + 기준일을 백엔드 기준 시점으로 동기화.
  const [baseDate] = useState(() => new Date())
  const [updatedAt, setUpdatedAt] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)
  const refresh = () => {
    setUpdatedAt(new Date()) // 형식상 새로고침 누른 시각으로 갱신
    setRefreshing(true)
    window.setTimeout(() => setRefreshing(false), 700)
  }

  // 시간 자동 최신화 — 수동 '업데이트' 없이 현재 시각을 주기적으로 반영(라이브 표시).
  useEffect(() => {
    const id = window.setInterval(() => setUpdatedAt(new Date()), 15000)
    return () => window.clearInterval(id)
  }, [])

  // 가이드 투어(둘러보기) — 상단바 버튼으로 시작.
  const [tourOpen, setTourOpen] = useState(false)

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
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-miri-muted">업데이트</span>
              <span className="text-[12.5px] font-bold tabular-nums text-miri-ink">{fmtTime(updatedAt)}</span>
              <button
                type="button"
                aria-label="업데이트 새로고침"
                onClick={refresh}
                className="miri-focusable grid size-[20px] flex-none place-items-center rounded-sm text-miri-muted transition-colors hover:text-miri-primary"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={refreshing ? 'animate-spin' : ''}
                >
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <path d="M21 4v5h-5" />
                </svg>
              </button>
            </div>
            <span aria-hidden="true" className="text-[11px] text-miri-hairline-strong">
              ·
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] text-miri-muted">기준일</span>
              <span className="text-[12.5px] font-bold tabular-nums text-miri-ink">{fmtDate(baseDate)}</span>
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

      <GuidedTour open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  )
}
