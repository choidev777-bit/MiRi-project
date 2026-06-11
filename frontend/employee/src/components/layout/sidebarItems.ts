/** 직원 콘솔 좌측 네비 메뉴 정의 — Sidebar(렌더)와 AppShell(브레드크럼)이 공유. */
export interface SidebarItem {
  step: number
  label: string
  to: string
}

export const SIDEBAR_ITEMS: SidebarItem[] = [
  { step: 1, label: '고객 케어 홈', to: '/care' },
  { step: 2, label: '상담 준비', to: '/prep' },
  { step: 3, label: '상담 기록', to: '/record' },
  { step: 4, label: '케어 성과', to: '/verification' },
]
