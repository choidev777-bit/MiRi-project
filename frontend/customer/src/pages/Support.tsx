import { useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { getSupport } from '@/api/customer'
import type { ConsultPurpose } from '@/api/types'
import { Button } from '@/components/ui/button'
import PageLoader from '@/components/ui/PageLoader'

/**
 * A3. 부담 줄이는 방법(맞춤 지원) — 데모 screenSupport 재현.
 * 추천 카드(④ getSupport)를 고르면 해당 목적이 기본 선택된 상담 신청(/consult)으로 이어지고,
 * 고르기 어려우면 "전체 상담으로 시작하기"로 바로 넘어간다.
 * D등급 차단(SYS-03)은 백엔드 몫 — 프론트는 받은 cards만 렌더링한다.
 */
export default function Support() {
  const navigate = useNavigate()
  const { data, loading } = useAsync(getSupport)

  const goConsult = (purpose?: ConsultPurpose) =>
    navigate('/consult', purpose ? { state: { purpose } } : undefined)

  if (loading) return <PageLoader />

  return (
    <div className="flex flex-col gap-4">
      {/* 타이틀 행 — 데모 appbar.titlerow (뒤로 = 홈) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="뒤로"
          onClick={() => navigate('/home')}
          className="miri-focusable rounded-md pr-1 text-[22px] leading-none text-miri-ink"
        >
          ‹
        </button>
        <div className="min-w-0">
          <h1 className="text-[21px] font-bold tracking-[-0.02em] text-miri-ink">부담 줄이는 방법</h1>
          <div className="mt-0.5 text-[13px] text-miri-muted">상담 전에 함께 살펴봐요</div>
        </div>
      </div>

      {data && (
        <>
          {/* 상황 요약 리드 — 데모 card.soft(배경 없는 텍스트 블록) */}
          <section>
            <p className="whitespace-pre-line text-[19px] font-bold leading-[27px] tracking-[-0.01em] text-miri-ink">
              {data.lead.replace(/, /, ',\n')}
            </p>
            <p className="mt-2 text-[14.5px] leading-[22px] text-miri-ink-soft">
              심사나 판정이 아니라, 사장님 상황에서 부담을 낮출 수 있는 방향을 함께 살펴보는 단계예요.
            </p>
          </section>

          {/* 추천 카드 — 선택 즉시 해당 목적으로 상담 신청 이동 (데모 support-pick) */}
          <div>
            <div className="mb-2 text-[13px] font-bold text-miri-ink">이런 방법이 있어요</div>
            <div className="flex flex-col gap-2.5">
              {data.cards.map((c) => (
                <button
                  key={c.purpose}
                  type="button"
                  onClick={() => goConsult(c.purpose)}
                  className="miri-focusable miri-row flex w-full items-center justify-between gap-3 rounded-xl border border-miri-hairline bg-miri-surface px-4 py-[15px] text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold text-miri-ink">{c.title}</span>
                    <span className="mt-[3px] block text-[12.5px] leading-[17px] text-miri-muted">{c.desc}</span>
                  </span>
                  <span aria-hidden="true" className="flex-none text-[22px] leading-none text-miri-muted">
                    ›
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="text-[14.5px] leading-[22px] text-miri-ink-soft">
            원하는 방법을 고르면 전북은행 담당자와 상담으로 이어져요. 고르기 어려우면 전체 상담으로 시작해도 괜찮아요.
          </p>

          <Button variant="secondary" fullWidth onClick={() => goConsult()}>
            전체 상담으로 시작하기
          </Button>

          {/* 참고 문구 ⬜ */}
          <p className="py-0.5 text-center text-[12.5px] text-miri-muted">{data.note}</p>

          {/* 보조 링크 — 홈으로 */}
          <button
            type="button"
            onClick={() => navigate('/home')}
            className="miri-focusable mx-auto rounded-md px-2 py-1 text-[13px] font-semibold text-miri-primary-action"
          >
            홈으로
          </button>
        </>
      )}
    </div>
  )
}
