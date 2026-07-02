import * as React from 'react'

/** 현재 뷰포트가 실기기 폭(≤480px)인지 — 동기 측정(첫 렌더 깜빡임 방지) */
function measureIsDevice(): boolean {
  if (typeof window === 'undefined') return false
  const vw = Math.min(
    document.documentElement.clientWidth || 1e9,
    window.innerWidth || 1e9,
    window.visualViewport?.width || 1e9,
  )
  return vw <= 480
}

/** 데스크톱 시연 상태바용 현재 시각 "H:MM" (iOS 스타일: 24h·시 앞자리 0 없음). 실기기에선 상태바 미렌더. */
function formatClock(): string {
  const d = new Date()
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * MIRI PhoneFrame — 두 가지 모드.
 *  - 실기기(뷰포트 폭 ≤480px): 고정 캔버스/스케일/가짜 상태바 없이 뷰포트를 꽉 채운다(h-dvh).
 *    → OS 진짜 상태바와 가짜 상태바가 겹치지 않고, 화면 높이가 제각각인 폰에서도 하단 탭바가 안 잘린다.
 *  - 데스크톱 시연(폭 >480px): 논리 402×874 고정 캔버스를 베젤·연출용 상태바와 함께 scale-to-fit.
 *    데모 HTML(#device fit 스크립트)과 동일한 transform 방식(top center 기준, 축소만).
 */
export default function PhoneFrame({ children }: { children: React.ReactNode }) {
  const deviceRef = React.useRef<HTMLDivElement>(null)
  const [isDevice, setIsDevice] = React.useState(measureIsDevice)
  // 데스크톱 시연 상태바 시계 — 실시간. 문자열(분 단위)이 바뀔 때만 setState가 실제 재렌더를 유발하므로
  // 10초 틱이어도 자식(앱 전체) 트리는 분당 1회만 재렌더된다.
  const [clock, setClock] = React.useState(formatClock)

  React.useEffect(() => {
    const tick = () => setClock(formatClock())
    tick()
    const id = window.setInterval(tick, 10_000)
    return () => window.clearInterval(id)
  }, [])

  React.useEffect(() => {
    const fit = () => {
      const d = deviceRef.current
      if (!d) return
      const vv = window.visualViewport
      const vw = Math.min(
        document.documentElement.clientWidth || 1e9,
        window.innerWidth || 1e9,
        vv?.width || 1e9,
      )
      const vh = Math.min(
        document.documentElement.clientHeight || 1e9,
        window.innerHeight || 1e9,
        vv?.height || 1e9,
      )
      if (vw > 5000 || vh > 5000) return // 아직 신뢰할 측정값이 없음
      const device = vw <= 480
      setIsDevice(device)
      if (device) {
        // 실기기: 고정 캔버스/스케일 없이 뷰포트를 꽉 채운다 — 이전 데스크톱 측정의 transform 제거
        d.style.transform = ''
        return
      }
      // 데스크톱 시연: 위·아래 여백을 조금 남겨 폰 전체(하단 CTA 포함)가 항상 보이게 축소
      const s = Math.min((vw - 24) / 402, (vh - 32) / 874, 1)
      if (s > 0) d.style.transform = `translateX(-50%) scale(${s})`
    }
    fit()
    window.addEventListener('resize', fit)
    window.visualViewport?.addEventListener('resize', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.visualViewport?.removeEventListener('resize', fit)
    }
  }, [])

  return (
    <div className="relative h-dvh w-full overflow-hidden" style={{ background: 'var(--miri-surface-cool)' }}>
      <div
        ref={deviceRef}
        className={
          isDevice
            ? 'mx-auto flex h-dvh w-full max-w-[402px] flex-col overflow-hidden bg-miri-surface'
            : 'absolute left-1/2 top-[18px] flex h-[874px] w-[402px] origin-top -translate-x-1/2 flex-col overflow-hidden rounded-[30px] bg-miri-surface'
        }
        style={isDevice ? undefined : { boxShadow: '0 0 0 1px var(--miri-hairline)' }}
      >
        {/* 상태바 — 데스크톱 시연 프레임 연출용(데모 HTML 재현).
            실기기에선 OS 진짜 상태바와 중복되므로 렌더하지 않는다. 스크린리더에는 항상 숨김. */}
        {!isDevice && (
          <div
            aria-hidden="true"
            className="flex h-11 flex-none items-center justify-between pl-[30px] pr-[26px] text-[15px] font-bold text-miri-ink"
            style={{ letterSpacing: '-0.01em' }}
          >
            <span className="tabular-nums">{clock}</span>
            <span className="flex items-center gap-[7px]">
              <svg width="18" height="11" viewBox="0 0 18 11" fill="currentColor">
                <rect x="0" y="7" width="3" height="4" rx="1" />
                <rect x="5" y="5" width="3" height="6" rx="1" />
                <rect x="10" y="2.5" width="3" height="8.5" rx="1" />
                <rect x="15" y="0" width="3" height="11" rx="1" />
              </svg>
              <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
                <path d="M8 12 .8 4.9a10.2 10.2 0 0 1 14.4 0L8 12Zm0-9.3a7.3 7.3 0 0 0-4.9 1.9l1.5 1.5A5.1 5.1 0 0 1 8 4.8c1.3 0 2.5.5 3.4 1.3l1.5-1.5A7.3 7.3 0 0 0 8 2.7Z" />
              </svg>
              <svg width="26" height="13" viewBox="0 0 26 13">
                <rect x="1" y="1" width="21" height="11" rx="3" fill="none" stroke="currentColor" strokeOpacity=".4" strokeWidth="1" />
                <rect x="3" y="3" width="17" height="7" rx="1.5" fill="currentColor" />
                <rect x="23.5" y="4.5" width="1.6" height="4" rx="0.8" fill="currentColor" fillOpacity=".5" />
              </svg>
            </span>
          </div>
        )}
        <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  )
}
