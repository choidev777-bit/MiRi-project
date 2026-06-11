import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { postConsult } from '@/api/customer'
import { CONSULT_OPTIONS } from '@/mock/fixtures'
import type { ConsultMethod, ConsultPurpose, ConsultTime } from '@/api/types'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/* 선택 표시 — 좌측 3px 블루 레일 + 1px 링 (틴트 금지 규칙) */
const RAIL_RING = { boxShadow: 'inset 3px 0 0 var(--miri-primary), inset 0 0 0 1px var(--miri-primary)' }
const RING = { boxShadow: 'inset 0 0 0 1px var(--miri-primary)' }

/** 선택 체크 — 데모 checkSVG (currentColor 상속) */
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
      <path d="M5 12.5l4.4 4.4L19 7" />
    </svg>
  )
}

/** 신청 요약 행 — 데모 .srow */
function SummaryRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 text-[13.5px]">
      <span className="flex-none text-miri-muted">{k}</span>
      <span className="text-right font-semibold text-miri-ink">{v}</span>
    </div>
  )
}

/** 폼 필드 래퍼 — 데모 .field */
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-[13px] font-bold text-miri-ink">
        {label}
        {hint && <span className="font-medium text-miri-muted"> {hint}</span>}
      </div>
      {children}
    </div>
  )
}

/**
 * A4. 상담 신청 — 데모 screenConsult 재현.
 * ① 관심 지원(purpose, Support에서 넘어온 선택이 기본값) ② 상담 방식 ③ 희망 시간 ④ 메모(선택)
 * + 신청 요약 🟩. 필수 3개 미충족 시 CTA disabled. 제출 → postConsult → /complete.
 */
export default function Consult() {
  const navigate = useNavigate()
  const location = useLocation()
  const incoming = (location.state as { purpose?: ConsultPurpose } | null)?.purpose

  const [purpose, setPurpose] = useState<ConsultPurpose | null>(
    incoming && CONSULT_OPTIONS.purposes.some((p) => p.id === incoming) ? incoming : null,
  )
  const [method, setMethod] = useState<ConsultMethod | null>(null)
  const [time, setTime] = useState<ConsultTime | null>(null)
  const [memo, setMemo] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const purposeLabel = purpose ? (CONSULT_OPTIONS.purposes.find((p) => p.id === purpose)?.label ?? purpose) : null
  const methodLabel = method ? (CONSULT_OPTIONS.methods.find((m) => m.id === method)?.label ?? method) : null
  const ready = Boolean(purpose && method && time)

  const submit = async () => {
    if (!purpose || !method || !time || submitting) return
    setSubmitting(true)
    const trimmed = memo.trim()
    try {
      const res = await postConsult({ purpose, method, time, ...(trimmed ? { memo: trimmed } : {}) })
      if (res.ok) {
        navigate('/complete', { state: { response: res, memo: trimmed || undefined } })
        return
      }
      setSubmitting(false)
    } catch {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 타이틀 행 — 데모 appbar.titlerow (뒤로 = 맞춤 지원) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="뒤로"
          onClick={() => navigate('/support')}
          className="miri-focusable rounded-md pr-1 text-[22px] leading-none text-miri-ink"
        >
          ‹
        </button>
        <div className="min-w-0">
          <h1 className="text-[21px] font-bold tracking-[-0.02em] text-miri-ink">상담 신청</h1>
          <div className="mt-0.5 text-[13px] text-miri-muted">필요한 도움을 선택해 주세요</div>
        </div>
      </div>

      {/* ① 관심 지원 — 라디오형 카드 */}
      <Field label="어떤 도움이 필요하세요?">
        <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="관심 지원">
          {CONSULT_OPTIONS.purposes.map((p) => {
            const selected = p.id === purpose
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPurpose(p.id)}
                className={cn(
                  'miri-focusable flex w-full items-center justify-between gap-3 rounded-xl border bg-miri-surface px-4 py-[15px] text-left',
                  selected ? 'border-miri-primary' : 'border-miri-hairline',
                )}
                style={selected ? RAIL_RING : undefined}
              >
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-miri-ink">{p.label}</span>
                  <span className="mt-[3px] block text-[12.5px] leading-[17px] text-miri-muted">{p.desc}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid h-[22px] w-[22px] flex-none place-items-center rounded-full border',
                    selected
                      ? 'border-miri-primary bg-miri-primary text-miri-on-dark'
                      : 'border-miri-hairline-strong text-transparent',
                  )}
                >
                  {selected ? <CheckIcon /> : null}
                </span>
              </button>
            )
          })}
        </div>
      </Field>

      {/* ② 상담 방식 — 데모 .segs */}
      <Field label="상담 방식">
        <div className="flex gap-2" role="radiogroup" aria-label="상담 방식">
          {CONSULT_OPTIONS.methods.map((m) => {
            const selected = m.id === method
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setMethod(m.id)}
                className={cn(
                  'miri-focusable flex-1 rounded-lg border bg-miri-surface px-2 py-3 text-center text-[13.5px] font-semibold',
                  selected ? 'border-miri-primary text-miri-primary-strong' : 'border-miri-hairline text-miri-ink-soft',
                )}
                style={selected ? RING : undefined}
              >
                {m.label}
              </button>
            )
          })}
        </div>
      </Field>

      {/* ③ 희망 상담 시간 — 데모 .timechips (2열) */}
      <Field label="희망 상담 시간">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="희망 상담 시간">
          {CONSULT_OPTIONS.times.map((t) => {
            const selected = t === time
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTime(t)}
                className={cn(
                  'miri-focusable rounded-lg border bg-miri-surface px-3.5 py-3 text-center text-[13.5px] font-semibold',
                  selected ? 'border-miri-primary text-miri-primary-strong' : 'border-miri-hairline text-miri-ink-soft',
                )}
                style={selected ? RING : undefined}
              >
                {t}
              </button>
            )
          })}
        </div>
      </Field>

      {/* ④ 요청 메모 (선택) — 데모 textarea.memo */}
      <Field label="요청 메모" hint="(선택)">
        <textarea
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="상담 시 함께 보고 싶은 내용을 적어주세요"
          aria-label="요청 메모"
          className="miri-focusable min-h-[78px] w-full resize-none rounded-xl border border-miri-hairline-strong bg-miri-surface px-3.5 py-3 text-sm leading-[21px] text-miri-ink outline-none placeholder:text-miri-muted focus:border-miri-primary"
        />
      </Field>

      {/* 신청 요약 🟩 */}
      <div>
        <div className="mb-2 mt-1 text-[13px] font-bold text-miri-ink">신청 요약</div>
        <div className="flex flex-col gap-[9px] rounded-xl bg-miri-surface-cool px-4 py-3.5">
          <SummaryRow k="상담 목적" v={purposeLabel ?? '—'} />
          <SummaryRow k="상담 방식" v={methodLabel ?? '—'} />
          <SummaryRow k="희망 시간" v={time ?? '—'} />
        </div>
      </div>

      <Button fullWidth loading={submitting} disabled={!ready} onClick={submit}>
        상담 신청하기
      </Button>

      {/* HITL 안내 ⬜ — 직원이 먼저 확인 */}
      <p className="py-0.5 text-center text-[12.5px] text-miri-muted">신청 전 전북은행 담당자가 내용을 먼저 확인해요</p>
    </div>
  )
}
