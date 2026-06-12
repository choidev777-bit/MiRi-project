import { useLocation, useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { getConsultHistory } from '@/api/customer'
import { CONSULT_RESPONSE_EXAMPLE } from '@/mock/fixtures'
import type { ConsultResponse } from '@/api/types'
import { Button } from '@/components/ui/button'
import PageLoader from '@/components/ui/PageLoader'

/** 신청 내용 행 — 데모 .srow */
function SummaryRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 text-[13.5px]">
      <span className="flex-none text-miri-muted">{k}</span>
      <span className="text-right font-semibold text-miri-ink">{v}</span>
    </div>
  )
}

/** 준비하면 좋은 자료 — 데모 .docs (그레이 서피스 칩, 신호 틴트 아님) */
const PREP_DOCS = ['사업자등록증', '최근 매출자료', '입출금 내역', '기존 대출 자료']

/**
 * A5. 접수 확인 — 데모 screenComplete 재현.
 * postConsult 응답(location.state 우선) → 없으면 getConsultHistory 최신 1건 폴백.
 * 접수 메시지(✓) + 신청 내용 요약 + 다음 단계 3스텝 + 준비 자료 + 홈/상담내역 버튼.
 */
export default function Complete() {
  const navigate = useNavigate()
  const state = (useLocation().state ?? null) as { response?: ConsultResponse; memo?: string } | null
  const fromState = state?.response && state.response.ok ? state.response : null

  const { data: historyData, loading } = useAsync(getConsultHistory)

  if (!fromState && loading) return <PageLoader />

  const latest = historyData?.history[0] ?? null
  const view = fromState
    ? {
        id: fromState.request.id,
        purpose: fromState.request.purpose,
        method: fromState.request.method,
        time: fromState.request.time as string | null,
        date: null as string | null,
        contactBy: fromState.request.contactBy,
        memo: state?.memo?.trim() ? state.memo.trim() : null,
        steps: fromState.nextSteps,
      }
    : latest
      ? {
          id: latest.id,
          purpose: latest.purpose,
          method: latest.method,
          time: null as string | null,
          date: latest.date as string | null,
          contactBy: '이번 주 안에',
          memo: null as string | null,
          steps: CONSULT_RESPONSE_EXAMPLE.nextSteps.map((s) =>
            s.n === '2' ? { ...s, desc: '이번 주 안에 연락드릴 예정이에요' } : s,
          ),
        }
      : null

  if (!view) {
    return (
      <div className="flex flex-col gap-4 pt-[18px]">
        <p className="miri-body-sm text-center">아직 신청한 상담이 없어요. 홈에서 가게 흐름을 먼저 살펴봐 주세요.</p>
        <Button fullWidth onClick={() => navigate('/home')}>
          홈으로 돌아가기
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 접수 히어로 — 데모 .done-hero / .done-check */}
      <div className="flex flex-col items-center gap-3.5 pb-1.5 pt-[18px] text-center">
        <div className="grid h-16 w-16 place-items-center rounded-full border-2 border-miri-primary-bank bg-miri-surface">
          <svg viewBox="0 0 24 24" className="h-[30px] w-[30px]" fill="none" aria-hidden="true">
            <path
              d="M5 12.5l4.2 4.2L19 7"
              stroke="var(--miri-primary-bank)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.015em] text-miri-ink">상담 신청이 접수됐어요</h1>
          <p className="mt-1.5 text-[14.5px] leading-[22px] text-miri-ink-soft">
            전북은행 담당자가 사장님 상황을 확인한 뒤 연락드릴 예정이에요.
          </p>
        </div>
      </div>

      {/* 신청 내용 */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-[18px]">
        <div className="mb-2 text-[13px] font-bold text-miri-ink">신청 내용</div>
        <div className="flex flex-col gap-[9px]">
          <SummaryRow k="접수 번호" v={view.id} />
          <SummaryRow k="상담 목적" v={view.purpose} />
          <SummaryRow k="상담 방식" v={view.method} />
          {view.time && <SummaryRow k="희망 시간" v={view.time} />}
          {view.date && <SummaryRow k="신청일" v={view.date} />}
          <SummaryRow k="연락 예정" v={view.contactBy} />
          {view.memo && <SummaryRow k="요청 메모" v={view.memo} />}
        </div>
      </section>

      {/* 다음 단계 — 번호 원 + 제목 + 설명 (데모 .steps) */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-[18px]">
        <div className="mb-2.5 text-[13px] font-bold text-miri-ink">다음 단계</div>
        <div className="flex flex-col gap-3">
          {view.steps.map((s) => (
            <div key={s.n} className="flex items-start gap-3">
              <span className="grid h-[22px] w-[22px] flex-none place-items-center rounded-full bg-miri-surface-cool text-xs font-bold text-miri-ink-soft">
                {s.n}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-miri-ink">{s.title}</span>
                <span className="mt-px block text-[12.5px] text-miri-muted">{s.desc}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 준비하면 좋은 자료 — 데모 card.soft + .docs */}
      <section>
        <div className="mb-2 text-[13px] font-bold text-miri-primary-strong">준비하면 좋은 자료</div>
        <div className="flex flex-wrap gap-1.5">
          {PREP_DOCS.map((d) => (
            <span key={d} className="rounded-md bg-miri-surface-cool px-[11px] py-[7px] text-[12.5px] text-miri-ink-soft">
              {d}
            </span>
          ))}
        </div>
      </section>

      <Button fullWidth onClick={() => navigate('/home')}>
        홈으로 돌아가기
      </Button>
      <Button variant="secondary" fullWidth onClick={() => navigate('/info')}>
        상담 내역 보기
      </Button>
      <div className="h-2" aria-hidden="true" />
    </div>
  )
}
