import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getConsent, getMe, patchConsentItem, postConnect } from '@/api/customer'
import { Button } from '@/components/ui/button'
import PageLoader from '@/components/ui/PageLoader'
import type { Connection, ConsentGroup, ConsentItem } from '@/api/types'

/**
 * A5-1. 동의 범위 상세 — 데모 screenConsentDetail 재현 + 그룹형 동의(consentGroups) 펼침.
 * 필수 그룹은 잠금(변경 불가 표시 + 설명), 선택 그룹은 토글 스위치(patchConsent 낙관적 갱신).
 * 토글도 색 단독 금지 — '동의함/동의 안 함' 라벨 병기. 연결 안 된 데이터 소스는 "연결하기"(postConnect).
 */

function CheckIcon({ size = 10 }: { size?: number }) {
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

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

/** 토글 스위치 — 켜짐=액션 블루(선택 상태이지 신호색 아님), 라벨은 호출부에서 병기 */
function ToggleSwitch({
  checked,
  disabled,
  label,
  onToggle,
}: {
  checked: boolean
  disabled?: boolean
  label: string
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className="miri-focusable relative h-[26px] w-11 flex-none cursor-pointer rounded-full border-0 transition-colors duration-150 disabled:cursor-default disabled:opacity-55"
      style={{ background: checked ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)' }}
    >
      <span
        aria-hidden="true"
        className="absolute top-[3px] h-5 w-5 rounded-full bg-miri-surface transition-[left] duration-150"
        style={{ left: checked ? '21px' : '3px' }}
      />
    </button>
  )
}

export default function ConsentDetail() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState<ConsentGroup[] | null>(null)
  const [conns, setConns] = useState<Connection[] | null>(null)
  const [savingItem, setSavingItem] = useState<string | null>(null)
  const [connecting, setConnecting] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    Promise.all([getConsent(), getMe()]).then(([c, m]) => {
      if (alive) {
        setGroups(c.groups)
        setConns(m.connections)
      }
    })
    return () => {
      alive = false
    }
  }, [])

  if (!groups || !conns) return <PageLoader />

  /** 선택 동의 항목 개별 토글 — 낙관적 갱신 후 서버 응답으로 동기화, 실패 시 롤백 */
  const toggleItem = (g: ConsentGroup, item: ConsentItem) => {
    if (g.required || savingItem) return
    const next = !item.agreed
    const flip = (val: boolean) =>
      setGroups((prev) =>
        prev!.map((x) =>
          x.id === g.id
            ? { ...x, items: x.items.map((it) => (it.id === item.id ? { ...it, agreed: val } : it)) }
            : x,
        ),
      )
    flip(next)
    setSavingItem(item.id)
    patchConsentItem({ id: item.id, agreed: next })
      .then((res) => setGroups(res.groups))
      .catch(() => flip(!next))
      .finally(() => setSavingItem(null))
  }

  /** 미연결 데이터 소스 연결 — postConnect 후 상태 갱신 */
  const connect = (c: Connection) => {
    if (connecting) return
    setConnecting(c.id)
    postConnect({ id: c.id })
      .then((res) => setConns((prev) => prev!.map((x) => (x.id === c.id ? res.connection : x))))
      .catch(() => undefined)
      .finally(() => setConnecting(null))
  }

  return (
    <div className="flex flex-col gap-[13px]">
      {/* 타이틀 행 — 뒤로(/info) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="뒤로"
          onClick={() => navigate('/info')}
          className="miri-focusable rounded-md pr-1 text-[22px] leading-none text-miri-ink"
        >
          ‹
        </button>
        <div className="min-w-0">
          <h1 className="text-[21px] font-bold tracking-[-0.02em] text-miri-ink">동의 범위</h1>
          <div className="mt-0.5 text-[13px] text-miri-muted">동의한 항목을 모아 보여드려요</div>
        </div>
      </div>

      {/* 리드 — 데모 card.soft 문안 */}
      <section>
        <p className="text-[16px] font-bold leading-6 tracking-[-0.01em] text-miri-ink">
          동의한 목적 안에서만 살펴봐요
        </p>
        <p className="mt-2 text-[14.5px] leading-[22px] text-miri-ink-soft" style={{ textWrap: 'pretty' }}>
          MiRi는 아래 동의 범위를 벗어난 데이터는 보지 않아요. 선택 동의는 여기서 언제든 바꿀 수 있어요.
        </p>
      </section>

      {/* 동의 그룹 펼침 — 필수=잠금, 선택=토글(라벨 병기) */}
      {groups.map((g) => (
        <section key={g.id} className="rounded-xl border border-miri-hairline bg-miri-surface p-[18px] pb-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-miri-ink">
                {g.label} · {g.items.length}개
              </div>
              <div className="mt-0.5 text-xs text-miri-muted">
                {g.required ? '서비스 이용에 꼭 필요한 동의예요' : '원할 때 켜고 끌 수 있어요'}
              </div>
            </div>
            {g.required && (
              <span className="inline-flex flex-none items-center gap-1.5 text-[12.5px] font-semibold text-miri-muted">
                <LockIcon />
                동의함 · 변경 불가
              </span>
            )}
          </div>

          {g.required && (
            <p className="mt-2 text-xs leading-[17px] text-miri-muted" style={{ textWrap: 'pretty' }}>
              필수 동의는 여기서 바꿀 수 없어요. 철회가 필요하면 전북은행 상담으로 도와드려요.
            </p>
          )}

          {/* 그룹 항목 — 필수=동의 표시(잠금) · 선택=항목별 토글(개별 동의) */}
          <div className="mt-2">
            {g.items.map((item, i) => (
              <div
                key={item.id}
                className={`flex items-center gap-[11px] py-[11px] ${
                  i < g.items.length - 1 ? 'border-b border-miri-hairline' : ''
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 flex-none rounded-full"
                  style={{ background: item.agreed ? 'var(--miri-safe)' : 'var(--miri-hairline-strong)' }}
                />
                <span className="min-w-0 flex-1 text-[14.5px] font-semibold text-miri-ink">{item.name}</span>
                {g.required ? (
                  <span className="inline-flex flex-none items-center gap-1.5 whitespace-nowrap text-[12.5px] font-semibold text-miri-safe-text">
                    <i className="grid h-[17px] w-[17px] flex-none place-items-center rounded-full bg-miri-safe text-miri-on-dark not-italic">
                      <CheckIcon size={10} />
                    </i>
                    동의
                  </span>
                ) : (
                  <span className="inline-flex flex-none items-center gap-2">
                    <span
                      className={`text-[12.5px] font-semibold ${item.agreed ? 'text-miri-ink-soft' : 'text-miri-muted'}`}
                    >
                      {item.agreed ? '동의' : '미동의'}
                    </span>
                    <ToggleSwitch
                      checked={item.agreed}
                      disabled={savingItem === item.id}
                      label={`${item.name} ${item.agreed ? '동의' : '미동의'}`}
                      onToggle={() => toggleItem(g, item)}
                    />
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* 데이터 연결 — 미연결 소스는 "연결하기" (postConnect) */}
      <section className="rounded-xl border border-miri-hairline bg-miri-surface px-[18px] py-2">
        <div className="pt-2 text-[13px] font-bold text-miri-ink">데이터 연결</div>
        {conns.map((c, i) => (
          <div
            key={c.id}
            className={`flex min-h-[58px] items-center gap-[11px] py-[11px] ${
              i < conns.length - 1 ? 'border-b border-miri-hairline' : ''
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 flex-none rounded-full"
              style={{ background: c.state === 'done' ? 'var(--miri-safe)' : 'var(--miri-hairline-strong)' }}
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
                  연결 완료
                </span>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={connecting === c.id}
                  onClick={() => connect(c)}
                >
                  연결하기
                </Button>
              )}
            </span>
          </div>
        ))}
      </section>

      {/* 안내 캡션 ⬜ */}
      <p className="py-0.5 text-center text-[12.5px] text-miri-muted">
        동의 변경·철회는 전북은행 상담으로 도와드려요
      </p>
    </div>
  )
}
