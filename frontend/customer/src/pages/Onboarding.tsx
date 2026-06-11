import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { getConsent, getMe, patchConsent } from '@/api/customer'
import type { Connection } from '@/api/types'
import { Button } from '@/components/ui/button'
import PageLoader from '@/components/ui/PageLoader'
import { cn } from '@/lib/utils'

/**
 * 온보딩 4단계 (데모 HTML onboard1~4 충실 재현)
 *  1 소개(히어로 + 3기능) → 2 내 매장 확인(getMe) → 3 데이터 동의·연결(getConsent + getMe.connections)
 *  → 4 분석 중(2초) → /home.
 * "먼저 둘러볼게요"/완료 시 localStorage 'miri_onboarded'='1'. 색은 전부 var(--miri-*) 토큰.
 */

/* ===== 데모 카피 보강 맵 — 그룹 요약·항목 설명은 API에 없어 데모 문안을 로컬로 유지 ===== */
const GROUP_SUM: Record<string, string> = {
  req: '서비스 이용약관 · 개인정보 · 신용정보',
  data: '매출·정산 · 상권·공공 데이터',
  opt: '공개 운영 신호 · 혜택 알림',
}
const ITEM_DESC: Record<string, string> = {
  '서비스 이용약관': '미리 서비스 이용 기본 약관',
  '개인정보 수집·이용': '본인·사업자 식별',
  '신용정보·사업자정보 활용': '대출 보유·상환·매장 정보',
  '매출·정산 데이터': '월매출·원가·순익 흐름',
  '상권·공공 데이터': '업종 밀집도·인구·상권 변화',
  '공개 운영 신호 참고': '공개된 정보가 있을 때만 참고',
  '혜택·마케팅 알림': '지원사업·혜택·이벤트 안내',
}

/* ===== 작은 프레젠테이션 조각들 ===== */

/** 직선 체크 (데모 checkSVG) — currentColor 상속 */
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

/** MIRI 브랜드 마크(지켜보는 점) — 파랑 라운드 사각 + 동심원 */
function MiriMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="52" height="52" rx="16" fill="var(--miri-primary)" />
      <circle cx="28" cy="28" r="11" fill="var(--miri-on-dark)" />
      <circle cx="28" cy="28" r="4.8" fill="var(--miri-primary-strong)" />
    </svg>
  )
}

/** 토큰색 스피너 — .miri-spin(reduced-motion 시 CSS가 정지) 크기·색만 덮어쓴다 */
function Spinner({ size, thickness = 2 }: { size: number; thickness?: number }) {
  return (
    <span
      className="miri-spin"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderWidth: thickness,
        borderColor: 'var(--miri-hairline)',
        borderTopColor: 'var(--miri-primary)',
      }}
    />
  )
}

/** 상단 브랜드 헤더 (데모 ob-head) */
function ObHeader() {
  return (
    <div className="flex-none px-5 pb-1.5 pt-2">
      <div className="flex items-center gap-[9px]">
        <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-md bg-miri-primary-bank">
          <span className="grid h-3 w-3 place-items-center rounded-full bg-miri-on-dark">
            <span className="h-[5px] w-[5px] rounded-full bg-miri-primary-bank" />
          </span>
        </span>
        <span className="whitespace-nowrap text-sm font-bold tracking-tight text-miri-primary-bank">
          전북은행 소상공인 지원
        </span>
      </div>
    </div>
  )
}

/** CTA 위 4단계 진행 점 (데모 ob-dots) */
function StepDots({ step }: { step: number }) {
  return (
    <div className="flex items-center justify-center gap-[7px] pb-0.5" role="img" aria-label={`${step}단계 / 4단계`}>
      {[1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="h-[7px] rounded-full transition-all duration-200"
          style={{
            width: i === step ? 20 : 7,
            background: i === step ? 'var(--miri-primary-bank)' : 'var(--miri-hairline-strong)',
          }}
        />
      ))}
    </div>
  )
}

/** 하단 고정 CTA 영역 — 콘텐츠가 아래로 스크롤되며 사라지는 그라데이션 (데모 onbcta) */
function CtaZone({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="absolute inset-x-0 bottom-0 z-30 flex flex-col gap-2.5 px-5 pb-4 pt-3"
      style={{ background: 'linear-gradient(transparent, var(--miri-surface) 32%)' }}
    >
      {children}
    </div>
  )
}

/** 1단계 기능 소개 카드 (데모 feat) — 플랫, 아이콘은 은행 블루 */
function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-center gap-[13px] rounded-xl border border-miri-hairline bg-miri-surface px-4 py-[15px]">
      <span className="grid h-[38px] w-[38px] flex-none place-items-center rounded-[10px] text-miri-primary-bank">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-bold text-miri-ink">{title}</span>
        <span className="mt-0.5 block text-[12.5px] text-miri-muted">{desc}</span>
      </span>
    </div>
  )
}

/** 데이터 연결 행 — 상태는 점+라벨 (done 연결됨 / connect 연결 필요 / none 선택 참고) */
function ConnRow({ conn }: { conn: Connection }) {
  const dot =
    conn.state === 'done'
      ? 'var(--miri-safe)'
      : conn.state === 'connect'
        ? 'var(--miri-watch)'
        : 'var(--miri-hairline-strong)'
  return (
    <div className="flex min-h-[58px] items-center gap-[11px] border-b border-miri-hairline py-[11px] last:border-b-0">
      <span className="h-2 w-2 flex-none rounded-full" style={{ background: dot }} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[14.5px] font-semibold text-miri-ink">{conn.name}</span>
        <span className="text-xs leading-4 text-miri-muted">{conn.desc}</span>
      </span>
      <span className="ml-auto flex-none">
        {conn.state === 'done' ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-semibold text-miri-safe-text">
            <span className="grid h-[17px] w-[17px] place-items-center rounded-full bg-miri-safe text-miri-on-dark">
              <CheckIcon size={10} />
            </span>
            연결됨
          </span>
        ) : conn.state === 'connect' ? (
          <span className="whitespace-nowrap text-[12.5px] font-semibold text-miri-watch-text">연결 필요</span>
        ) : (
          <span className="whitespace-nowrap text-[12.5px] font-semibold text-miri-muted">선택 참고</span>
        )}
      </span>
    </div>
  )
}

/** 4단계 — 분석 중 로딩(데모 loading). 스텝 체크가 순차 완료되고 2초 뒤 onDone */
function AnalyzingScreen({ reduced, onDone }: { reduced: boolean; onDone: () => void }) {
  const LABELS = ['매출 흐름 확인', '주변 상권 비교', '도움될 만한 지원 찾기']
  const [doneCount, setDoneCount] = useState(reduced ? LABELS.length : 0)

  useEffect(() => {
    const timers: number[] = []
    if (!reduced) {
      // 데모 타이밍: 0.5s + i*0.42s 에 스텝별 체크 완료
      ;[500, 920, 1340].forEach((ms, i) => {
        timers.push(window.setTimeout(() => setDoneCount(i + 1), ms))
      })
    }
    timers.push(window.setTimeout(onDone, 2000))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [reduced, onDone])

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-[30px] py-9 text-center">
      <div className="relative mb-6 grid h-[78px] w-[78px] place-items-center">
        {!reduced && (
          <span className="absolute inset-0">
            <Spinner size={78} thickness={2.5} />
          </span>
        )}
        <MiriMark size={34} />
      </div>
      <div className="text-[19px] font-bold tracking-tight text-miri-ink">가게 상황을 함께 살펴보고 있어요</div>
      <div className="mt-2 text-[12.5px] text-miri-muted">동의한 데이터만 안전하게 확인해요</div>

      <div className="mb-4 mt-[26px] flex w-full max-w-[272px] flex-col gap-2" aria-live="polite">
        {LABELS.map((label, i) => {
          const done = i < doneCount
          return (
            <div
              key={label}
              className="flex items-center gap-3 rounded-md border border-miri-hairline bg-miri-surface px-3.5 py-3 text-left"
            >
              <span className="relative grid h-[18px] w-[18px] flex-none place-items-center">
                {done ? (
                  <span className="grid h-full w-full place-items-center rounded-full bg-miri-primary text-miri-on-dark">
                    <CheckIcon size={12} />
                  </span>
                ) : (
                  <Spinner size={18} />
                )}
              </span>
              <span
                className={cn(
                  'whitespace-nowrap text-[13.5px] font-semibold transition-colors',
                  done ? 'text-miri-ink' : 'text-miri-muted',
                )}
              >
                {label}
              </span>
            </div>
          )
        })}
      </div>
      <div className="mt-1 text-[12.5px] text-miri-muted">잠시만 기다려 주세요</div>
    </div>
  )
}

/* ===== 메인 ===== */

export default function Onboarding() {
  const navigate = useNavigate()
  const { data: me } = useAsync(getMe)
  const { data: consent } = useAsync(getConsent)

  const [step, setStep] = useState(1)
  const [storeOk, setStoreOk] = useState(false)
  const [storeNotice, setStoreNotice] = useState(false)
  /** 온보딩은 첫 동의 맥락 — 모든 그룹 미체크로 시작 (없는 키 = false) */
  const [agreed, setAgreed] = useState<Record<string, boolean>>({})
  const [opened, setOpened] = useState<Record<string, boolean>>({})

  const scrollRef = useRef<HTMLDivElement>(null)
  const reduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )

  // 단계 전환 시 스크롤 최상단
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0)
  }, [step])

  const finish = useCallback(() => {
    localStorage.setItem('miri_onboarded', '1')
    navigate('/home', { replace: true })
  }, [navigate])

  const groups = consent?.groups ?? []
  const requiredOk = groups.length > 0 && groups.filter((g) => g.required).every((g) => agreed[g.id])
  const allChecked = groups.length > 0 && groups.every((g) => agreed[g.id])

  const toggleAll = () => {
    const next = !allChecked
    setAgreed(Object.fromEntries(groups.map((g) => [g.id, next])))
  }
  const toggleGroup = (id: string) => setAgreed((m) => ({ ...m, [id]: !m[id] }))
  const toggleOpen = (id: string) => setOpened((m) => ({ ...m, [id]: !m[id] }))

  /** 3단계 CTA — 동의 상태를 거버넌스 API(⑧)에 반영하고 분석 단계로 */
  const submitConsent = () => {
    groups.forEach((g) => {
      void patchConsent({ id: g.id, agreed: !!agreed[g.id] }).catch(() => {})
    })
    setStep(4)
  }

  /* ----- 4단계: 분석 중 (헤더·CTA 없음) ----- */
  if (step === 4) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <AnalyzingScreen reduced={reduced} onDone={finish} />
      </div>
    )
  }

  /* ----- 2단계용 매장 정보 행 ----- */
  const storeRows: Array<[string, string]> = me
    ? [
        ['매장명', me.store.name],
        ['대표자', me.store.owner],
        ['업종', me.store.biz],
        ['지역', me.store.region],
        ['주소', me.store.addrMasked],
        ['사업자번호', me.store.bizNoMasked],
        ['개업일', me.store.since],
        ['거래 시작', `${me.loyalty.sinceYear}년부터 ${me.loyalty.years}년째`],
      ]
    : []

  /* ----- 3단계용 연결 진행 (필수 = ext 제외) ----- */
  const reqConns = (me?.connections ?? []).filter((c) => c.id !== 'ext')
  const nDone = reqConns.filter((c) => c.state === 'done').length
  const allConnected = reqConns.length > 0 && nDone === reqConns.length
  const connPct = reqConns.length > 0 ? Math.round((nDone / reqConns.length) * 100) : 0

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <ObHeader />

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 pb-[160px]">
        {/* ===== 1단계 — 소개 ===== */}
        {step === 1 && (
          <div className="flex flex-col gap-4">
            <div className="mt-2 flex items-center gap-2.5">
              <MiriMark size={40} />
              <span className="text-lg font-bold tracking-tight text-miri-primary">
                미리 <span className="font-medium text-miri-muted">MIRI</span>
              </span>
            </div>
            <div>
              <h1 className="text-[22px] font-bold leading-[30px] tracking-[-0.02em] text-miri-ink">
                사장님 가게 상황을
                <br />
                미리 알려드려요
              </h1>
              <p className="mt-2.5 text-sm leading-[22px] text-miri-ink-soft">
                매출·상권·운영 변화를 함께 보고, 부담이 커지기 전에 필요한 지원을 연결해 드려요.
              </p>
            </div>

            <Feature
              icon={
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <path d="M4 19V5m5 14V9m5 10v-6m5 6V7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              }
              title="매출 흐름 확인"
              desc="이번 달 매출·원가·순익을 쉽게"
            />
            <Feature
              icon={
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <path
                    d="M20 10c0 4.4-5.2 9.1-7.3 11a1 1 0 0 1-1.4 0C9.2 19.1 4 14.4 4 10a8 8 0 1 1 16 0Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              }
              title="상권 변화 확인"
              desc="주변 같은 업종과 비교해서"
            />
            <Feature
              icon={
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.8" />
                  <path
                    d="m5.7 5.7 3 3M15.3 15.3l3 3M18.3 5.7l-3 3M8.7 15.3l-3 3"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              }
              title="맞춤 지원 연결"
              desc="받을 수 있는 지원·상담을 먼저"
            />
          </div>
        )}

        {/* ===== 2단계 — 내 매장 확인 ===== */}
        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="mt-1.5">
              <h1 className="text-[22px] font-bold leading-[30px] tracking-[-0.02em] text-miri-ink">
                함께 살펴볼 매장을
                <br />
                확인해 주세요
              </h1>
              <p className="mt-2 text-sm leading-[22px] text-miri-ink-soft">전북은행에 등록된 사업자 정보를 불러왔어요.</p>
            </div>

            {!me ? (
              <PageLoader />
            ) : (
              <>
                <div className="rounded-xl border border-miri-hairline bg-miri-surface px-4 py-1">
                  {storeRows.map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-3.5 border-b border-miri-hairline py-[11px] text-sm last:border-b-0"
                    >
                      <span className="flex-none text-miri-muted">{k}</span>
                      <span className="text-right font-semibold text-miri-ink">{v}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  role="checkbox"
                  aria-checked={storeOk}
                  onClick={() => setStoreOk((v) => !v)}
                  className="miri-focusable flex w-full items-start gap-[11px] py-[11px] text-left"
                >
                  <span
                    className={cn(
                      'mt-px grid h-[22px] w-[22px] flex-none place-items-center rounded-[7px] border transition-colors',
                      storeOk
                        ? 'border-miri-primary bg-miri-primary text-miri-on-dark'
                        : 'border-miri-hairline-strong bg-miri-surface text-transparent',
                    )}
                  >
                    <CheckIcon size={13} />
                  </span>
                  <span className="text-sm font-semibold leading-5 text-miri-ink">이 매장 정보가 맞습니다</span>
                </button>

                <Button variant="ghost" fullWidth className="h-11 text-sm" onClick={() => setStoreNotice(true)}>
                  정보가 달라요
                </Button>
                {storeNotice && (
                  <p className="miri-caption text-center" role="status">
                    등록된 사업자 정보를 먼저 확인해 주세요
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {/* ===== 3단계 — 데이터 동의·연결 ===== */}
        {step === 3 && (
          <div className="flex flex-col gap-3">
            <div className="mt-1">
              <h1 className="text-[21px] font-bold leading-[29px] tracking-[-0.02em] text-miri-ink">
                정보 이용에 동의해 주세요
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-[21px] text-miri-ink-soft">
                서비스 이용에 필요한 최소한의 동의예요. 동의한 목적 안에서만 사용해요.
              </p>
            </div>

            {!consent || !me ? (
              <PageLoader />
            ) : (
              <>
                {/* 전체 동의 */}
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={allChecked}
                  onClick={toggleAll}
                  className={cn(
                    'miri-focusable flex w-full items-center gap-[11px] rounded-xl border bg-miri-surface px-4 py-3.5 text-left transition-colors',
                    allChecked ? 'border-miri-primary' : 'border-miri-hairline-strong',
                  )}
                >
                  <span
                    className={cn(
                      'grid h-[22px] w-[22px] flex-none place-items-center rounded-full border transition-colors',
                      allChecked
                        ? 'border-miri-primary bg-miri-primary text-miri-on-dark'
                        : 'border-miri-hairline-strong bg-miri-surface text-transparent',
                    )}
                  >
                    <CheckIcon size={13} />
                  </span>
                  <span className="text-base font-bold text-miri-ink">전체 동의</span>
                </button>

                {/* 동의 그룹 — 메인 row + chevron 세부 펼침 */}
                <div className="flex flex-col overflow-hidden rounded-xl border border-miri-hairline bg-miri-surface">
                  {groups.map((g, i) => (
                    <div key={g.id} className={cn(i > 0 && 'border-t border-miri-hairline')}>
                      <div className="flex min-h-[60px] items-center gap-[11px] pl-3.5 pr-1">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={!!agreed[g.id]}
                          aria-label={`${g.label} 동의`}
                          onClick={() => toggleGroup(g.id)}
                          className="miri-focusable grid flex-none place-items-center py-2"
                        >
                          <span
                            className={cn(
                              'grid h-5 w-5 place-items-center rounded-full border transition-colors',
                              agreed[g.id]
                                ? 'border-miri-primary bg-miri-primary text-miri-on-dark'
                                : 'border-miri-hairline-strong bg-miri-surface text-transparent',
                            )}
                          >
                            <CheckIcon size={12} />
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleOpen(g.id)}
                          aria-expanded={!!opened[g.id]}
                          className="miri-focusable min-w-0 flex-1 py-2 text-left"
                        >
                          <span className="flex items-center gap-[7px] text-[15px] font-semibold text-miri-ink">
                            {g.label}
                            <span
                              className={cn(
                                'text-[11px] font-bold',
                                g.required ? 'text-miri-primary-strong' : 'text-miri-muted',
                              )}
                            >
                              {g.required ? '필수' : '선택'}
                            </span>
                          </span>
                          <span className="block truncate text-[12.5px] text-miri-muted">
                            {GROUP_SUM[g.id] ?? g.items.map((it) => it.name).join(' · ')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleOpen(g.id)}
                          aria-label={`${g.label} 세부 항목`}
                          className={cn(
                            'miri-focusable flex-none px-3 py-2 text-[19px] leading-none transition-transform',
                            opened[g.id] ? 'rotate-90 text-miri-muted' : 'text-miri-hairline-strong',
                          )}
                        >
                          ›
                        </button>
                      </div>
                      {opened[g.id] && (
                        <div className="flex flex-col gap-[9px] pb-3 pl-[45px] pr-4 pt-0.5">
                          {g.items.map((item) => (
                            <div key={item.name} className="flex flex-col gap-px">
                              <span className="text-[13px] font-semibold text-miri-ink-soft">{item.name}</span>
                              {ITEM_DESC[item.name] && (
                                <span className="text-xs text-miri-muted">{ITEM_DESC[item.name]}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <p className="miri-caption mx-0.5">선택 항목은 동의하지 않아도 서비스를 이용할 수 있어요.</p>

                {/* 데이터 연결 */}
                <div className="mt-1">
                  <div className="text-[15px] font-bold text-miri-ink">데이터를 연결해요</div>
                  <p className="mt-1 text-[12.5px] leading-[18px] text-miri-muted">
                    필요한 정보만 연결하고, 공개 정보는 선택적으로 참고해요.
                  </p>
                </div>

                <div className="rounded-md border border-miri-hairline bg-miri-surface px-3.5 py-3">
                  <div className="mb-[9px] flex items-baseline justify-between gap-2.5">
                    <span className="flex-none whitespace-nowrap text-[13.5px] font-bold text-miri-ink">
                      필수 데이터 {nDone}/{reqConns.length}
                      {allConnected ? ' 연결 완료' : ' 연결'}
                    </span>
                    <span
                      className={cn(
                        'truncate text-right text-xs',
                        allConnected ? 'text-miri-safe-text' : 'text-miri-muted',
                      )}
                    >
                      {allConnected ? '함께 살펴볼 준비가 됐어요' : '남은 항목을 연결해 주세요'}
                    </span>
                  </div>
                  <div className="h-[5px] overflow-hidden rounded-full bg-miri-hairline">
                    {/* 진행 막대 채움 — 틴트 허용 예외(진행 막대 전용) */}
                    <span
                      className="block h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${connPct}%`,
                        background: allConnected ? 'var(--miri-safe)' : 'var(--miri-primary)',
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-miri-hairline bg-miri-surface px-4 py-0.5">
                  {me.connections.map((c) => (
                    <ConnRow key={c.id} conn={c} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* ===== 하단 CTA ===== */}
      {step === 1 && (
        <CtaZone>
          <StepDots step={1} />
          <Button fullWidth onClick={() => setStep(2)}>
            시작하기
          </Button>
          <button
            type="button"
            onClick={finish}
            className="miri-focusable self-center p-1 text-[13px] text-miri-muted"
          >
            먼저 둘러볼게요
          </button>
        </CtaZone>
      )}

      {step === 2 && (
        <CtaZone>
          <StepDots step={2} />
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              className="flex-[0_0_32%] text-miri-muted"
              aria-label="이전 단계"
              onClick={() => setStep(1)}
            >
              이전
            </Button>
            <Button className="flex-1" disabled={!storeOk || !me} onClick={() => setStep(3)}>
              맞아요, 다음으로
            </Button>
          </div>
        </CtaZone>
      )}

      {step === 3 && (
        <CtaZone>
          <div className="flex flex-col gap-[7px]">
            <div className="flex items-center justify-between gap-2.5 whitespace-nowrap text-xs">
              <span className="font-bold text-miri-ink">3/4 정보 동의·연결</span>
              <span className="text-miri-muted">다음 · 분석 시작</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-miri-hairline">
              <span className="block h-full w-3/4 rounded-full bg-miri-primary" />
            </div>
          </div>
          <p className="miri-caption text-center">동의한 데이터만 함께 살펴볼 때 사용해요</p>
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              className="flex-[0_0_32%] text-miri-muted"
              aria-label="이전 단계"
              onClick={() => setStep(2)}
            >
              이전
            </Button>
            <Button className="flex-1" disabled={!requiredOk} onClick={submitConsent}>
              동의하고 연결하기
            </Button>
          </div>
        </CtaZone>
      )}
    </div>
  )
}
