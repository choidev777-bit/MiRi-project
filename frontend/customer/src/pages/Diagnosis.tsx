import { useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { getDiagnosis, getMe } from '@/api/customer'
import { SignalBadge } from '@/components/miri/SignalBadge'
import { EvidenceChip } from '@/components/miri/EvidenceChip'
import { Button } from '@/components/ui/button'
import PageLoader from '@/components/ui/PageLoader'
import Sales6Chart from '@/components/charts/Sales6Chart'
import { cn } from '@/lib/utils'

/* 동네 약도 더미 좌표 (데모 hoodMap() 이식 — 추상 시각화, ⬜DUMMY) */
const FOOT_DOTS: Array<[number, number]> = [
  [60, 40], [88, 52], [150, 30], [178, 48], [235, 40], [70, 160],
  [100, 150], [160, 150], [250, 120], [40, 100], [265, 165], [200, 95],
]
const COMP_DOTS: Array<[number, number]> = [[80, 95], [175, 75], [225, 150], [95, 55], [250, 85]]

/** 주변 상권 약도 — 추상 도로 + 유동인구 점(차트성 시각화) + 경쟁 점 + 내 매장 핑 */
function HoodMap() {
  return (
    <svg
      viewBox="0 0 300 188"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="주변 상권 약도 — 내 매장과 주변 같은 업종, 유동인구 밀집을 함께 표시"
      className="block h-auto w-full overflow-hidden rounded-md"
    >
      <rect width="300" height="188" fill="var(--miri-surface-cool)" />
      {/* 추상 도로 */}
      <path d="M-5 70 C 80 50, 150 95, 320 64" stroke="var(--miri-hairline-strong)" strokeWidth="12" fill="none" strokeLinecap="round" />
      <path d="M120 -5 C 110 70, 150 120, 135 200" stroke="var(--miri-hairline-strong)" strokeWidth="12" fill="none" strokeLinecap="round" />
      <path d="M210 -5 C 205 60, 230 130, 215 200" stroke="var(--miri-hairline)" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M-5 140 C 90 130, 200 160, 320 138" stroke="var(--miri-hairline)" strokeWidth="9" fill="none" strokeLinecap="round" />
      {/* 유동인구 밀집(가상) */}
      {FOOT_DOTS.map(([x, y], i) => (
        <circle key={`f-${x}-${y}`} cx={x} cy={y} r={3 + (i % 3)} fill="var(--miri-caution)" opacity="0.28" />
      ))}
      {/* 주변 같은 업종 */}
      {COMP_DOTS.map(([x, y]) => (
        <circle key={`c-${x}-${y}`} cx={x} cy={y} r="5" fill="var(--miri-surface)" stroke="var(--miri-on-dark-soft)" strokeWidth="2" />
      ))}
      {/* 내 매장 핑 */}
      <g>
        <circle cx="150" cy="100" r="17" fill="var(--miri-primary)" opacity="0.12" />
        <path
          d="M150 86 c-6.6 0-12 5.2-12 11.6 0 8.4 12 18.4 12 18.4 s12-10 12-18.4 c0-6.4-5.4-11.6-12-11.6 Z"
          fill="var(--miri-primary)"
        />
        <circle cx="150" cy="97.5" r="4.2" fill="var(--miri-surface)" />
        <text x="150" y="132" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--miri-primary-strong)">
          내 매장
        </text>
      </g>
    </svg>
  )
}

/**
 * 진단(가게 흐름 점검) — "분석"이 아니라 미리 컨설팅 리포트 경험.
 * 데모 screenDiagnosis와 동일 순서: 리포트 헤더 → 6개월 매출 추이 → 상권 약도
 * → 주변 비교 → 함께 살펴본 항목 → 왜 이렇게 봤는지 → 다음 단계.
 * 점수·등급 원값 비노출(데모 동일) — 상태는 점+라벨.
 */
export default function Diagnosis() {
  const navigate = useNavigate()
  const { data, loading } = useAsync(getDiagnosis)
  const { data: me } = useAsync(getMe)

  if (loading) return <PageLoader />
  if (!data) return null

  const badgeState = data.status === 'consult' ? 'risk' : data.status

  return (
    <div className="flex flex-col" style={{ gap: 'var(--space-mobile-gap)' }}>
      <header className="pt-1">
        <h1 className="miri-h1">가게 흐름 점검</h1>
        <div className="mt-[2px] text-[13px] text-miri-muted">
          {me ? `${me.store.name} · 이번 달 컨설팅 리포트` : '이번 달 컨설팅 리포트'}
        </div>
      </header>

      {/* 리포트 헤더 — 태그 + 상태 배지 + 리드/요약 (데모 .card.soft) */}
      <section>
        <div className="inline-flex items-center gap-[6px] text-[11.5px] font-bold tracking-[0.01em] text-miri-primary-bank">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 5h16M4 12h16M4 19h10" />
          </svg>
          미리 컨설팅 리포트 · 2026.06.11
        </div>
        <div className="mt-[10px] flex flex-wrap items-center gap-2">
          <SignalBadge state={badgeState} audience="customer" />
          <span className="text-[12.5px] text-miri-muted">{data.statusLine}</span>
        </div>
        <div className="mt-2 text-[19px] font-bold leading-[27px] tracking-[-0.01em] text-miri-ink" style={{ textWrap: 'pretty' }}>
          {data.lead}
        </div>
        <p className="mt-2 text-[14.5px] leading-[22px] text-miri-ink-soft" style={{ textWrap: 'pretty' }}>
          {data.summary}
        </p>
      </section>

      {/* 최근 6개월 매출 추이 */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-[18px]">
        <div className="mb-3 flex items-baseline justify-between gap-[10px]">
          <span className="text-[15px] font-bold tracking-[-0.01em] text-miri-ink">최근 6개월 매출 추이</span>
          <span className="whitespace-nowrap text-xs text-miri-muted">단위 · {data.salesUnit}</span>
        </div>
        <Sales6Chart data={data.sales6} />
      </section>

      {/* 주변 상권 한눈에 보기 */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-[18px]">
        <div className="mb-3 flex items-baseline justify-between gap-[10px]">
          <span className="text-[15px] font-bold tracking-[-0.01em] text-miri-ink">주변 상권 한눈에 보기</span>
          <span className="whitespace-nowrap text-xs text-miri-muted">{data.areaScope}</span>
        </div>
        <HoodMap />
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-[10px]">
          <span className="inline-flex items-center gap-[6px] text-xs text-miri-ink-soft">
            <i className="h-[10px] w-[10px] flex-none rounded-full bg-miri-primary" aria-hidden="true" />내 매장
          </span>
          <span className="inline-flex items-center gap-[6px] text-xs text-miri-ink-soft">
            <i className="h-[10px] w-[10px] flex-none rounded-full bg-miri-on-dark-soft" aria-hidden="true" />주변 같은 업종
          </span>
          <span className="inline-flex items-center gap-[6px] text-xs text-miri-ink-soft">
            <i className="h-[10px] w-[10px] flex-none rounded-full bg-miri-caution" aria-hidden="true" />유동인구 밀집
          </span>
        </div>
        <p className="mt-[10px] text-[12.5px] text-miri-muted" style={{ textWrap: 'pretty' }}>
          주변 한식 매장과 유동인구 흐름을 함께 본 거예요. 위치·시간대 강점을 살리는 데 참고돼요.
        </p>
      </section>

      {/* 주변과 비교하면 */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-[18px]">
        <div className="mb-[10px] flex items-baseline justify-between gap-[10px]">
          <span className="text-[15px] font-bold tracking-[-0.01em] text-miri-ink">주변과 비교하면</span>
          <span className="whitespace-nowrap text-xs text-miri-muted">내 매장 vs 주변 평균</span>
        </div>
        <div className="grid grid-cols-[1fr_64px_64px] items-center gap-2 pb-[6px]">
          <span aria-hidden="true" />
          <span className="text-right text-xs font-semibold text-miri-primary-strong">내 매장</span>
          <span className="text-right text-xs font-semibold text-miri-muted">주변 평균</span>
        </div>
        {data.areaCompare.map((c, i) => (
          <div key={c.k} className="grid grid-cols-[1fr_64px_64px] items-baseline gap-x-2">
            <span className="text-[14.5px] font-semibold text-miri-ink">{c.k}</span>
            <span className="text-right text-base font-bold tabular-nums text-miri-primary-strong">{c.mine}</span>
            <span className="text-right text-base font-bold tabular-nums text-miri-ink-soft">{c.area}</span>
            <span
              className={cn(
                'col-span-3 pt-[2px] text-[12.5px] text-miri-muted',
                i < data.areaCompare.length - 1 && 'mb-[8px] border-b border-miri-hairline pb-[8px]',
              )}
            >
              {c.note}
            </span>
          </div>
        ))}
      </section>

      {/* 함께 살펴본 항목 — 4축, 상태는 점+라벨(건강도 원값 비노출, 데모 동일) */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-[18px]">
        <div className="mb-1 text-[15px] font-bold tracking-[-0.01em] text-miri-ink">함께 살펴본 항목</div>
        <div className="flex flex-col">
          {data.assess.map((a, i) => (
            <div
              key={a.key}
              className={cn(
                'grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-[13px]',
                i < data.assess.length - 1 && 'border-b border-miri-hairline',
                i === data.assess.length - 1 && 'pb-0',
              )}
            >
              <div className="text-[15px] font-bold text-miri-ink">{a.name}</div>
              <SignalBadge state={a.state} audience="customer" size="sm" />
              <div className="col-span-2 text-[13px] leading-[19px] text-miri-ink-soft" style={{ textWrap: 'pretty' }}>
                {a.desc}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 왜 이렇게 봤는지 — 근거 카드 + 근거/분석 범위 칩 */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-[18px]">
        <div className="mb-3 text-[13px] font-bold text-miri-ink">왜 이렇게 봤는지</div>
        <div className="flex flex-col">
          {data.why.map((w, i) => (
            <div key={w.tag} className={cn('flex items-baseline gap-3 py-3', i === 0 ? 'pt-0' : 'border-t border-miri-hairline')}>
              <span className="w-[52px] flex-none text-xs font-bold tracking-[-0.01em] text-miri-primary">{w.tag}</span>
              <div className="min-w-0">
                <div className="text-[15px] font-bold leading-[21px] tracking-[-0.02em] text-miri-ink">{w.lead}</div>
                <div className="mt-[3px] text-[13px] leading-[19px] text-miri-muted" style={{ textWrap: 'pretty' }}>
                  {w.detail}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-[6px] border-t border-miri-hairline pt-[13px]">
          <EvidenceChip kind="evidence">{data.whyFoot.evidence}</EvidenceChip>
          <EvidenceChip kind="consent">{data.whyFoot.scope}</EvidenceChip>
        </div>
      </section>

      {/* 다음 단계 (데모 .infobox) */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-4">
        <div className="mb-[6px] text-[13px] font-bold text-miri-primary-strong">다음 단계</div>
        <p className="text-[14.5px] leading-[22px] text-miri-ink-soft" style={{ textWrap: 'pretty' }}>
          대출보다 먼저 부담을 줄이는 방법을 함께 확인해요. 전북은행 담당자와 사장님 상황에 맞춰 상담할 수 있어요.
        </p>
      </section>

      <Button fullWidth onClick={() => navigate('/support')}>
        부담 줄이는 방법 보기
      </Button>
      <Button variant="secondary" fullWidth className="-mt-1" onClick={() => navigate('/consult')}>
        상담으로 확인
      </Button>
      <p className="miri-caption pb-1 text-center" style={{ fontSize: '12.5px' }}>
        실제 지원 가능 여부는 상담을 통해 함께 확인해요
      </p>
    </div>
  )
}
