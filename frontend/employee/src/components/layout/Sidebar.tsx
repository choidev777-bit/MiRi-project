import { useEffect, useSyncExternalStore } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { SIDEBAR_ITEMS } from '@/components/layout/sidebarItems'

/**
 * MIRI 직원 콘솔 좌측 사이드바 — 240px(var(--layout-sidebar-w)) 밝은 파랑
 * 그라데이션(var(--miri-sidebar-bg)) 고정 컬럼. 데모 .side와 동일.
 * 상단 워드마크(전북은행 · 관계금융 관제실), 번호 원 + 라벨 메뉴 4개(방문 추적),
 * 하단 담당자. 활성 = 흰 면 + 파랑 텍스트, 방문 = 흰 번호 원.
 */

// 방문 추적 외부 스토어 — 세션 동안 한 번 들어간 메뉴를 기억(라우트 변경 시 기록).
const visitedSet = new Set<string>()
let visitedVersion = 0
const visitedListeners = new Set<() => void>()
function markVisited(to: string) {
  if (visitedSet.has(to)) return
  visitedSet.add(to)
  visitedVersion++
  visitedListeners.forEach((l) => l())
}
function subscribeVisited(listener: () => void) {
  visitedListeners.add(listener)
  return () => {
    visitedListeners.delete(listener)
  }
}
const getVisitedVersion = () => visitedVersion

export default function Sidebar() {
  const location = useLocation()
  useSyncExternalStore(subscribeVisited, getVisitedVersion)

  // 방문 추적 — 한 번 들어간 메뉴는 번호 원을 흰색으로 채워 진행감을 준다.
  const hit = SIDEBAR_ITEMS.find((it) => location.pathname === it.to || location.pathname.startsWith(it.to + '/'))
  const hitTo = hit?.to
  useEffect(() => {
    if (hitTo) markVisited(hitTo)
  }, [hitTo])
  const visited = visitedSet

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
      <nav className="flex flex-1 flex-col gap-0.5 px-3 py-2" aria-label="주 메뉴">
        <div className="px-3 pt-3 pb-1.5 text-[10.5px] font-bold tracking-[0.06em] text-miri-on-dark/70">고객 케어 운영</div>
        {SIDEBAR_ITEMS.map((it) => {
          const wasVisited = visited.has(it.to)
          return (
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
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-[23px] flex-none place-items-center rounded-full border-[1.5px] text-xs font-bold tabular-nums transition-colors',
                      isActive
                        ? 'border-miri-primary bg-miri-primary text-miri-on-dark'
                        : wasVisited
                          ? 'border-miri-surface bg-miri-surface text-miri-primary'
                          : 'border-miri-on-dark/45 bg-transparent text-miri-on-dark'
                    )}
                  >
                    {it.step}
                  </span>
                  {it.label}
                </>
              )}
            </NavLink>
          )
        })}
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
