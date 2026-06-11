import { lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AppShell from '@/components/layout/AppShell'

const Care = lazy(() => import('@/pages/Care')) // 고객 케어 홈
const Prep = lazy(() => import('@/pages/Prep')) // 상담 준비
const Record = lazy(() => import('@/pages/Record')) // 상담 기록
const Verification = lazy(() => import('@/pages/Verification')) // 케어 성과

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/care" element={<Care />} />
          <Route path="/prep" element={<Prep />} />
          <Route path="/record" element={<Record />} />
          <Route path="/record/:id" element={<Record />} />
          <Route path="/verification" element={<Verification />} />
        </Route>

        <Route path="/" element={<Navigate to="/care" replace />} />
        <Route path="*" element={<Navigate to="/care" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
