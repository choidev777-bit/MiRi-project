import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { SIDEBAR_ITEMS } from '@/components/layout/sidebarItems'

/**
 * MIRI 직원 콘솔 좌측 사이드바 — 240px(var(--layout-sidebar-w)) 밝은 파랑
 * 그라데이션(var(--miri-sidebar-bg)) 고정 컬럼. 데모 .side와 동일.
 * 상단 워드마크 · 라우트별 아이콘(데모 ic()) + 라벨 메뉴 4개 · 하단 담당자.
 * 활성 = 흰 면 + 파랑 텍스트/아이콘(currentColor).
 */

// 데모 ic() 아이콘 — 라우트별 매핑(care=home · prep=prep · record=record · verification=report).
const NAV_ICON: Record<string, ReactNode> = {
  '/care': (
    <>
      <path d="M4 11l8-7 8 7" />
      <path d="M6 9.5V20h12V9.5" />
    </>
  ),
  '/prep': (
    <>
      <path d="M3.5 6.4l1.4 1.4 2.6-2.8" />
      <path d="M3.5 15.4l1.4 1.4 2.6-2.8" />
      <path d="M11.5 6h9M11.5 15h9" />
    </>
  ),
  '/record': (
    <>
      <path d="M20 14a2 2 0 0 1-2 2H8l-4 3.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z" />
      <path d="M8 9h8M8 12.5h5" />
    </>
  ),
  '/verification': (
    <>
      <path d="M3.5 21h17" />
      <path d="M7 21v-6M12 21V8.5M17 21v-10" />
    </>
  ),
}

export default function Sidebar() {
  return (
    <aside
      className="flex w-[var(--layout-sidebar-w)] shrink-0 flex-col text-miri-on-dark"
      style={{ background: 'var(--miri-sidebar-bg)' }}
    >
      {/* 워드마크 */}
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <span aria-hidden="true" className="inline-flex">
          <svg width="32" height="32" viewBox="0 0 56 56" fill="none">
            <rect x="2" y="2" width="52" height="52" rx="16" fill="var(--miri-surface)" />
            <circle cx="28" cy="28" r="11" fill="var(--miri-primary)" />
            <circle cx="28" cy="28" r="4.8" fill="var(--miri-surface)" />
          </svg>
        </span>
        <div>
          <div className="text-[15px] font-bold tracking-[-0.01em] text-miri-on-dark">전북은행</div>
          <div className="mt-px text-[11px] text-miri-on-dark-soft">관계금융 관제실 · MIRI</div>
        </div>
      </div>

      {/* 메뉴 */}
      <nav className="flex flex-1 flex-col gap-0.5 px-3 py-2" aria-label="주 메뉴" data-tour="nav-flow">
        <div className="px-3 pt-3 pb-1.5 text-[10.5px] font-bold tracking-[0.06em] text-miri-on-dark/70">고객 케어 운영</div>
        {SIDEBAR_ITEMS.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            className={({ isActive }) =>
              cn(
                'miri-focusable flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-[13.5px] font-semibold transition-colors',
                isActive
                  ? 'bg-miri-surface text-miri-primary'
                  : 'text-miri-on-dark/85 hover:bg-miri-on-dark/10 hover:text-miri-on-dark'
              )
            }
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="flex-none"
            >
              {NAV_ICON[it.to]}
            </svg>
            {it.label}
          </NavLink>
        ))}
      </nav>

      {/* 담당자 */}
      <div className="flex items-center gap-2.5 border-t border-miri-on-dark/15 px-4 py-3.5">
        <span aria-hidden="true" className="grid size-[30px] flex-none place-items-center rounded-full bg-miri-on-dark/15 text-miri-on-dark">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="3.4" />
            <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
          </svg>
        </span>
        <div>
          <div className="text-[12.5px] font-semibold text-miri-on-dark">담당자: 김상담</div>
          <div className="mt-px text-[10.5px] text-miri-on-dark-soft">덕진지점 · 관계금융팀</div>
        </div>
      </div>
    </aside>
  )
}
