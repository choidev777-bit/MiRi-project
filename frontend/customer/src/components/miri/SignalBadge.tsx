import * as React from 'react'

/**
 * MIRI SignalBadge — 색 단독으로 상태를 말하지 않는다: 항상 점 + 텍스트 라벨.
 * customer 문안은 내부 'risk'를 "도움 필요 신호"로 완화하고, 최고 단계도
 * 빨강이 아닌 공식 은행 블루(consult 톤)의 상담 초대로 그린다.
 * (이식 원본: DS components/core/SignalBadge.jsx + .d.ts)
 */
export interface SignalBadgeProps extends React.ComponentPropsWithoutRef<'span'> {
  /** 내부 상태. @default "safe" */
  state?: 'safe' | 'watch' | 'caution' | 'risk'
  /** 문안 레지스터. @default "customer" */
  audience?: 'customer' | 'staff'
  /** 자동 문안 대신 쓸 라벨. */
  label?: string
  size?: 'sm' | 'md'
  /** 아웃라인 필 없이 점+라벨만(테두리·면 없음). */
  bare?: boolean
}

const COPY: Record<NonNullable<SignalBadgeProps['state']>, { customer: string; staff: string }> = {
  safe: { customer: '좋아요', staff: '정상' },
  watch: { customer: '살펴볼 점', staff: '관찰' },
  caution: { customer: '이번 주 확인', staff: '주의' },
  risk: { customer: '도움 필요 신호', staff: '우선 개입' },
}

const TONES: Record<NonNullable<SignalBadgeProps['state']>, { line: string; text: string }> = {
  safe: { line: 'var(--miri-safe)', text: 'var(--miri-safe-text)' },
  watch: { line: 'var(--miri-watch)', text: 'var(--miri-watch-text)' },
  caution: { line: 'var(--miri-caution)', text: 'var(--miri-caution-text)' },
  risk: { line: 'var(--miri-risk)', text: 'var(--miri-risk-text)' },
}

export function SignalBadge({
  state = 'safe',
  audience = 'customer',
  label,
  size = 'md',
  bare = false,
  style,
  ...rest
}: SignalBadgeProps) {
  const t0 = TONES[state] ?? TONES.safe
  // 고객 화면은 빨간 경광등을 켜지 않는다 — 최고 단계는 차분한 은행 블루의
  // "상담으로 확인" 초대로 재구성한다.
  const t =
    audience === 'customer' && state === 'risk'
      ? { line: 'var(--miri-consult)', text: 'var(--miri-consult-text)' }
      : t0
  const text = label ?? (COPY[state] ? COPY[state][audience] : state)
  const fz = size === 'sm' ? '11px' : '12px'

  // 아웃라인 필 제거 — 점+라벨만(톤 텍스트 색 유지). 데모 '상태=점+라벨' 규칙.
  if (bare) {
    return (
      <span
        style={{
          fontFamily: 'var(--font-ui)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          color: t.text,
          fontSize: fz,
          fontWeight: 600,
          letterSpacing: '0.01em',
          lineHeight: 1.4,
          whiteSpace: 'nowrap',
          ...style,
        }}
        {...rest}
      >
        <span
          aria-hidden="true"
          style={{ width: '6px', height: '6px', borderRadius: '999px', background: t.line, flex: 'none' }}
        />
        {text}
      </span>
    )
  }

  // 직원(관제) 레지스터: 컨테이너 없는 점 + 라벨 — 밀도 높은 표에서 깔끔하게 읽힌다.
  if (audience === 'staff') {
    return (
      <span
        style={{
          fontFamily: 'var(--font-ui)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
          color: 'var(--miri-ink)',
          fontSize: fz,
          fontWeight: 600,
          letterSpacing: '0.005em',
          lineHeight: 1.4,
          whiteSpace: 'nowrap',
          ...style,
        }}
        {...rest}
      >
        <span
          aria-hidden="true"
          style={{ width: '8px', height: '8px', borderRadius: '999px', background: t.line, flex: 'none' }}
        />
        {text}
      </span>
    )
  }

  // 고객(가게 코치) 레지스터: 틴트 없는 아웃라인 필 — 면 채움 금지.
  const pad = size === 'sm' ? '3px 9px' : '4px 11px'
  return (
    <span
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        background: 'var(--miri-surface)',
        color: t.text,
        padding: pad,
        borderRadius: 'var(--radius-pill)',
        border: `1.5px solid ${t.line}`,
        fontSize: fz,
        fontWeight: 600,
        letterSpacing: '0.01em',
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
        ...style,
      }}
      {...rest}
    >
      <span
        aria-hidden="true"
        style={{ width: '6px', height: '6px', borderRadius: '999px', background: t.line, flex: 'none' }}
      />
      {text}
    </span>
  )
}
