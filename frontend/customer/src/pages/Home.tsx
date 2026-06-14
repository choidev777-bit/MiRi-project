import { useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { getMe, getHomeSignal } from '@/api/customer'
import { HOME_SUMMARY } from '@/mock/fixtures'
import { EvidenceChip } from '@/components/miri/EvidenceChip'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import SignalSheet from '@/components/sheets/SignalSheet'

const fmt = (n: number) => n.toLocaleString('ko-KR')

/** 시간대별 인사 (데모 greeting() 동일) */
function greeting() {
  const h = new Date().getHours()
  if (h < 6) return '편안한 밤 보내세요'
  if (h < 11) return '좋은 아침이에요'
  if (h < 17) return '안녕하세요'
  if (h < 21) return '오늘도 고생 많으셨어요'
  return '편안한 저녁 보내세요'
}

/** 카드 전체 탭 + 키보드(Enter/Space) 접근 */
function pressable(fn: () => void) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    onClick: fn,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        fn()
      }
    },
  }
}

/**
 * 홈 — 데모 screenHome과 동일 흐름:
 * 인사 → 오늘 매출(히어로, 탭→진단) → 방금 들어온 결제 → 이번 주 빛난 점
 * → 미리 챙기면 좋은 점(탭→시그널 시트) → 직원 검토 안내.
 * SYS-03: 점수·등급·경고 어휘 없음 — 해요체 코칭 톤.
 */
export default function Home() {
  const navigate = useNavigate()
  const [sheetOpen, setSheetOpen] = useState(false)
  const { data: me } = useAsync(getMe)
  const { data: signal } = useAsync(getHomeSignal)
  const { todaySales, payFeed, goodNews } = HOME_SUMMARY

  const sparkMax = Math.max(...todaySales.spark, 1)
  const avgTicketMan = (todaySales.avgTicket / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })

  return (
    <div className="flex flex-col gap-[13px]">
      {/* 인사말 — 시간대별 + 사장님명 (데모 .home-appbar .titlerow) */}
      <header className="relative pt-1">
        {/* 둘러보기 — 가이드 투어 시작(데모 .appbar .tourlink, 우상단 눈 아이콘).
            GuidedTour는 CustomerLayout에 상주하므로 커스텀 이벤트로 시작 신호를 보낸다. */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('miri:tour-start'))}
          aria-label="앱 둘러보기"
          className="miri-focusable absolute right-0 top-1 inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-[9px] px-[9px] text-[12px] font-semibold text-miri-primary active:bg-miri-surface-cool"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          둘러보기
        </button>
        <div className="text-[14px] font-bold text-miri-primary">{greeting()}</div>
        <h1 className="miri-h1 mt-[2px]">{me ? `${me.store.owner} 사장님` : '사장님'}</h1>
        <div className="mt-[3px] text-[13px] text-miri-muted">오늘 가게 흐름, MiRi가 함께 보고 있어요</div>
      </header>

      {/* 1) 오늘 매출 — 히어로. 탭하면 진단으로 (데모 .todaysale) */}
      <section
        {...pressable(() => navigate('/diagnosis'))}
        data-tour="today-sales"
        aria-label="오늘 매출 — 자세한 가게 흐름 점검 보기"
        className="miri-focusable cursor-pointer rounded-xl border border-miri-hairline bg-miri-surface px-[18px] pb-[15px] pt-[17px] active:bg-miri-surface-cool"
      >
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-bold text-miri-ink-soft">오늘 매출</span>
          <span className="inline-flex items-center gap-[6px] text-[12.5px] font-bold text-miri-safe-text">
            <span aria-hidden="true" className="h-[7px] w-[7px] animate-pulse rounded-full bg-miri-safe" />
            실시간
          </span>
        </div>
        <div className="miri-number-lg mt-[9px] leading-none tracking-[-0.035em]">
          {fmt(todaySales.amount)}
          <span className="ml-px text-[18px] font-bold">원</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-[9px]">
          <span className="inline-flex items-center gap-1 text-[14px] font-extrabold tracking-[-0.01em] text-miri-safe-text">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 14l6-6 6 6" />
            </svg>
            어제 이맘때보다 {todaySales.vsYesterdayPct}%
          </span>
          <span className="text-[12.5px] text-miri-muted">
            결제 {todaySales.count}건 · 객단가 {avgTicketMan}만원
          </span>
        </div>
        {/* 7일 스파크 막대 — 채움은 차트 전용 soft 허용, 오늘은 primary */}
        <div className="mt-[15px]" aria-hidden="true">
          <div className="flex h-[38px] items-end gap-[6px]">
            {todaySales.spark.map((v, i) => (
              <span
                key={i}
                className="min-h-1 flex-1 rounded-t-[3px]"
                style={{
                  height: `${Math.round((v / sparkMax) * 100)}%`,
                  background: i === todaySales.spark.length - 1 ? 'var(--miri-primary)' : 'var(--miri-soft)',
                }}
              />
            ))}
          </div>
          <div className="mt-[6px] text-[11px] text-miri-muted">최근 7일</div>
        </div>
      </section>

      {/* 2) 방금 들어온 결제 — 시각·카드사·금액 4행 (데모 .payfeed) */}
      <section data-tour="pay-feed" className="rounded-xl border border-miri-hairline bg-miri-surface px-4 pb-[10px] pt-1">
        <div className="flex items-center justify-between px-[2px] pb-[10px] pt-[15px]">
          <span className="text-[15px] font-bold tracking-[-0.01em] text-miri-ink">방금 들어온 결제</span>
          <button
            type="button"
            className="miri-focusable inline-flex cursor-pointer items-center gap-px text-[12.5px] font-semibold text-miri-muted"
            // TODO: 실제 카드 전체 내역 화면 연결 예정 — 진단(가게 흐름 점검)과 무관하므로 현재는 동작 없음
            onClick={() => {}}
          >
            전체 내역<span className="text-[15px]">›</span>
          </button>
        </div>
        {payFeed.map((p) => (
          <div key={`${p.time}-${p.card}`} className="flex items-center gap-[13px] border-t border-miri-hairline px-[2px] py-3">
            {/* 카드사 식별 아바타 — 색은 외부 브랜드 식별 데이터(fixtures), DS 신호색 아님 */}
            <span
              aria-hidden="true"
              className="grid h-10 w-10 flex-none place-items-center rounded-xl text-[12.5px] font-bold tracking-[-0.02em] text-miri-on-dark"
              style={{ background: p.brandColor }}
            >
              {p.brandShort}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <span className="text-[15px] font-bold tracking-[-0.01em] text-miri-ink">{p.card}</span>
              <span className={cn('text-xs tabular-nums', p.fresh ? 'font-semibold text-miri-primary' : 'text-miri-muted')}>
                {p.time} · {p.rel}
              </span>
            </span>
            <span className="whitespace-nowrap text-base font-extrabold tabular-nums tracking-[-0.02em] text-miri-ink">
              +{fmt(p.amount)}
              <span className="ml-[2px] text-[12.5px] font-semibold text-miri-muted">원</span>
            </span>
          </div>
        ))}
      </section>

      {/* 3) 이번 주 이런 점이 빛났어요 — 강점 3행 (데모 .goodnews) */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface px-4 pb-2 pt-[15px]">
        <div className="mb-[6px] flex items-center gap-[9px]">
          <span className="flex flex-none items-center text-miri-safe-text" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 17l6-6 4 4 8-8" />
              <path d="M21 7v5M21 7h-5" />
            </svg>
          </span>
          <span className="text-[14.5px] font-bold text-miri-ink">사장님, 이번 주 이런 점이 빛났어요</span>
        </div>
        {goodNews.map((g) => (
          <div key={g.k} className="flex items-center gap-[11px] border-b border-miri-hairline py-[11px] last:border-b-0">
            <span className="flex flex-none items-center justify-center text-miri-safe-text" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.4 4.4L19 7" />
              </svg>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-px">
              <span className="text-sm font-semibold text-miri-ink">{g.k}</span>
              <span className="text-xs text-miri-muted">{g.desc}</span>
            </span>
            <span className="text-[15px] font-extrabold tracking-[-0.01em] text-miri-safe-text">{g.v}</span>
          </div>
        ))}
      </section>

      {/* 4) 미리 챙기면 좋은 점 — 도움 신호. 탭하면 시그널 시트 (데모 .headsup, 틴트 금지로 플랫 카드) */}
      {signal && (
        <section
          {...pressable(() => setSheetOpen(true))}
          aria-label={`${signal.headsup.label} — 자세히 보기`}
          className="miri-focusable cursor-pointer rounded-xl border border-miri-hairline bg-miri-surface p-4 active:bg-miri-surface-cool"
        >
          <div className="mb-[9px] flex items-center gap-2">
            <span
              aria-hidden="true"
              className="grid h-6 w-6 flex-none place-items-center rounded-full border border-miri-hairline text-miri-primary"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 8v5" />
                <circle cx="12" cy="16.5" r=".4" fill="currentColor" />
                <path d="M3.5 12a8.5 8.5 0 1 1 17 0 8.5 8.5 0 0 1-17 0Z" />
              </svg>
            </span>
            <span className="min-w-0 truncate text-[13px] font-bold text-miri-primary-bank">{signal.headsup.label}</span>
            <EvidenceChip kind="updated" style={{ marginLeft: 'auto' }}>
              {signal.headsup.updatedAt}
            </EvidenceChip>
          </div>
          <div className="text-base font-bold leading-[23px] tracking-[-0.01em] text-miri-ink" style={{ textWrap: 'pretty' }}>
            {signal.headsup.title}
          </div>
          <div className="mt-[5px] text-[13.5px] leading-5 text-miri-ink-soft" style={{ textWrap: 'pretty' }}>
            {signal.headsup.desc}
          </div>
          <div className="mt-[14px] flex items-center gap-2">
            <Button
              variant="primary"
              size="md"
              className="h-11 flex-1"
              onClick={(e) => {
                e.stopPropagation()
                navigate('/support')
              }}
            >
              부담 줄이는 방법 보기
            </Button>
            <button
              type="button"
              className="miri-focusable flex-none cursor-pointer whitespace-nowrap rounded-md px-3 py-2 text-sm font-bold text-miri-primary"
              onClick={(e) => {
                e.stopPropagation()
                navigate('/consult')
              }}
            >
              상담 연결
            </button>
          </div>
        </section>
      )}

      <p className="miri-caption pb-1 text-center" style={{ fontSize: '12.5px' }}>
        전북은행 직원 검토를 거쳐 도움을 안내해요
      </p>

      {/* 시그널 BottomSheet — Esc/스크림/핸들 닫기, CTA → 상담 */}
      <SignalSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </div>
  )
}
