import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { getMe, getConsultHistory, getConsent } from '@/api/customer'
import PageLoader from '@/components/ui/PageLoader'
import { BottomSheet } from '@/components/miri/BottomSheet'
import type { ConnectionState, ConsultStatus, ConsultHistoryItem } from '@/api/types'

/**
 * A5. 내 정보 — 데모 screenInfo 재현.
 * ① 거래 연차 로열티 히어로(.loyal — 공식 은행 블루 그라데이션, 토큰만 사용)
 * ② 매장 정보(.inforow) ③ 상담 내역(.hitem — 점+라벨 상태)
 * ④ 동의 요약 링크카드(.linkcard → /info/consent) ⑤ 데이터 연동 상태(.conn — 점+라벨)
 * ⑥ 변경 안내 캡션. 상태는 항상 점+라벨 — 색 단독 전달 금지.
 */

/** 상담내역 자동 반영 — 직원이 '상담 완료' 처리하면 새로고침 없이 이 주기(ms)로 반영 */
const CONSULT_POLL_MS = 10000

/** 상담 상태 → 점+라벨 톤 (done=안정 초록, 진행중=차분한 은행 블루) */
const CONSULT_TONE: Record<ConsultStatus, { dot: string; text: string }> = {
  received: { dot: 'var(--miri-consult)', text: 'var(--miri-consult-text)' },
  assigned: { dot: 'var(--miri-consult)', text: 'var(--miri-consult-text)' },
  done: { dot: 'var(--miri-safe)', text: 'var(--miri-safe-text)' },
}

/** 데이터 연결 상태 → 점 색 + 우측 라벨 */
const CONN_META: Record<ConnectionState, { dot: string; label: string }> = {
  done: { dot: 'var(--miri-safe)', label: '연결 완료' },
  connect: { dot: 'var(--miri-hairline-strong)', label: '연결 필요' },
  none: { dot: 'var(--miri-hairline-strong)', label: '선택 · 미연결' },
}

function CheckIcon({ size = 9 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 12.5l5 5L19.5 7" />
    </svg>
  )
}

export default function Info() {
  const navigate = useNavigate()
  const { data: me, loading } = useAsync(getMe)
  const { data: consults } = useAsync(getConsultHistory, [], CONSULT_POLL_MS)
  const { data: consent } = useAsync(getConsent)
  const [shownConsults, setShownConsults] = useState(3)
  const [detail, setDetail] = useState<ConsultHistoryItem | null>(null)

  if (loading || !me) return <PageLoader />

  // ④ 그룹별 동의 상태 한 줄 — 예: "필수 동의함 · 데이터 연결 동의함 · 선택 미동의"
  const consentSummary = consent
    ? consent.groups
        .map((g) => `${g.label.replace(/ ?동의$/, '')} ${g.agreed ? '동의함' : '미동의'}`)
        .join(' · ')
    : '동의한 항목을 모아 보여드려요'

  return (
    <div className="flex flex-col gap-[13px]">
      {/* 타이틀 행 — 데모 appbar(내 정보 · 매장명) */}
      <div className="min-w-0">
        <h1 className="text-[21px] font-bold tracking-[-0.02em] text-miri-ink">내 정보</h1>
        <div className="mt-0.5 text-[13px] text-miri-muted">{me.store.name}</div>
      </div>

      {/* ① 거래 연차 로열티 히어로 — 데모 .loyal (공식 은행 블루 계열, 토큰 그라데이션) */}
      <section
        className="rounded-lg p-[18px] pb-4 text-miri-on-dark"
        style={{ background: 'linear-gradient(135deg, var(--miri-primary) 0%, var(--miri-primary-bank) 100%)' }}
      >
        <div className="mb-3.5 flex items-center gap-[9px]">
          <span aria-hidden="true" className="inline-flex flex-none items-center">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="9" r="5.2" />
              <path d="M8.5 13.5 7 22l5-2.6L17 22l-1.5-8.5" />
            </svg>
          </span>
          <span className="text-[12.5px] font-semibold text-miri-on-dark/90">
            {me.loyalty.sinceYear}년부터 함께
          </span>
        </div>
        <div className="text-[20px] font-bold leading-[28px] tracking-[-0.02em]">
          전북은행과 <b className="font-extrabold">{me.loyalty.years}년째</b> 함께하고 있어요
        </div>
        <div
          className="mt-[7px] text-[13.5px] leading-5 text-miri-on-dark/90"
          style={{ textWrap: 'pretty', wordBreak: 'keep-all' }}
        >
          {me.store.owner} 사장님, 오래 믿고 거래해 주셔서 고맙습니다. 더 가까이에서 챙겨드릴게요.
        </div>
      </section>

      {/* ② 매장 정보 — 데모 .inforow */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface px-[18px] py-2">
        <div className="pt-2 text-[13px] font-bold text-miri-ink">매장 정보</div>
        <div className="flex justify-between gap-3.5 border-b border-miri-hairline py-[11px] text-sm">
          <span className="flex-none text-miri-muted">대표자</span>
          <span className="text-right font-semibold text-miri-ink">{me.store.owner} 사장님</span>
        </div>
        <div className="flex justify-between gap-3.5 border-b border-miri-hairline py-[11px] text-sm">
          <span className="flex-none text-miri-muted">업종 · 지역</span>
          <span className="text-right font-semibold text-miri-ink">
            {me.store.biz} · {me.store.region}
          </span>
        </div>
        <div className="flex justify-between gap-3.5 py-[11px] text-sm">
          <span className="flex-none text-miri-muted">사업자번호</span>
          <span className="text-right font-semibold text-miri-ink">{me.store.bizNoMasked}</span>
        </div>
      </section>

      {/* ③ 상담 내역 — 데모 .hitem (상태는 점+라벨) */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface p-[15px]">
        <div className="mb-2.5 px-0.5 text-[13px] font-bold text-miri-ink">상담 내역</div>
        {consults && consults.history.length > 0 ? (
          <div className="flex flex-col gap-2">
            {consults.history.slice(0, shownConsults).map((h) => {
              const tone = CONSULT_TONE[h.status] ?? CONSULT_TONE.received
              return (
                <button
                  type="button"
                  key={h.id}
                  onClick={() => setDetail(h)}
                  aria-label={`${h.purpose} 상담 상세 보기`}
                  className="miri-focusable flex flex-col gap-2 rounded-xl border border-miri-hairline bg-miri-surface px-4 py-[15px] text-left transition-colors hover:border-miri-primary"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <span className="min-w-0 truncate text-[15px] font-bold text-miri-ink">{h.purpose}</span>
                    <span
                      className="inline-flex flex-none items-center gap-1.5 text-[12.5px] font-semibold"
                      style={{ color: tone.text }}
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 flex-none rounded-full"
                        style={{ background: tone.dot }}
                      />
                      {h.statusLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[12.5px] text-miri-muted">
                    <span>
                      {h.method} · {h.date}
                    </span>
                    <span aria-hidden="true" className="flex-none font-semibold text-miri-primary">
                      자세히 ›
                    </span>
                  </div>
                </button>
              )
            })}
            {consults.history.length > shownConsults && (
              <button
                type="button"
                onClick={() => setShownConsults((n) => n + 5)}
                className="miri-focusable mt-0.5 rounded-lg py-2.5 text-center text-[13.5px] font-semibold text-miri-primary"
              >
                더보기 ({consults.history.length - shownConsults}개 더)
              </button>
            )}
          </div>
        ) : (
          <div className="py-5 text-center text-[13px] text-miri-muted">아직 신청한 상담이 없어요.</div>
        )}
      </section>

      {/* ⑤ 데이터 연동 상태 — 데모 .conn (점+라벨) */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface px-[18px] py-2">
        <div className="pt-2 text-[13px] font-bold text-miri-ink">데이터 연동 상태</div>
        {me.connections.map((c, i) => {
          const meta = CONN_META[c.state] ?? CONN_META.none
          return (
            <div
              key={c.id}
              className={`flex min-h-[58px] items-center gap-[11px] py-[11px] ${
                i < me.connections.length - 1 ? 'border-b border-miri-hairline' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 flex-none rounded-full"
                style={{ background: meta.dot }}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-semibold text-miri-ink">{c.name}</span>
                <span className="block text-xs leading-4 text-miri-muted">{c.desc}</span>
              </span>
              <span className="ml-auto flex-none">
                {c.state === 'done' ? (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-semibold text-miri-safe-text">
                    <i className="grid h-[17px] w-[17px] flex-none place-items-center rounded-full bg-miri-safe text-miri-on-dark not-italic">
                      <CheckIcon size={10} />
                    </i>
                    {meta.label}
                  </span>
                ) : (
                  <span className="text-[12.5px] text-miri-muted">{meta.label}</span>
                )}
              </span>
            </div>
          )
        })}
      </section>

      {/* ④ 동의 요약 링크카드 — 데모 .linkcard → /info/consent (제일 아래로 이동) */}
      <button
        type="button"
        onClick={() => navigate('/info/consent')}
        className="miri-focusable miri-row flex w-full items-center gap-3 rounded-xl border border-miri-hairline bg-miri-surface p-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-bold tracking-[-0.01em] text-miri-ink">동의 범위</span>
          <span className="mt-[3px] block text-[12.5px] text-miri-muted">{consentSummary}</span>
        </span>
        <span className="flex-none text-[13px] font-semibold text-miri-primary-action">자세히 보기</span>
        <span aria-hidden="true" className="flex-none text-[22px] leading-none text-miri-hairline-strong">
          ›
        </span>
      </button>

      {/* 서비스 소개 다시 보기 — 온보딩 재진입(miri_onboarded 초기화 후 /onboarding) */}
      <button
        type="button"
        onClick={() => {
          localStorage.removeItem('miri_onboarded')
          navigate('/onboarding')
        }}
        className="miri-focusable w-full py-1.5 text-center text-[14px] font-bold text-miri-primary"
      >
        서비스 소개 다시 보기
      </button>

      {/* ⑥ 변경 안내 캡션 ⬜ */}
      <p className="py-0.5 text-center text-[12.5px] text-miri-muted">
        매장 정보 변경·동의 철회는 전북은행 상담으로 도와드려요
      </p>

      {/* 상담 상세 팝업 — 상담 내역 항목 클릭 시 아래에서 올라옴 */}
      <BottomSheet open={detail !== null} onClose={() => setDetail(null)} title="상담 상세">
        {detail && (
          <>
            <div className="flex items-center justify-between gap-2.5">
              <span className="min-w-0 text-[17px] font-bold tracking-[-0.01em] text-miri-ink">{detail.purpose}</span>
              <span
                className="inline-flex flex-none items-center gap-1.5 text-[12.5px] font-semibold"
                style={{ color: (CONSULT_TONE[detail.status] ?? CONSULT_TONE.received).text }}
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 flex-none rounded-full"
                  style={{ background: (CONSULT_TONE[detail.status] ?? CONSULT_TONE.received).dot }}
                />
                {detail.statusLabel}
              </span>
            </div>
            <div className="rounded-xl border border-miri-hairline px-4">
              {(
                [
                  ['접수 번호', detail.id],
                  ['상담 방식', detail.method],
                  ['신청일', detail.date],
                ] as Array<[string, string]>
              ).map(([k, v], i, a) => (
                <div
                  key={k}
                  className={`flex justify-between gap-3.5 py-[13px] text-sm ${i < a.length - 1 ? 'border-b border-miri-hairline' : ''}`}
                >
                  <span className="flex-none text-miri-muted">{k}</span>
                  <span className="min-w-0 break-all text-right font-semibold text-miri-ink">{v}</span>
                </div>
              ))}
            </div>
            <p className="text-[12.5px] leading-[18px] text-miri-muted" style={{ wordBreak: 'keep-all' }}>
              {detail.status === 'done'
                ? '상담이 완료된 건이에요. 도움이 더 필요하면 언제든 다시 신청해 주세요.'
                : '전북은행 담당자가 신청 내용을 확인한 뒤 순차적으로 연락드릴 예정이에요.'}
            </p>
          </>
        )}
      </BottomSheet>
    </div>
  )
}
