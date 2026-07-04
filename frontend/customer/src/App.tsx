import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import CustomerLayout from '@/components/layout/CustomerLayout'
import PhoneFrame from '@/components/layout/PhoneFrame'
import PageLoader from '@/components/ui/PageLoader'
import ChunkErrorBoundary from '@/components/ChunkErrorBoundary'
import UpdateBanner from '@/components/UpdateBanner'

// 라우트 레벨 코드 스플리팅 — Recharts 포함 페이지가 별도 청크로 분리됨
const Onboarding = lazy(() => import('@/pages/Onboarding'))
const Home = lazy(() => import('@/pages/Home'))
const Diagnosis = lazy(() => import('@/pages/Diagnosis'))
const Support = lazy(() => import('@/pages/Support'))
const Consult = lazy(() => import('@/pages/Consult'))
const Complete = lazy(() => import('@/pages/Complete'))
const Info = lazy(() => import('@/pages/Info'))
const ConsentDetail = lazy(() => import('@/pages/ConsentDetail'))

/** 온보딩 완료 여부에 따라 시작 화면 분기 */
function RootRedirect() {
  const onboarded = localStorage.getItem('miri_onboarded')
  return <Navigate to={onboarded ? '/home' : '/onboarding'} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <UpdateBanner />
      <ChunkErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* 온보딩 — 탭바 없음, PhoneFrame만 */}
          <Route
            path="/onboarding"
            element={
              <PhoneFrame>
                <Onboarding />
              </PhoneFrame>
            }
          />

          {/* 하단 탭 셸 — 탭 4개 + 스택 푸시 화면(탭 유지) */}
          <Route element={<CustomerLayout />}>
            <Route path="/home" element={<Home />} />
            <Route path="/diagnosis" element={<Diagnosis />} />
            <Route path="/support" element={<Support />} />
            <Route path="/info" element={<Info />} />
            {/* 스택 푸시 — 상담 탭 활성 유지 */}
            <Route path="/consult" element={<Consult />} />
            <Route path="/complete" element={<Complete />} />
            {/* 스택 푸시 — 내정보 탭 활성 유지 */}
            <Route path="/info/consent" element={<ConsentDetail />} />
          </Route>

          <Route path="/" element={<RootRedirect />} />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </Suspense>
      </ChunkErrorBoundary>
    </BrowserRouter>
  )
}
