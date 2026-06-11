/* MIRI API 클라이언트 — 명세 기준 + 엔드포인트별 mock 폴백.
   - VITE_API_URL 미설정 또는 VITE_FORCE_MOCK=1 → 네트워크 호출 없이 mock.
   - 호출 실패·비 2xx·타임아웃(2.5s) → 해당 엔드포인트만 mock으로 폴백.
   시연은 백엔드 없이 100% 동작해야 한다 — tryApi는 절대 throw하지 않는다. */

const BASE = import.meta.env.VITE_API_URL ?? ''
const FORCE_MOCK = import.meta.env.VITE_FORCE_MOCK === '1'
const TIMEOUT_MS = 2500
/* LLM 백엔드 경로(진단·홈신호·부담줄이기·AI도우미)는 수 초~십수 초 걸린다. 2.5s로 끊으면
   매번 mock으로 폴백돼 '백엔드 연결'이 무의미해진다 → LLM 엔드포인트는 넉넉히 기다린다
   (백엔드 LLM 예산 20s + 여유). */
export const LLM_TIMEOUT_MS = 30000

export async function tryApi<T>(
  path: string,
  mock: () => T | Promise<T>,
  init?: RequestInit,
  timeoutMs: number = TIMEOUT_MS,
): Promise<T> {
  if (FORCE_MOCK || !BASE) return mock()
  try {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), timeoutMs)
    const res = await fetch(`${BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...init?.headers },
      signal: ctl.signal,
      ...init,
    })
    clearTimeout(timer)
    if (!res.ok) throw new Error(`API ${res.status}: ${path}`)
    return (await res.json()) as T
  } catch {
    return mock()
  }
}

/* mock 응답에 자연스러운 호흡을 주는 지연 (시연용) */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
