import { useEffect, useMemo, useRef, useState } from 'react'
import { getVerification } from '@/api/staff'
import { useAsync } from '@/hooks/useAsync'
import type { CareResult, Grade, VerificationRow } from '@/api/types'
import { ESCALATION, GRADE_META, RESULT_META } from '@/lib/labels'
import { gradeOf } from '@/mock/careData'
import KpiCard from '@/components/miri/KpiCard'
import Delta from '@/components/miri/Delta'
import SignalDot from '@/components/miri/SignalDot'
import DataTable from '@/components/forms/DataTable'
import type { DataTableColumn } from '@/components/forms/DataTable'
import EvidenceChip from '@/components/miri/EvidenceChip'
import PageLoader from '@/components/ui/PageLoader'
import { Button } from '@/components/ui/button'

/**
 * 케어 성과 · 사후관리 (/verification) — 데모 verification.app.js 재현.
 * 개입 전후 위험점수 비교(KPI · 필터 · 정렬 표) + 미개선 케이스 에스컬레이션
 * (재상담/대면/채무조정/재기지원 — 로컬 낙관 표시, 직원 확인 후 진행 HITL 톤)
 * + 모델 성능(AUC·정밀도·재현율).
 */

type ResultFilter = 'all' | CareResult
type GradeFilter = 'all' | Grade
type SortState = { key: string; dir: 'asc' | 'desc' }

const RESULT_FILTERS: Array<[ResultFilter, string]> = [
  ['all', '전체'],
  ['better', RESULT_META.better.label],
  ['progress', RESULT_META.progress.label],
  ['worse', RESULT_META.worse.label],
]

const GRADE_FILTERS: Array<[GradeFilter, string]> = [
  ['all', '전등급'],
  ['D', 'D'],
  ['C', 'C'],
  ['B', 'B'],
  ['A', 'A'],
]

/** 세그먼트 필터 — 클라이언트 필터 (배경 채움 없는 중립 컨테이너) */
function FilterGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<[T, string]>
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-0.5 rounded-lg border border-miri-hairline bg-miri-surface-cool p-0.5">
      {options.map(([v, l]) => {
        const on = value === v
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(v)}
            className={
              'miri-focusable rounded-[7px] px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ' +
              (on ? 'bg-miri-surface text-miri-primary-action' : 'text-miri-ink-soft hover:text-miri-primary-action')
            }
            style={on ? { boxShadow: '0 0 0 1px var(--miri-hairline-strong)' } : undefined}
          >
            {l}
          </button>
        )
      })}
    </div>
  )
}

/** 점수 셀 — 등급 톤 점 + tabular 숫자 */
function ScoreCell({ value }: { value: number }) {
  const meta = GRADE_META[gradeOf(value)]
  return (
    <span className="inline-flex items-center gap-1.5 text-[15px] font-bold text-miri-ink-soft tabular-nums">
      <i aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: meta.color }} />
      {value}
    </span>
  )
}

/** 결과 셀 — 점 + 라벨 (틴트 금지 규칙) */
function ResultCell({ result }: { result: CareResult }) {
  const rm = RESULT_META[result]
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap"
      style={{ color: `var(--miri-grade-${rm.tone}-text)` }}
    >
      <i aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: `var(--miri-grade-${rm.tone})` }} />
      {rm.label}
    </span>
  )
}

export default function Verification() {
  const [retry, setRetry] = useState(0)
  const { data, loading } = useAsync(() => getVerification(), [retry])

  const [resFilter, setResFilter] = useState<ResultFilter>('all')
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all')
  const [sort, setSort] = useState<SortState>({ key: 'change', dir: 'asc' })
  const [esc, setEsc] = useState<Record<string, string>>({})
  const [toast, setToast] = useState<{ msg: string; on: boolean }>({ msg: '', on: false })
  const toastTimer = useRef<number | null>(null)

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
  }, [])

  const showToast = (msg: string) => {
    setToast({ msg, on: true })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast((t) => ({ ...t, on: false })), 2400)
  }

  const assign = (borrowerId: string, key: string, title: string) => {
    setEsc((s) => ({ ...s, [borrowerId]: key }))
    showToast(`${title} 조치로 배정했어요 · 배정은 직원 확인 후 진행됩니다`)
  }

  const onSort = (key: string) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }

  const shown = useMemo(() => {
    if (!data) return []
    const sortVal = (r: VerificationRow): number | string => {
      switch (sort.key) {
        case 'cust':
          return r.name
        case 'before':
          return r.before
        case 'after':
          return r.after
        default:
          return r.after - r.before
      }
    }
    const rows = data.rows.filter(
      (r) => (resFilter === 'all' || r.result === resFilter) && (gradeFilter === 'all' || r.grade === gradeFilter)
    )
    return [...rows].sort((a, b) => {
      const va = sortVal(a)
      const vb = sortVal(b)
      const cmp = typeof va === 'string' ? String(va).localeCompare(String(vb), 'ko') : Number(va) - Number(vb)
      return sort.dir === 'asc' ? cmp : -cmp
    })
  }, [data, resFilter, gradeFilter, sort])

  const escTitle = (key: string) => ESCALATION.find((e) => e.key === key)?.title ?? key

  const columns: Array<DataTableColumn<VerificationRow>> = [
    {
      key: 'cust',
      label: '고객 · 등급',
      sortable: true,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <SignalDot grade={r.grade} />
          <span className="truncate text-sm font-bold text-miri-ink">{r.name}</span>
        </span>
      ),
    },
    { key: 'before', label: '개입 전', align: 'center', sortable: true, render: (r) => <ScoreCell value={r.before} /> },
    { key: 'after', label: '현재', align: 'center', sortable: true, render: (r) => <ScoreCell value={r.after} /> },
    {
      key: 'change',
      label: '변화',
      align: 'center',
      sortable: true,
      render: (r) => <Delta value={r.after - r.before} size={13.5} />,
    },
    { key: 'result', label: '결과', align: 'center', render: (r) => <ResultCell result={r.result} /> },
    {
      key: 'next',
      label: '다음 조치',
      render: (r) =>
        esc[r.borrowerId] ? (
          <span className="text-xs font-semibold whitespace-nowrap text-miri-primary-action">
            → {escTitle(esc[r.borrowerId])} 배정됨
          </span>
        ) : (
          <span className="text-xs whitespace-nowrap text-miri-muted">{r.next}</span>
        ),
    },
  ]

  const worseRows = data?.rows.filter((r) => r.result === 'worse') ?? []
  const pct = data ? Math.round((data.kpi.better / data.kpi.intervened) * 100) : 0

  return (
    <section className="flex flex-col gap-5">
      <header>
        <h1 className="miri-h1">케어 성과 · 사후관리</h1>
        <p className="miri-body-sm mt-1">
          케어 액션이 실제로 위험을 낮췄는지 전후로 확인하고, 개선되지 않은 케이스는 다음 조치로 연계합니다. 모델 성능도
          함께 점검합니다.
        </p>
      </header>

      {loading ? (
        <PageLoader />
      ) : !data ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-miri-hairline bg-miri-surface px-6 py-12 text-center">
          <p className="text-[13.5px] font-semibold text-miri-ink">성과 데이터를 불러오지 못했어요</p>
          <Button variant="secondary" size="sm" onClick={() => setRetry((r) => r + 1)}>
            다시 시도
          </Button>
        </div>
      ) : (
        <>
          {/* KPI 요약 — RESULT_META 라벨 */}
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6" data-tour="verify-kpi">
            <KpiCard label="개입 케이스" value={data.kpi.intervened} unit="건" meta="최근 90일" />
            <KpiCard
              label={RESULT_META.better.label}
              value={data.kpi.better}
              unit="건"
              valueTone="up"
              meta={`${pct}% 개선`}
              metaTone="up"
            />
            <KpiCard label={RESULT_META.progress.label} value={data.kpi.progress} unit="건" meta="상담 진행 단계" />
            <KpiCard label={RESULT_META.worse.label} value={data.kpi.worse} unit="건" valueTone="down" meta="에스컬레이션 대상" />
            <KpiCard
              label="평균 위험점수 변화"
              value={`${data.kpi.avgChange > 0 ? '+' : ''}${data.kpi.avgChange}`}
              valueTone={data.kpi.avgChange > 0 ? 'down' : data.kpi.avgChange < 0 ? 'up' : 'neutral'}
              meta="개입 전 대비 · 음수면 개선"
            />
            <KpiCard label="모델 AUC" value={data.kpi.auc.toFixed(2)} meta="조기경보 판별력" />
          </div>

          <div className="grid items-start gap-5 xl:grid-cols-[1fr_322px]">
            {/* 비교 표 — 케이스별 전후 위험점수 */}
            <section className="rounded-md border border-miri-hairline bg-miri-surface p-5">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3.5">
                <h2 className="text-[15px] font-bold text-miri-ink">
                  케이스별 전후 위험점수{' '}
                  <span className="ml-1 text-xs font-semibold text-miri-muted">{shown.length}건 · 대표 샘플</span>
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  <FilterGroup label="결과 필터" value={resFilter} options={RESULT_FILTERS} onChange={setResFilter} />
                  <FilterGroup label="등급 필터" value={gradeFilter} options={GRADE_FILTERS} onChange={setGradeFilter} />
                </div>
              </div>
              <DataTable<VerificationRow>
                columns={columns}
                rows={shown}
                getRowId={(r) => r.borrowerId}
                sort={sort}
                onSort={onSort}
                emptyText="해당 조건의 케이스가 없어요."
              />
            </section>

            {/* 우측 — 에스컬레이션 · 단계 · 모델 성능 */}
            <aside className="flex flex-col gap-3.5 xl:sticky xl:top-5">
              <section className="rounded-md border border-miri-hairline bg-miri-surface p-5">
                <h2 className="text-[15px] font-bold text-miri-ink">미개선 케이스 에스컬레이션</h2>
                <p className="mt-1.5 mb-2 text-[12.5px] leading-[18px] text-miri-muted">
                  {worseRows.length}건이 개입 후에도 위험이 낮아지지 않았어요. 다음 단계로 연계하세요.
                </p>
                {worseRows.map((r) => (
                  <div key={r.borrowerId} className="border-t border-miri-hairline py-3 first:border-t-0">
                    <div className="mb-2.5 flex items-baseline justify-between gap-2.5">
                      <span className="text-[13.5px] font-bold text-miri-ink">{r.name}</span>
                      <span
                        className="text-[11.5px] font-semibold whitespace-nowrap tabular-nums"
                        style={{ color: 'var(--miri-grade-d-text)' }}
                      >
                        개입 전 {r.before} → 현재 {r.after}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ESCALATION.map((e) => {
                        const on = esc[r.borrowerId] === e.key
                        return (
                          <button
                            key={e.key}
                            type="button"
                            aria-pressed={on}
                            onClick={() => assign(r.borrowerId, e.key, e.title)}
                            className={
                              'miri-focusable rounded-[7px] border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ' +
                              (on
                                ? 'border-miri-primary bg-miri-primary text-miri-on-dark'
                                : 'border-miri-hairline-strong bg-miri-surface text-miri-ink-soft hover:border-miri-primary hover:text-miri-primary-action')
                            }
                          >
                            {e.title}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
                <p className="mt-3 flex items-start gap-2 border-t border-miri-hairline pt-3 text-[11.5px] leading-[17px] text-miri-muted">
                  <i aria-hidden="true" className="mt-1.5 size-[5px] shrink-0 rounded-full bg-miri-hairline-strong" />
                  배정은 즉시 실행되지 않아요. 직원 확인 후 진행됩니다.
                </p>
              </section>

              <section className="rounded-md border border-miri-hairline bg-miri-surface p-5">
                <h2 className="text-[15px] font-bold text-miri-ink">에스컬레이션 단계</h2>
                <div className="mt-1.5">
                  {ESCALATION.map((e) => (
                    <div key={e.key} className="flex gap-3 py-2.5">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-miri-soft text-xs font-bold text-miri-primary-strong">
                        {e.step}
                      </span>
                      <div>
                        <div className="text-[13.5px] font-bold text-miri-ink">{e.title}</div>
                        <div className="mt-0.5 text-xs leading-[17px] text-miri-muted">{e.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 모델 성능 — AUC · 정밀도 · 재현율 */}
              <section className="rounded-md border border-miri-hairline bg-miri-surface p-5">
                <h2 className="text-[15px] font-bold text-miri-ink">모델 성능</h2>
                <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                  {(
                    [
                      ['AUC', data.model.auc],
                      ['정밀도', data.model.precision],
                      ['재현율', data.model.recall],
                    ] as Array<[string, number]>
                  ).map(([l, v]) => (
                    <div key={l} className="rounded-md border border-miri-hairline bg-miri-surface-cool px-2.5 py-3 text-center">
                      <div className="text-[11px] font-semibold text-miri-muted">{l}</div>
                      <div
                        className="mt-1 text-lg font-bold text-miri-ink tabular-nums"
                        style={{ fontFamily: 'var(--font-number)' }}
                      >
                        {v.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-[17px] text-miri-muted">
                  과거 데이터로 학습하고 이후 기간으로 검증한 수치예요. AUC는 조기경보 판별력, 정밀도·재현율은 위험 케이스
                  적중 기준입니다.
                </p>
                <div className="mt-2.5">
                  <EvidenceChip kind="updated">
                    {data.model.version} · {data.model.updatedAt}
                  </EvidenceChip>
                </div>
              </section>
            </aside>
          </div>
        </>
      )}

      {/* 토스트 — 에스컬레이션 배정 (낙관적 로컬 표시) */}
      <div
        role="status"
        aria-live="polite"
        className={
          'pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-miri-primary-strong px-4 py-2.5 text-[13px] font-semibold whitespace-nowrap text-miri-on-dark transition-opacity duration-200 ' +
          (toast.on ? 'opacity-100' : 'opacity-0')
        }
      >
        {toast.msg}
      </div>
    </section>
  )
}
