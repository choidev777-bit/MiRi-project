import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getPrepRecords, patchPrepRecord } from '@/api/staff'
import type { FinanceType, PrepFinance, PrepRecord, PrepStatus } from '@/api/types'
import { PREP_STATUS_LABEL, TYPE_LABEL } from '@/lib/labels'
import SignalDot from '@/components/miri/SignalDot'
import EvidenceChip from '@/components/miri/EvidenceChip'
import Textarea from '@/components/forms/Textarea'
import { Button } from '@/components/ui/button'
import PageLoader from '@/components/ui/PageLoader'
import { useAsync } from '@/hooks/useAsync'

/**
 * 상담 기록 (/record, /record/:id) — 상담 준비에서 저장한 건의 목록 + 상세.
 * 왼쪽: 대기/완료 그룹 리스트(접기/펼치기). 오른쪽: 준비된 금융지원(핵심) ·
 * 상담 대본 · 안내문 · 케어 액션 · 메모(즉시 저장) · 상담 완료 처리.
 * 데모 record.app.js 구조를 따른다. 선택 = 좌측 3px 블루 레일 + 1px 링.
 */

// ── 유틸 ────────────────────────────────────────────────────
function relTime(ts: number): string {
  const diff = Date.now() - ts
  const m = Math.floor(diff / 60000)
  if (m < 1) return '방금 전'
  if (m < 60) return `${m}분 전`
  const dt = new Date(ts)
  const hh = String(dt.getHours()).padStart(2, '0')
  const mm = String(dt.getMinutes()).padStart(2, '0')
  const sameDay = new Date().toDateString() === dt.toDateString()
  return `${sameDay ? '오늘' : `${dt.getMonth() + 1}.${dt.getDate()}`} ${hh}:${mm}`
}

function CheckIcon({ s = 13 }: { s?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l4 4 10-11" />
    </svg>
  )
}

/** 상담 상태 — 점 + 라벨 (틴트 금지 규칙) */
function PrepStatusBadge({ status }: { status: PrepStatus }) {
  const done = status === 'done'
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[11.5px] font-bold whitespace-nowrap"
      style={{ color: done ? 'var(--miri-safe-text)' : 'var(--miri-primary-action)' }}
    >
      <i
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full"
        style={{ background: done ? 'var(--miri-safe)' : 'var(--miri-primary)' }}
      />
      {PREP_STATUS_LABEL[status]}
    </span>
  )
}

// ── 금융지원 카드 (저장 시점 스냅샷) ────────────────────────
const FIN_TONE: Record<FinanceType, 'a' | 'b' | 'c' | 'd'> = { loan: 'b', gov: 'a', extend: 'c', restart: 'd' }

function FinanceCard({ f }: { f: PrepFinance }) {
  const tone = FIN_TONE[f.type]
  return (
    <div className="rounded-md border border-miri-primary bg-miri-surface px-4 py-3.5">
      <div className="flex items-start gap-3">
        <div className="flex shrink-0 flex-col items-start gap-1.5">
          <span
            className="mt-px rounded-[6px] border px-2 py-[3px] text-[10px] font-bold whitespace-nowrap"
            style={{ borderColor: `var(--miri-grade-${tone})`, color: `var(--miri-grade-${tone}-text)` }}
          >
            {TYPE_LABEL[f.type]}
          </span>
          {f.lead && (
            <span className="rounded-[5px] bg-miri-primary px-1.5 py-0.5 text-[9.5px] font-bold whitespace-nowrap text-miri-on-dark">
              우선 추천
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] leading-[18px] font-bold text-miri-ink">{f.title}</div>
          {f.org && <div className="mt-0.5 text-[11.5px] text-miri-muted">{f.org}</div>}
        </div>
      </div>
      {(f.limit || f.rate || f.term) && (
        <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 border-t border-miri-hairline pt-3">
          {f.limit && (
            <span className="text-xs whitespace-nowrap text-miri-ink">
              <b className="mr-1 font-semibold text-miri-muted">한도</b>
              {f.limit}
            </span>
          )}
          {f.rate && (
            <span className="text-xs whitespace-nowrap text-miri-ink">
              <b className="mr-1 font-semibold text-miri-muted">금리</b>
              {f.rate}
            </span>
          )}
          {f.term && (
            <span className="text-xs whitespace-nowrap text-miri-ink">
              <b className="mr-1 font-semibold text-miri-muted">기간</b>
              {f.term}
            </span>
          )}
        </div>
      )}
      {f.reason && (
        <div className="mt-2.5 text-xs leading-[18px] text-miri-ink-soft">
          <b className="font-bold text-miri-primary-action">근거</b> {f.reason}
        </div>
      )}
    </div>
  )
}

// ── 우측 상세 ───────────────────────────────────────────────
type SaveState = 'idle' | 'saving' | 'saved'

function RecordDetail({
  rec,
  onLocalPatch,
}: {
  rec: PrepRecord
  onLocalPatch: (id: string, patch: Partial<PrepRecord>) => void
}) {
  const [memo, setMemo] = useState(rec.memo)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [confirm, setConfirm] = useState(false)
  const [closing, setClosing] = useState(false)
  const timer = useRef<number | null>(null)
  const done = rec.status === 'done'

  // 선택 전환 시 초기화는 key={rec.id} 리마운트로 처리 (setState-in-effect 회피)
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  const onMemoChange = (v: string) => {
    setMemo(v)
    setSaveState('saving')
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      void patchPrepRecord(rec.id, { memo: v }).then(() => {
        onLocalPatch(rec.id, { memo: v })
        setSaveState('saved')
      })
    }, 450)
  }

  const handleDone = async () => {
    setClosing(true)
    const completedAt = Date.now()
    await patchPrepRecord(rec.id, { memo, status: 'done', completedAt })
    onLocalPatch(rec.id, { memo, status: 'done', completedAt })
    setClosing(false)
  }

  const memoCaption = done
    ? '종결된 상담입니다'
    : saveState === 'saved'
      ? '저장됨'
      : saveState === 'saving'
        ? '저장 중…'
        : '입력 즉시 기록에 저장돼요'

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* 차주 헤더 — 이름 · 등급 · 점수 · horizon */}
      <div className="flex flex-wrap items-center gap-3.5 rounded-md border border-miri-hairline bg-miri-surface px-4.5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-lg font-bold text-miri-ink">{rec.name}</span>
            <SignalDot grade={rec.grade} />
            <PrepStatusBadge status={rec.status} />
          </div>
          <div className="mt-1 text-[13px] text-miri-muted">
            {rec.owner} 사장님 · {rec.region} · {rec.biz} · 담당 {rec.rm}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="text-xs font-semibold text-miri-ink-soft">
            {relTime(rec.completedAt)} {done ? '완료' : '준비'}
          </span>
          <span className="text-xs text-miri-muted tabular-nums">
            위험 {rec.score}
            {rec.horizon ? ` · ${rec.horizon}` : ''}
          </span>
        </div>
      </div>

      {/* 금융지원 — 상담의 핵심, 최상단 강조 */}
      <section className="rounded-md border border-miri-primary bg-miri-surface p-5" data-tour="record-finance">
        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2.5">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-miri-ink">
            <span aria-hidden="true" className="text-[13px] text-miri-primary-action">★</span>
            맞춤 금융지원 · 정부지원
          </h2>
          <span className="text-[11.5px] font-bold whitespace-nowrap text-miri-primary-action">
            {rec.finance.length}건 · 상담에서 안내
          </span>
        </div>
        {rec.finance.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {rec.finance.map((f, i) => (
              <FinanceCard key={i} f={f} />
            ))}
          </div>
        ) : (
          <div className="text-[12.5px] text-miri-muted">포함된 금융지원이 없습니다.</div>
        )}
        <div className="mt-3.5 flex items-start gap-2 text-[11.5px] leading-[17px] text-miri-muted">
          <i aria-hidden="true" className="mt-1.5 size-[5px] shrink-0 rounded-full bg-miri-primary" />
          고객 부담은 낮추고 은행은 거래를 잇는 제안입니다. 실행은 상담에서 직원이 직접 진행합니다.
        </div>
      </section>

      <div className="grid items-stretch gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="flex min-w-0 flex-col gap-4">
          {/* 상담 대본 */}
          <section className="rounded-md border border-miri-hairline bg-miri-surface p-5">
            <div className="mb-3 flex flex-wrap items-baseline gap-2">
              <h2 className="text-[13px] font-bold text-miri-ink">상담 대본</h2>
              <span className="text-[11.5px] text-miri-muted">준비 단계 생성</span>
            </div>
            <pre
              className="m-0 rounded-md border border-miri-hairline bg-miri-surface-cool px-4 py-3.5 text-[13px] leading-[22px] whitespace-pre-wrap text-miri-ink"
              style={{ fontFamily: 'var(--font-ui)' }}
            >
              {rec.script}
            </pre>
            <div className="mt-2.5">
              <EvidenceChip kind="review">✦ AI 초안 · 직원 검토 후 사용</EvidenceChip>
            </div>
          </section>

          {/* 고객 안내 문구 초안 */}
          <section className="rounded-md border border-miri-hairline bg-miri-surface p-5">
            <h2 className="mb-3 text-[13px] font-bold text-miri-ink">고객 안내 문구 초안</h2>
            <div className="rounded-md border border-miri-hairline bg-miri-surface-cool px-4 py-3 text-[13.5px] leading-[22px] text-miri-ink">
              {rec.draft}
            </div>
            <div className="mt-2.5">
              <EvidenceChip kind="review">✦ AI 초안 · 직원 검토 후 발송</EvidenceChip>
            </div>
            <p className="mt-2 flex items-center gap-2 text-[11.5px] text-miri-muted">
              <i aria-hidden="true" className="size-[5px] shrink-0 rounded-full bg-miri-hairline-strong" />
              자동 발송되지 않습니다. 직원이 검토 후 직접 보냅니다.
            </p>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {/* 케어 액션 */}
          <section className="rounded-md border border-miri-hairline bg-miri-surface p-5">
            <div className="mb-3 flex flex-wrap items-baseline gap-2">
              <h2 className="text-[13px] font-bold text-miri-ink">함께 진행할 케어 액션</h2>
              <span className="text-[11.5px] text-miri-muted">{rec.actions.length}건</span>
            </div>
            <div className="flex flex-col gap-2.5">
              {rec.actions.length ? (
                rec.actions.map((a, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-[13.5px] leading-5 text-miri-ink">
                    <span
                      className="mt-px grid size-5 shrink-0 place-items-center rounded-[6px] border border-miri-hairline"
                      style={{ color: 'var(--miri-safe-text)' }}
                    >
                      <CheckIcon s={12} />
                    </span>
                    <span>{a}</span>
                  </div>
                ))
              ) : (
                <div className="text-[12.5px] text-miri-muted">선택된 케어 액션 없음</div>
              )}
            </div>
          </section>

          {/* 상담 메모 — onChange 디바운스 즉시 저장. fill로 남는 높이를 채워 우측 하단(상담완료)을 좌측과 정렬 */}
          <section className="flex flex-1 flex-col rounded-md border border-miri-hairline bg-miri-surface p-5">
            <div className="mb-3 flex flex-wrap items-baseline gap-2">
              <h2 className="text-[13px] font-bold text-miri-ink">상담 메모</h2>
              <span className="text-[11.5px] text-miri-muted">상담 중 직접 작성</span>
            </div>
            <Textarea
              fill
              rows={5}
              value={memo}
              disabled={done}
              placeholder="상담하면서 메모하세요. 고객 반응·합의 사항·다음 약속 등."
              onChange={(e) => onMemoChange(e.target.value)}
              aria-label="상담 메모"
            />
            <p className="mt-2 flex items-center gap-2 text-[11.5px] text-miri-muted">
              <i
                aria-hidden="true"
                className="size-[5px] shrink-0 rounded-full"
                style={{ background: saveState === 'saved' ? 'var(--miri-safe)' : 'var(--miri-primary)' }}
              />
              {memoCaption} · {memo.length}자
            </p>
          </section>

          {/* 상담 완료 처리 */}
          {done ? (
            <div
              className="flex items-center justify-center gap-2 rounded-md border border-miri-hairline bg-miri-surface p-3.5 text-sm font-bold"
              style={{ color: 'var(--miri-safe-text)' }}
            >
              <CheckIcon s={15} />
              상담 완료로 종결됨 · {rec.rm} · {relTime(rec.completedAt)}
            </div>
          ) : confirm ? (
            <div className="rounded-md border border-miri-hairline bg-miri-surface px-4.5 py-4">
              <p className="text-sm text-miri-ink">
                이 상담을 <b className="font-bold">완료</b>로 종결할까요?
              </p>
              <p className="mt-1 text-xs text-miri-muted">메모와 함께 기록에 저장됩니다.</p>
              <div className="mt-3 flex gap-2.5">
                <Button variant="secondary" size="md" className="flex-1" onClick={() => setConfirm(false)}>
                  취소
                </Button>
                <Button variant="primary" size="md" className="flex-1" loading={closing} onClick={() => void handleDone()}>
                  상담 완료 처리
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="primary" size="md" fullWidth onClick={() => setConfirm(true)}>
              상담 완료 처리
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── 좌측 리스트 항목 ────────────────────────────────────────
function RecordItem({ rec, selected, onSelect, compact = false }: { rec: PrepRecord; selected: boolean; onSelect: () => void; compact?: boolean }) {
  return (
    <button
      type="button"
      className={
        'miri-focusable flex w-full flex-col gap-1 rounded-md border bg-miri-surface px-3.5 py-3 text-left transition-colors ' +
        (selected ? 'border-miri-primary' : 'border-miri-hairline hover:border-miri-hairline-strong') +
        (rec.status === 'done' ? ' opacity-70' : '')
      }
      style={selected ? { boxShadow: '0 0 0 1px var(--miri-primary)' } : undefined}
      aria-current={selected || undefined}
      onClick={onSelect}
    >
      <span className="flex min-w-0 items-center gap-2">
        <SignalDot grade={rec.grade} dotOnly />
        <span className="truncate text-[14.5px] font-bold text-miri-ink">{rec.name}</span>
      </span>
      <PrepStatusBadge status={rec.status} />
      {!compact && (
        <>
          <span className="truncate text-xs text-miri-muted">
            {rec.owner} 사장님 · {rec.region} · {rec.biz}
          </span>
          <span className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold whitespace-nowrap text-miri-ink-soft">
              금융 {rec.finance.length} · 케어 {rec.actions.length}
            </span>
            <span className="text-[11px] whitespace-nowrap text-miri-muted">{relTime(rec.completedAt)}</span>
          </span>
        </>
      )}
    </button>
  )
}

// ── 페이지 ──────────────────────────────────────────────────
export default function Record() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data, loading } = useAsync(() => getPrepRecords(), [])
  // 낙관적 패치 오버레이 — 원본(data)은 그대로 두고 화면 상태만 즉시 갱신
  const [patches, setPatches] = useState<Record<string, Partial<PrepRecord>>>({})
  const [open, setOpen] = useState<Record<PrepStatus, boolean>>({ ready: true, done: true })
  const [listExpanded, setListExpanded] = useState(true)

  const records = useMemo(
    () => (data ? data.items.map((r) => (patches[r.id] ? { ...r, ...patches[r.id] } : r)) : null),
    [data, patches],
  )

  // URL /record/:id — 초기 선택. id가 없거나 무효면 첫 기록으로 보정.
  useEffect(() => {
    if (!records || records.length === 0) return
    if (!id || !records.some((r) => r.id === id)) {
      navigate(`/record/${records[0].id}`, { replace: true })
    }
  }, [records, id, navigate])

  const patchLocal = (rid: string, patch: Partial<PrepRecord>) => {
    setPatches((ps) => ({ ...ps, [rid]: { ...ps[rid], ...patch } }))
  }

  const selected = records?.find((r) => r.id === id) ?? null
  const ready = records?.filter((r) => r.status !== 'done') ?? []
  const doneList = records?.filter((r) => r.status === 'done') ?? []
  const groups: Array<{ key: PrepStatus; label: string; items: PrepRecord[] }> = [
    { key: 'ready', label: PREP_STATUS_LABEL.ready, items: ready },
    { key: 'done', label: PREP_STATUS_LABEL.done, items: doneList },
  ]

  return (
    <section className="flex flex-col gap-5">
      <header data-tour="record-head">
        <h1 className="miri-h1">상담 기록</h1>
        <p className="miri-body-sm mt-1">
          상담 준비에서 저장한 건이 여기에 쌓입니다. 고객을 선택하면 준비된 금융지원·대본을 보며 상담을 진행하고 메모를
          남기세요.
        </p>
      </header>

      {loading || !records ? (
        <PageLoader />
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center gap-1.5 rounded-md border border-miri-hairline bg-miri-surface px-7 py-14 text-center">
          <div className="mb-2 grid size-[60px] place-items-center rounded-2xl bg-miri-surface-cool text-miri-ink-soft">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 4h11l3 3v13H5z" />
              <path d="M9 9h7M9 13h7M9 17h4" />
            </svg>
          </div>
          <p className="text-base font-bold text-miri-ink">아직 저장한 상담 준비가 없어요</p>
          <p className="max-w-[380px] text-[13.5px] leading-[21px] text-miri-muted">
            상담 준비에서 먼저 패키지를 만들어 주세요. 금융지원·케어를 고르고 AI 대본을 생성해 저장하면 여기에 ‘상담
            대기’로 쌓입니다.
          </p>
          <Button variant="primary" size="md" className="mt-3.5" onClick={() => navigate('/prep')}>
            상담 준비로 가기 →
          </Button>
        </div>
      ) : (
        <div className={'grid items-start gap-5 ' + (listExpanded ? 'lg:grid-cols-[312px_1fr]' : 'lg:grid-cols-[190px_1fr]')}>
          {/* 좌측 — 고객 리스트 (대기/완료 그룹, 접기/펼치기) */}
          <aside className="flex flex-col gap-3 lg:sticky lg:top-5">
            <div className="flex items-center justify-between gap-2.5">
              <span className="text-[13px] font-bold text-miri-ink">
                고객 리스트{' '}
                <em className="ml-1 text-[11.5px] font-semibold whitespace-nowrap text-miri-muted not-italic">
                  {ready.length}건 대기{doneList.length ? ` · 완료 ${doneList.length}` : ''}
                </em>
              </span>
              <button
                type="button"
                className="miri-focusable grid size-[26px] flex-none place-items-center rounded-sm border border-miri-hairline-strong bg-miri-surface text-miri-ink-soft transition-colors hover:text-miri-primary"
                aria-label={listExpanded ? '고객 리스트 접기' : '고객 리스트 펼치기'}
                aria-expanded={listExpanded}
                onClick={() => setListExpanded((v) => !v)}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={listExpanded ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
                </svg>
              </button>
            </div>
            {groups.map((g) => (
              <section key={g.key}>
                <button
                  type="button"
                  className="miri-focusable flex w-full items-center justify-between gap-2 rounded-md border border-miri-hairline bg-miri-surface-cool px-3 py-2"
                  aria-expanded={open[g.key]}
                  onClick={() => setOpen((o) => ({ ...o, [g.key]: !o[g.key] }))}
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-miri-ink-soft">
                    <i
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ background: g.key === 'done' ? 'var(--miri-safe)' : 'var(--miri-primary)' }}
                    />
                    {g.label}
                    <em className="font-semibold text-miri-muted not-italic">{g.items.length}건</em>
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className={'text-miri-muted transition-transform ' + (open[g.key] ? 'rotate-90' : '')}
                  >
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </button>
                {open[g.key] &&
                  (g.items.length ? (
                    <div className="mt-2 flex flex-col gap-2.5">
                      {g.items.map((r) => (
                        <RecordItem key={r.id} rec={r} selected={r.id === id} compact={!listExpanded} onSelect={() => navigate(`/record/${r.id}`)} />
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 px-1 text-xs text-miri-muted">해당 상태의 기록이 없어요.</p>
                  ))}
              </section>
            ))}
          </aside>

          {/* 우측 — 상세 */}
          {selected ? (
            <RecordDetail key={selected.id} rec={selected} onLocalPatch={patchLocal} />
          ) : (
            <div className="flex min-h-[280px] flex-col items-center justify-center gap-1.5 rounded-md border border-miri-hairline bg-miri-surface text-center">
              <p className="text-[15px] font-bold text-miri-ink">고객을 선택하세요</p>
              <p className="max-w-[320px] text-[13px] leading-5 text-miri-muted">
                왼쪽 목록에서 상담 준비 건을 선택하면 준비된 금융지원·대본·메모 화면이 열립니다.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
