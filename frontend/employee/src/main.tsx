import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { isChunkLoadError, reloadOnceForChunkError } from './lib/chunkReload'

// version skew 완화: 사라진 해시 청크 로드 실패 시 안전하게 1회만 자동 새로고침(가드).
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnceForChunkError()) event.preventDefault() // 새로고침 예정이면 throw 억제
})
window.addEventListener('unhandledrejection', (event) => {
  if (isChunkLoadError(event.reason)) reloadOnceForChunkError()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
