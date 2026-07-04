/**
 * version skew 완화 유틸 — 옛 배포의 코드가 지금은 사라진 해시 청크를 lazy-load
 * 하려다 실패하는 상황을 감지하고, 세션당 안전하게 1회만 자동 새로고침한다.
 * (무한 리로드 루프 방지가 최우선.)
 */

const RELOAD_KEY = 'miri:chunkReloadAt'
const RELOAD_WINDOW_MS = 10_000

/** dynamic import / chunk 로드 실패 에러인지 판별(브라우저별 메시지 편차 포함). */
export function isChunkLoadError(err: unknown): boolean {
  if (!err) return false
  const msg =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? `${err.name} ${err.message}`
        : String((err as { message?: unknown })?.message ?? err)
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|dynamically imported module|ChunkLoadError|Loading chunk [\w-]+ failed/i.test(
    msg,
  )
}

/**
 * 청크 실패 시 최대 1회만 새로고침한다. 최근 RELOAD_WINDOW_MS 안에 이미 새로고침했으면
 * 다시 하지 않는다(무한 리로드 루프 차단). 실제로 새로고침을 실행하면 true, 억제하면 false.
 */
export function reloadOnceForChunkError(): boolean {
  let last = 0
  try {
    last = Number(sessionStorage.getItem(RELOAD_KEY) || 0)
  } catch {
    // sessionStorage 접근 불가 — 아래에서 방어적으로 처리
  }
  const now = Date.now()
  if (last && now - last < RELOAD_WINDOW_MS) return false // 방금 새로고침함 → 루프 방지
  try {
    sessionStorage.setItem(RELOAD_KEY, String(now))
  } catch {
    // 저장 불가 시 재방문에도 무한 리로드 위험 → 새로고침 포기(폴백 UI로)
    return false
  }
  window.location.reload()
  return true
}
