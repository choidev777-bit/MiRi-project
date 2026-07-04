/**
 * 상담 준비 (/prep) — HITL 핵심 화면.
 * 흐름: ① 금융·정부지원 + 케어 액션 선택 → ② AI 상담 대본 생성 → ③ 저장(상담 대기).
 * 시각 기준: "MIRI 직원 데모.html" 상담 준비 섹션(ix-*) · intervention.app.js.
 * 규칙: 선택 = 좌측 3px 블루 레일 + 1px 링(틴트 금지) · 상태 = 점+라벨 ·
 *       AI 출력에는 EvidenceChip 동반 · 직원 검토·승인 전 자동 실행 없음.
 * 고객 전환 시 선택·생성 상태는 PrepWorkbench를 key={detail.id}로 리마운트해 초기화한다(효과 없음).
 */
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { generateScript, getAppRequests, getBorrower, getBorrowers, getPrepRecords, postPrepRecord } from '@/api/staff'
import type { AppRequest, BorrowerDetail, CareAction, FinanceRec, FinanceType, PrepFinance, PrepRecord } from '@/api/types'
import FormField from '@/components/forms/FormField'
import Select from '@/components/forms/Select'
import Textarea from '@/components/forms/Textarea'
import Delta from '@/components/miri/Delta'
import EvidenceChip from '@/components/miri/EvidenceChip'
import SignalDot from '@/components/miri/SignalDot'
import StepFlow from '@/components/miri/StepFlow'
import { Button } from '@/components/ui/button'
import PageLoader from '@/components/ui/PageLoader'
import { useAsync } from '@/hooks/useAsync'
import { GRADE_META, TYPE_LABEL } from '@/lib/labels'
import { PRODUCT } from '@/mock/careData'

const STEPS = ['금융·케어 선택', 'AI 대본 생성', '저장 → 상담 대기']
const CARD = 'rounded-md border border-miri-hairline bg-miri-surface'
/** AppShell 작업면 패딩(px-6 py-5)을 상쇄해 StepFlow를 전폭 sticky로. */
const STEP_BLEED = { marginTop: '-20px', marginLeft: '-24px', marginRight: '-24px' } as const
/** 선택 = 1px 블루 링(전체 테두리)만 (좌측 3px 레일 제거 · 틴트 금지). */
const SELECTED_RING = {
  boxShadow: '0 0 0 1px var(--miri-primary)',
} as const

/** 금융지원 타입 톤 — 외곽선·점 전용(배경 틴트 금지). 데모 t-loan/gov/extend/restart 매핑. */
const TYPE_TONE: Record<FinanceType, { text: string; line: string }> = {
  loan: { text: 'var(--miri-watch-text)', line: 'var(--miri-watch)' },
  gov: { text: 'var(--miri-safe-text)', line: 'var(--miri-safe)' },
  extend: { text: 'var(--miri-caution-text)', line: 'var(--miri-caution)' },
  restart: { text: 'var(--miri-risk-text)', line: 'var(--miri-risk)' },
}

type GenState = 'idle' | 'loading' | 'done'

function CheckIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12l4 4 10-11" />
    </svg>
  )
}

function SparkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </svg>
  )
}

/** 섹션 헤더 — 단계 번호 + 제목 + (AI 추천 마커) + 우측 보조 설명. */
function SectionHead({
  step,
  title,
  marker,
  sub,
  accent = false,
}: {
  step: string
  title: string
  marker?: React.ReactNode
  sub?: React.ReactNode
  accent?: boolean
}) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <div className="flex min-w-0 items-center gap-2 text-[15px] font-bold text-miri-ink">
        {accent && <span aria-hidden="true" className="h-[9px] w-[9px] flex-none rounded-[3px] bg-miri-primary" />}
        <span className="grid h-[19px] w-[19px] flex-none place-items-center rounded-full border border-miri-hairline-strong text-[11px] font-bold text-miri-ink-soft">
          {step}
        </span>
        {title}
        {marker && <span className="whitespace-nowrap text-[10.5px] font-bold text-miri-primary">{marker}</span>}
      </div>
      {sub && <span className="text-xs text-miri-muted">{sub}</span>}
    </div>
  )
}

/** 페이지 헤더 — 제목·설명 + 고객 선택 드롭다운. */
function PrepHeader({
  caseId,
  options,
  onChangeCase,
}: {
  caseId: string
  options: Array<{ value: string; label: string }>
  onChangeCase: (id: string) => void
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="miri-h1">상담 준비</h1>
        <p className="miri-body-sm mt-2 max-w-[640px]">
          AI가 추천한 <b className="font-bold text-miri-ink">맞춤 금융지원·정부지원</b>을 선택하고, 케어 액션을 고른 뒤{' '}
          <b className="font-bold text-miri-ink">AI 상담 대본 생성</b>을 누르면 대본이 만들어집니다. 저장하면 상담
          기록에 ‘상담 대기’로 들어가요.
        </p>
      </div>
      <div className="flex w-[300px] max-w-full flex-none items-center gap-2.5">
        <span className="miri-caption whitespace-nowrap">고객</span>
        <Select
          aria-label="상담 대상 고객 선택"
          size="sm"
          value={caseId}
          onChange={(e) => onChangeCase(e.target.value)}
          options={options}
        />
      </div>
    </header>
  )
}

/** 맞춤 금융지원 카드 — 화면의 핵심. 토글 선택, lead = AI 우선 추천 배지. */
function FinanceCard({ rec, on, onToggle }: { rec: FinanceRec; on: boolean; onToggle: () => void }) {
  const p = PRODUCT[rec.key]
  const tone = TYPE_TONE[rec.type]
  return (
    <div
      className="rounded-lg border border-miri-hairline bg-miri-surface p-4 transition-shadow"
      style={on ? SELECTED_RING : undefined}
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 flex-none whitespace-nowrap rounded-sm border px-2 py-1 text-[10.5px] font-bold"
          style={{ color: tone.text, borderColor: tone.line }}
        >
          {TYPE_LABEL[rec.type]}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-miri-ink">
            {rec.title}
            {rec.lead && (
              <span className="rounded-full bg-miri-primary px-[7px] py-0.5 text-[10px] font-bold text-miri-on-dark">
                AI 우선 추천
              </span>
            )}
          </div>
          {p && <div className="mt-0.5 text-xs text-miri-muted">{p.org}</div>}
        </div>
        <button
          type="button"
          aria-pressed={on}
          onClick={onToggle}
          className={
            'miri-focusable inline-flex h-8 flex-none items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-bold transition-colors ' +
            (on
              ? 'border-transparent bg-miri-primary text-miri-on-dark'
              : 'border-miri-hairline-strong bg-miri-surface text-miri-ink-soft')
          }
        >
          {on && <CheckIcon size={15} />}
          {on ? '제안에 포함' : '제안에 추가'}
        </button>
      </div>

      {p && (
        <div className="mt-3.5 mb-3 grid grid-cols-3 gap-2">
          {(
            [
              ['한도', p.limit],
              ['금리', p.rate],
              ['기간', p.term],
            ] as const
          ).map(([k, v]) => (
            <div
              key={k}
              className="rounded-md border border-miri-hairline px-2.5 py-2"
            >
              <span className="block text-[11px] text-miri-muted">{k}</span>
              <span className="mt-0.5 block text-[13px] font-bold text-miri-ink">{v}</span>
            </div>
          ))}
        </div>
      )}

      <div className="text-[12.5px] leading-[18px] text-miri-ink-soft">
        <b className="mr-1 font-bold text-miri-muted">추천 근거</b>
        {rec.reason}
      </div>

      {p && p.terms.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {p.terms.map((t) => (
            <span key={t} className="rounded-full border border-miri-hairline px-2.5 py-1 text-[11px] text-miri-ink-soft">
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** 케어 액션 체크 행 — title/desc/basis(점+라벨). */
function CareActionRow({ action, on, onToggle }: { action: CareAction; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className="miri-focusable flex items-start gap-3 rounded-lg border border-miri-hairline bg-miri-surface p-3.5 text-left transition-shadow"
      style={on ? SELECTED_RING : undefined}
    >
      <span
        aria-hidden="true"
        className={
          'mt-0.5 grid h-[22px] w-[22px] flex-none place-items-center rounded-[6px] border ' +
          (on ? 'border-miri-primary bg-miri-primary text-miri-on-dark' : 'border-miri-hairline-strong bg-miri-surface text-transparent')
        }
      >
        <CheckIcon size={13} />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-[14.5px] font-bold text-miri-ink">{action.title}</span>
        <span className="text-[13px] leading-[19px] text-miri-ink-soft">{action.desc}</span>
        <span className="mt-0.5 inline-flex items-center gap-[7px] text-[11.5px] text-miri-muted">
          <i aria-hidden="true" className="h-[5px] w-[5px] flex-none rounded-full bg-miri-grade-c" />
          {action.basis}
        </span>
      </span>
    </button>
  )
}

/**
 * 차주 한 명의 상담 준비 작업대 — 선택·생성·저장 상태를 소유.
 * key={detail.id}로 마운트되어 고객 전환 시 자동 초기화된다.
 */
function PrepWorkbench({ detail, dupCount, appRequest, header }: { detail: BorrowerDetail; dupCount: number; appRequest: AppRequest | null; header: React.ReactNode }) {
  const navigate = useNavigate()

  // 기본값: 금융지원은 lead 항목 선택, 케어 액션은 on 항목 반영.
  const [finOn, setFinOn] = useState<Record<string, boolean>>(() => {
    const f: Record<string, boolean> = {}
    detail.finance.forEach((r) => {
      f[r.key] = r.lead
    })
    return f
  })
  const [actOn, setActOn] = useState<Record<string, boolean>>(() => {
    const a: Record<string, boolean> = {}
    detail.careActions.forEach((c) => {
      a[c.key] = c.on
    })
    return a
  })
  const [genState, setGenState] = useState<GenState>('idle')
  const [script, setScript] = useState('')
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const selectedFin = detail.finance.filter((r) => !!finOn[r.key])
  const selectedAct = detail.careActions.filter((c) => !!actOn[c.key])
  const finCount = selectedFin.length
  const actCount = selectedAct.length
  const selCount = finCount + actCount

  // 단계 파생 — 진행중/대기 2상태만 (데모 stepNow 로직).
  const stepCurrent = saved || genState === 'done' ? 3 : selCount > 0 ? 2 : 1

  const handleGenerate = async () => {
    if (genState === 'loading' || selCount === 0) return
    setGenState('loading')
    try {
      const res = await generateScript({
        caseId: detail.id,
        financeKeys: selectedFin.map((r) => r.key),
        careKeys: selectedAct.map((c) => c.key),
      })
      setScript(res.script)
      setDraft(res.draft || detail.draft)
      setGenState('done')
    } catch {
      setGenState('idle')
    }
  }

  const handleSave = async () => {
    if (genState !== 'done' || saving || saved) return
    setSaving(true)
    try {
      const finance: PrepFinance[] = selectedFin.map((r) => {
        const p = PRODUCT[r.key]
        return {
          title: r.title,
          type: r.type,
          org: p?.org ?? '',
          limit: p?.limit ?? '',
          rate: p?.rate ?? '',
          term: p?.term ?? '',
          reason: r.reason,
          lead: r.lead,
        }
      })
      const rec: PrepRecord = {
        id: `rec_${detail.id}_${Date.now()}`,
        caseId: detail.id,
        name: detail.name,
        owner: detail.owner,
        region: detail.region,
        biz: detail.biz,
        rm: detail.rm,
        grade: detail.grade,
        score: detail.score,
        horizon: detail.horizon,
        reasons: detail.reasons.slice(0, 3),
        actions: selectedAct.map((c) => c.title),
        finance,
        script,
        draft,
        memo: '',
        status: 'ready',
        completedAt: Date.now(),
      }
      await postPrepRecord(rec)
      setSaved(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="flex flex-col gap-[18px]">
      <StepFlow steps={STEPS} current={stepCurrent} style={STEP_BLEED} />
      {header}

      {/* 중복 준비 기록 경고 — 점+텍스트 한 줄 */}
      {dupCount > 0 && !saved && (
        <div className={`${CARD} flex flex-wrap items-center gap-2.5 px-4 py-2.5`}>
          <span aria-hidden="true" className="h-1.5 w-1.5 flex-none rounded-full bg-miri-caution" />
          <p className="miri-caption text-miri-ink-soft">
            <b className="font-bold text-miri-ink">이미 이 고객의 상담 준비 기록이 {dupCount}건 있어요.</b> 새로
            저장하면 기록이 하나 더 추가됩니다.
          </p>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => navigate('/record')}>
            상담 기록 보기 →
          </Button>
        </div>
      )}

      {/* 고객 요약 */}
      <div
        className={`${CARD} grid grid-cols-1 items-center gap-x-6 gap-y-4 px-5 py-4 md:grid-cols-2 xl:grid-cols-[minmax(190px,1.1fr)_auto_auto_1.5fr]`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 text-[17px] font-bold text-miri-ink">
            {detail.name}
            <SignalDot grade={detail.grade} />
          </div>
          <div className="mt-1 text-[12.5px] text-miri-muted">
            {detail.owner} 사장님 · {detail.region} · {detail.biz} · 담당 {detail.rm}
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[30px] font-extrabold leading-none tabular-nums text-miri-ink">{detail.score}</span>
          <Delta value={detail.delta} size={14} />
        </div>
        <div className="flex flex-col gap-0.5 whitespace-nowrap text-xs text-miri-muted">
          <span>{GRADE_META[detail.grade].care}</span>
          <b className="font-bold text-miri-ink-soft">예상 위험 {detail.horizon}</b>
        </div>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 md:col-span-2 xl:col-span-1">
          {detail.reasons.slice(0, 3).map((r, i) => (
            <li key={i} className="relative pl-[15px] text-[13px] leading-[18px] text-miri-ink-soft">
              <span
                aria-hidden="true"
                className="absolute left-[3px] top-[7px] h-[5px] w-[5px] rounded-full bg-miri-hairline-strong"
              />
              {r}
            </li>
          ))}
        </ul>
      </div>

      {/* 고객앱 상담 신청 내용 — 무엇을 상담하려는지 + 추가 요청 메모(케어홈 인박스와 동일 정보) */}
      {appRequest && (
        <div className={`${CARD} flex flex-col gap-2.5 px-5 py-4`} style={{ borderColor: 'var(--miri-primary)' }} data-tour="prep-appreq">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="grid size-[24px] flex-none place-items-center text-miri-primary">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
                <path d="M11 18.5h2" />
              </svg>
            </span>
            <span className="text-[13px] font-bold text-miri-primary">고객앱에서 들어온 상담 신청</span>
            <span className="ml-auto text-[11px] text-miri-muted">{appRequest.at}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="w-[54px] flex-none text-[11px] text-miri-muted">상담 목적</span>
            <span className="text-[13.5px] font-bold text-miri-ink">{appRequest.topic}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="w-[54px] flex-none text-[11px] text-miri-muted">요청 메모</span>
            <p className="m-0 min-w-0 flex-1 text-[13px] leading-[19px] text-miri-ink-soft" style={{ wordBreak: 'keep-all' }}>
              “{appRequest.msg}”
            </p>
          </div>
        </div>
      )}

      {/* 본문 2컬럼 — 좌: 선택·생성 / 우: 요약 레일 */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_338px]">
        <div className="flex min-w-0 flex-col gap-[18px]">
          {/* ① 맞춤 금융지원 — 핵심 */}
          <section className={`${CARD} p-5`} style={{ borderColor: 'var(--miri-border-emphasis)' }} data-tour="prep-finance">
            <SectionHead
              step="1"
              title="맞춤 금융지원 · 정부지원 제안"
              marker="핵심 · AI 추천"
              accent
              sub={
                <>
                  고객 부담은 낮추고 은행은 거래를 잇는 제안 ·{' '}
                  <b className="font-bold text-miri-ink-soft tabular-nums">{finCount}건</b> 포함
                </>
              }
            />
            <div className="flex flex-col gap-3">
              {detail.finance.map((rec) => (
                <FinanceCard
                  key={rec.key}
                  rec={rec}
                  on={!!finOn[rec.key]}
                  onToggle={() => setFinOn((s) => ({ ...s, [rec.key]: !s[rec.key] }))}
                />
              ))}
            </div>
            <div className="mt-3.5 flex gap-2 border-t border-dashed border-miri-hairline pt-3 text-xs leading-[18px] text-miri-muted">
              <i aria-hidden="true" className="mt-[6px] h-1.5 w-1.5 flex-none rounded-full bg-miri-primary" />
              <span>대출·정부지원·만기연장·재기지원을 묶어 제안하면, 고객은 부담을 덜고 은행은 관계와 거래를 이어갑니다.</span>
            </div>
          </section>

          {/* 함께 진행할 케어 액션 */}
          <section className={`${CARD} p-5`}>
            <SectionHead
              step="1"
              title="함께 진행할 케어 액션"
              marker="AI 추천"
              sub={
                <>
                  상담에서 같이 다룰 관리 행동 · <b className="font-bold text-miri-ink-soft tabular-nums">{actCount}건</b> 선택
                </>
              }
            />
            <div className="flex flex-col gap-2.5">
              {detail.careActions.map((a) => (
                <CareActionRow
                  key={a.key}
                  action={a}
                  on={!!actOn[a.key]}
                  onToggle={() => setActOn((s) => ({ ...s, [a.key]: !s[a.key] }))}
                />
              ))}
            </div>
          </section>

          {/* ② AI 상담 대본 · 문구 */}
          <section className={`${CARD} p-5`}>
            <SectionHead step="2" title="AI 상담 대본 · 문구" sub="선택한 금융지원·케어를 반영 · 수정 가능" />
            {genState !== 'done' ? (
              <div className="flex flex-col items-center gap-2.5 rounded-md border border-dashed border-miri-hairline-strong bg-miri-surface-cool px-4 py-6">
                <Button
                  variant="primary"
                  size="md"
                  loading={genState === 'loading'}
                  disabled={selCount === 0}
                  onClick={handleGenerate}
                  iconLeft={<SparkIcon />}
                >
                  {genState === 'loading' ? '상담 대본 생성 중…' : 'AI 상담 대본 생성'}
                </Button>
                <p className="miri-caption">
                  {selCount === 0 ? (
                    '금융지원이나 케어 액션을 먼저 선택하세요'
                  ) : (
                    <>
                      금융지원 <b className="font-bold text-miri-ink-soft tabular-nums">{finCount}</b>건 · 케어 액션{' '}
                      <b className="font-bold text-miri-ink-soft tabular-nums">{actCount}</b>건을 반영합니다
                    </>
                  )}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <EvidenceChip kind="source">미리 AI 생성 · 직원 검토 전</EvidenceChip>
                  <EvidenceChip kind="consent">운영·매출 분석</EvidenceChip>
                  <button
                    type="button"
                    className="miri-focusable ml-auto text-[11.5px] font-bold text-miri-primary"
                    onClick={handleGenerate}
                  >
                    다시 생성
                  </button>
                </div>
                <FormField label="상담 진행 대본" hint="수정 가능">
                  <Textarea rows={9} value={script} onChange={(e) => setScript(e.target.value)} style={{ background: 'var(--miri-surface-cool)' }} />
                </FormField>
                <FormField
                  label="고객 안내 문구"
                  hint="수정 가능"
                  helper="메모는 상담을 진행하며 ‘상담 기록’에서 작성합니다. 자동 발송은 없습니다."
                >
                  <Textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} style={{ background: 'var(--miri-surface-cool)' }} />
                </FormField>
              </div>
            )}
          </section>
        </div>

        {/* ③ 우측 요약 레일 + 저장 */}
        <aside className="flex flex-col gap-3.5 lg:sticky lg:top-[70px]">
          <div className={`${CARD} p-5`}>
            <SectionHead step="3" title="저장 → 상담 대기" />
            <div className="flex flex-col">
              <div className="flex items-center justify-between py-[7px] text-[13px] text-miri-ink-soft">
                <span>금융·정부지원</span>
                <b className="font-bold tabular-nums text-miri-primary">{finCount}건</b>
              </div>
              <div className="flex items-center justify-between py-[7px] text-[13px] text-miri-ink-soft">
                <span>케어 액션</span>
                <b className="font-bold tabular-nums text-miri-ink">{actCount}건</b>
              </div>
              <div className="flex items-center justify-between py-[7px] text-[13px] text-miri-ink-soft">
                <span>AI 대본</span>
                <b className="font-bold text-miri-ink">{genState === 'done' ? '생성됨' : '생성 전'}</b>
              </div>
            </div>
            {selectedFin.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedFin.map((r) => (
                  <span
                    key={r.key}
                    className="inline-flex items-center gap-1.5 rounded-[7px] border border-miri-hairline bg-miri-surface-cool px-2.5 py-1 text-[11.5px] font-semibold text-miri-ink-soft"
                  >
                    <i
                      aria-hidden="true"
                      className="h-[7px] w-[7px] flex-none rounded-full"
                      style={{ background: TYPE_TONE[r.type].line }}
                    />
                    {r.title}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-4 border-t border-miri-hairline pt-4">
              {saved ? (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-miri-safe-text">
                    <CheckIcon size={15} />
                    상담 기록에 저장됨 · 상담 대기
                  </div>
                  <Button variant="secondary" size="md" fullWidth onClick={() => navigate('/record')}>
                    상담 기록에서 보기 →
                  </Button>
                </div>
              ) : (
                <>
                  <Button
                    variant="dashboard"
                    size="md"
                    fullWidth
                    loading={saving}
                    disabled={genState !== 'done'}
                    onClick={handleSave}
                  >
                    상담 기록에 저장 · 상담 대기
                  </Button>
                  {genState !== 'done' && (
                    <p className="miri-caption mt-2">AI 상담 대본을 생성하면 저장할 수 있어요.</p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* HITL 안내 — 자동 실행 없음 */}
          <div className={`${CARD} flex items-start gap-2.5 px-4 py-3.5`}>
            <span aria-hidden="true" className="mt-[5px] h-1.5 w-1.5 flex-none rounded-full bg-miri-hairline-strong" />
            <p className="miri-caption">
              <b className="font-bold text-miri-ink-soft">직원 검토·승인 전 자동 실행 없음</b> — 연락과 제안은 담당
              직원이 직접 진행하며, 고객에게 자동 발송되지 않습니다.
            </p>
          </div>
        </aside>
      </div>
    </section>
  )
}

export default function Prep() {
  const [searchParams, setSearchParams] = useSearchParams()

  const listQ = useAsync(() => getBorrowers('all'), [])
  const sorted = useMemo(
    () => (listQ.data?.items ?? []).slice().sort((a, b) => b.score - a.score),
    [listQ.data],
  )
  const caseId = searchParams.get('case') || sorted[0]?.id || ''
  const detailQ = useAsync(() => (caseId ? getBorrower(caseId) : Promise.resolve(null)), [caseId])
  const detail = detailQ.data
  const recordsQ = useAsync(() => getPrepRecords(), [])
  const dupCount = (recordsQ.data?.items ?? []).filter((r) => r.caseId === caseId).length
  // 고객앱 상담 신청 — caseId(차주)로 매칭(케어홈 인박스와 동일 소스). 없으면 카드 미표시.
  const reqQ = useAsync(() => getAppRequests(), [])
  const appRequest = useMemo(
    () => (reqQ.data?.items ?? []).find((r) => r.borrowerId === caseId) ?? null,
    [reqQ.data, caseId],
  )

  const header = (
    <PrepHeader
      caseId={caseId}
      options={sorted.map((b) => ({ value: b.id, label: `${b.name} · ${b.grade} ${GRADE_META[b.grade].label}` }))}
      onChangeCase={(id) => setSearchParams({ case: id }, { replace: true })}
    />
  )

  if (!detail) {
    return (
      <section className="flex flex-col gap-[18px]">
        <StepFlow steps={STEPS} current={1} style={STEP_BLEED} />
        {header}
        {detailQ.loading || listQ.loading ? (
          <PageLoader />
        ) : (
          <div className={`${CARD} flex items-center gap-2.5 px-4 py-3`}>
            <span aria-hidden="true" className="h-1.5 w-1.5 flex-none rounded-full bg-miri-caution" />
            <p className="miri-caption text-miri-ink-soft">고객 정보를 찾을 수 없어요. 목록에서 다시 선택해 주세요.</p>
          </div>
        )}
      </section>
    )
  }

  return <PrepWorkbench key={detail.id} detail={detail} dupCount={dupCount} appRequest={appRequest} header={header} />
}
