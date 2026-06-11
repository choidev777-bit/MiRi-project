import { useEffect, useState } from 'react'

/**
 * 비동기 데이터 패칭 훅 — 페이지를 mock 정적 import → 실API async 호출로 전환하는 공통 골격.
 * mock 모드(api 함수가 즉시 값/ null 반환)에서도 동일하게 동작한다(회귀 없음).
 *
 * loading은 "마지막으로 확정된 결과의 deps == 현재 deps" 비교로 파생한다 —
 * effect 본문에서 동기 setState를 하지 않으며(react-hooks/set-state-in-effect),
 * deps 변경으로 재조회하는 동안 이전 data를 유지해 스켈레톤 깜빡임을 막는다.
 */
interface Settled<T> {
  deps: unknown[]
  data: T | null
  error: Error | null
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [settled, setSettled] = useState<Settled<T> | null>(null)

  useEffect(() => {
    let alive = true
    fn().then(
      (d) => {
        if (alive) setSettled({ deps, data: d, error: null })
      },
      (e) => {
        if (alive) setSettled((prev) => ({ deps, data: prev?.data ?? null, error: e as Error }))
      },
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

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
