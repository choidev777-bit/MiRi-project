import { useEffect, useState } from 'react'

/**
 * 비동기 데이터 패칭 훅 — 페이지를 mock 정적 import → 실API async 호출로 전환하는 공통 골격.
 * mock 모드(api 함수가 즉시 값/ null 반환)에서도 동일하게 동작한다(회귀 없음).
 *
 * loading은 "마지막으로 확정된 결과의 deps == 현재 deps" 비교로 파생한다 —
 * effect 본문에서 동기 setState를 하지 않으며(react-hooks/set-state-in-effect),
 * deps 변경으로 재조회하는 동안 이전 data를 유지해 스켈레톤 깜빡임을 막는다.
 *
 * pollMs를 주면 같은 deps로 주기적으로 조용히 재조회한다(로딩 토글 없이 data만 갱신) —
 * 직원이 '상담 완료' 처리하면 고객 상담내역이 새로고침 없이 반영되게 하는 용도.
 */
interface Settled<T> {
  deps: unknown[]
  data: T | null
  error: Error | null
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = [], pollMs?: number) {
  const [settled, setSettled] = useState<Settled<T> | null>(null)

  useEffect(() => {
    let alive = true
    const run = () =>
      fn().then(
        (d) => {
          if (alive) setSettled({ deps, data: d, error: null })
        },
        (e) => {
          if (alive) setSettled((prev) => ({ deps, data: prev?.data ?? null, error: e as Error }))
        },
      )
    run()
    // pollMs가 있으면 같은 deps로 조용히 재조회 — settled.deps를 그대로 유지하므로 loading은 안 바뀐다.
    const id = pollMs ? window.setInterval(run, pollMs) : undefined
    return () => {
      alive = false
      if (id !== undefined) window.clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, pollMs])

  const fresh =
    settled !== null &&
    settled.deps.length === deps.length &&
    settled.deps.every((v, i) => Object.is(v, deps[i]))

  return {
    data: settled?.data ?? null,
    loading: !fresh,
    error: fresh && settled ? settled.error : null,
  }
}
