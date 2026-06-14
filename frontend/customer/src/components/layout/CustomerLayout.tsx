import { useState, useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import PhoneFrame from './PhoneFrame'
import BottomTabBar from './BottomTabBar'
import FabAssistant from './FabAssistant'
import AiSheet from '@/components/sheets/AiSheet'
import GuidedTour from '@/components/tour/GuidedTour'
import type { AssistantContext } from '@/api/types'

/** 현재 라우트 → 미리 도우미 컨텍스트 (home / diagnosis / info(+consent) / complete, 그 외 home) */
function contextFromPath(pathname: string): AssistantContext {
  if (pathname.startsWith('/diagnosis')) return 'diagnosis'
  if (pathname.startsWith('/info')) return 'info'
  if (pathname.startsWith('/complete')) return 'complete'
  return 'home'
}

/**
 * 고객 앱 셸 — PhoneFrame(402×874 캔버스) 안에
 * 상단 공식 스트립(전북은행 + 미리) → 페이지(Outlet, 스크롤 영역) → 하단 탭바,
 * 우하단에 미리 도우미 FAB. 데모 HTML의 .device 구조와 동일한 위계.
 */
export default function CustomerLayout() {
  const { pathname } = useLocation()
  const [aiOpen, setAiOpen] = useState(false)
  const mainRef = useRef<HTMLElement>(null)

  // 라우트 전환 시 스크롤 영역(main)을 항상 맨 위로 리셋.
  // main DOM은 라우트가 바뀌어도 유지되므로, 안 하면 이전 화면(예: 홈 하단)의
  // 스크롤 위치가 새 화면(예: 상담)으로 그대로 넘어와 아래에서 시작되는 문제 발생.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <PhoneFrame>
      {/* 공식 스트립 — 전북은행 마크 + 서비스명 (데모 .bankrow) */}
      <header className="flex flex-none items-center gap-[7px] px-[22px] pb-2 pt-[6px]">
        <span aria-hidden="true" className="grid h-[18px] w-[18px] place-items-center rounded-[5px] bg-miri-primary-bank">
          <span className="grid h-[7px] w-[7px] place-items-center rounded-full bg-miri-on-dark">
            <span className="block h-[3px] w-[3px] rounded-full bg-miri-primary-bank" />
          </span>
        </span>
        <span className="text-xs font-bold text-miri-primary-bank" style={{ letterSpacing: '-0.01em' }}>
          전북은행 <span className="font-medium text-miri-muted">· MiRi</span>
        </span>
      </header>

      {/* 페이지 본문 — 내부 스크롤 */}
      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-[22px] pb-7 pt-[6px]">
        <Outlet />
      </main>

      {/* 미리 도우미 FAB → AI 도우미 시트 (현재 라우트에서 컨텍스트 파생) */}
      <FabAssistant onOpen={() => setAiOpen(true)} />
      <AiSheet open={aiOpen} onClose={() => setAiOpen(false)} context={contextFromPath(pathname)} />

      <BottomTabBar />

      {/* 인앱 가이드 투어(둘러보기) — Home 앱바의 ‹둘러보기› 버튼이 시작 신호를 보낸다.
          앱 셸(PhoneFrame) 안에 상주해 앱 내부에서만 보인다. */}
      <GuidedTour />
    </PhoneFrame>
  )
}
