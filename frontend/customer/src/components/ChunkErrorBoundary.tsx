import { Component, type ReactNode } from 'react'
import PageLoader from '@/components/ui/PageLoader'
import { isChunkLoadError, reloadOnceForChunkError } from '@/lib/chunkReload'

type Phase = 'ok' | 'pending' | 'reloading' | 'fallback'
interface Props {
  children: ReactNode
}
interface State {
  phase: Phase
}

/**
 * lazy 라우트 청크 로드 실패(version skew) 시 흰 화면 대신:
 *  - 1회 자동 새로고침(가드) → 그동안 로더 표시
 *  - 재시도 억제(2회차)·비청크 에러 → 복구 폴백 카드 표시
 * 정상 렌더/라우팅은 그대로 통과시키고 에러 복구 경로만 추가한다.
 */
export default class ChunkErrorBoundary extends Component<Props, State> {
  state: State = { phase: 'ok' }

  static getDerivedStateFromError(): State {
    return { phase: 'pending' } // 판정 전 순간 — componentDidCatch가 확정
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error)) {
      this.setState({ phase: reloadOnceForChunkError() ? 'reloading' : 'fallback' })
    } else {
      this.setState({ phase: 'fallback' })
    }
  }

  render() {
    const { phase } = this.state
    if (phase === 'pending' || phase === 'reloading') return <PageLoader />
    if (phase === 'fallback') {
      return (
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-[14px] font-semibold text-miri-ink">화면을 불러오지 못했어요</p>
          <p className="text-[12.5px] text-miri-muted">새 버전이 배포되었을 수 있어요. 새로고침하면 정상화됩니다.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="miri-focusable rounded-md bg-miri-primary px-4 py-2 text-[13px] font-semibold text-miri-on-dark"
          >
            새로고침
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
