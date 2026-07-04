import { useEffect, useState } from 'react'

/**
 * 배포 버전을 주기적으로(≈60초 + 탭 재포커스) 확인해, 실행 중인 번들과 서버의 최신
 * 버전이 다르면 "새 버전이 있습니다" 배너를 띄운다(version skew 사전 안내).
 * 비교: 빌드 시점 __APP_VERSION__(Vercel commit SHA) vs /version.json.
 * dev/미설정('dev')이면 비활성.
 */
export default function UpdateBanner() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const current = __APP_VERSION__
    if (!current || current === 'dev') return // 로컬/미설정 — 배너 끔

    let stopped = false
    const check = async () => {
      if (stopped) return
      try {
        const res = await fetch(`/version.json?ts=${Date.now()}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = (await res.json()) as { version?: string }
        if (!stopped && data.version && data.version !== current) setShow(true)
      } catch {
        // 네트워크/오프라인 — 조용히 무시
      }
    }

    const id = window.setInterval(check, 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    void check() // 최초 1회

    return () => {
      stopped = true
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  if (!show) return null

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[2000] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-miri-primary px-4 py-2 text-center text-[13px] font-semibold text-miri-on-dark"
    >
      <span>새 버전이 있습니다. 새로고침하세요.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="miri-focusable rounded-sm bg-miri-on-dark px-3 py-1 text-[12.5px] font-bold text-miri-primary"
      >
        새로고침
      </button>
    </div>
  )
}
