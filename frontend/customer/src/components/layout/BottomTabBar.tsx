import { NavLink, useLocation } from 'react-router-dom'
import { Home, Activity, MessageCircle, UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * 하단 4탭 — 홈 / 진단 / 상담 / 내정보 (데모 HTML TABS와 동일).
 * 활성 탭은 var(--miri-primary). 스택 푸시 화면(/consult, /complete)은
 * 상담 탭을, /info/consent는 내정보 탭을 활성으로 유지한다.
 */
const TABS = [
  { to: '/home', label: '홈', Icon: Home, match: ['/home'] },
  { to: '/diagnosis', label: '진단', Icon: Activity, match: ['/diagnosis'] },
  { to: '/consult', label: '상담', Icon: MessageCircle, match: ['/consult', '/complete', '/support'] },
  { to: '/info', label: '내정보', Icon: UserRound, match: ['/info'] },
]

export default function BottomTabBar() {
  const { pathname } = useLocation()

  return (
    <nav
      role="tablist"
      aria-label="주요 화면"
      data-tour="tabbar"
      className="z-30 flex flex-none border-t border-miri-hairline bg-miri-surface pb-[env(safe-area-inset-bottom,0px)]"
    >
      {TABS.map(({ to, label, Icon, match }) => {
        const active = match.some((m) => pathname === m || pathname.startsWith(`${m}/`))
        return (
          <NavLink
            key={to}
            to={to}
            role="tab"
            aria-selected={active}
            aria-label={label}
            className={cn(
              'miri-focusable flex flex-1 flex-col items-center gap-1 pb-[9px] pt-[10px]',
              active ? 'text-miri-primary' : 'text-miri-muted',
            )}
          >
            <Icon className="h-[25px] w-[25px]" strokeWidth={1.8} aria-hidden="true" />
            <span className={cn('text-xs', active ? 'font-bold' : 'font-medium')}>{label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}
