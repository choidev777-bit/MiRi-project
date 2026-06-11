import type { CSSProperties } from 'react'
import type { SignalState } from '@/components/miri/SignalDot'

/**
 * MIRI SignalBadge — 항상 텍스트 라벨을 동반하는 상태 배지. 색 단독 전달 금지.
 * staff: 점+라벨(컨테이너 없음, 밀집 테이블용). customer: 외곽선 필(틴트 없음).
 * 고객 화면 최고 단계(risk)는 빨강이 아니라 차분한 은행 블루 "상담" 톤으로 완화.
 */
export interface SignalBadgeProps {
  /** 내부 상태. @default "safe" */
  state?: SignalState
  /** 문안 레지스터 선택. @default "customer" */
  audience?: 'customer' | 'staff'
  /** 자동 라벨 덮어쓰기. */
  label?: string
  size?: 'sm' | 'md'
  style?: CSSProperties
}

const COPY: Record<SignalState, { customer: string; staff: string }> = {
  safe: { customer: '좋아요', staff: '정상' },
  watch: { customer: '살펴볼 점', staff: '관찰' },
  caution: { customer: '이번 주 확인', staff: '주의' },
  risk: { customer: '도움 필요 신호', staff: '우선 개입' },
}

const TONES: Record<SignalState, { line: string; text: string }> = {
  safe: { line: 'var(--miri-safe)', text: 'var(--miri-safe-text)' },
  watch: { line: 'var(--miri-watch)', text: 'var(--miri-watch-text)' },
  caution: { line: 'var(--miri-caution)', text: 'var(--miri-caution-text)' },
  risk: { line: 'var(--miri-risk)', text: 'var(--miri-risk-text)' },
}

export function SignalBadge({ state = 'safe', audience = 'customer', label, size = 'md', style }: SignalBadgeProps) {
  const t0 = TONES[state] ?? TONES.safe
  // 고객 화면은 빨간 경보를 쓰지 않는다 — 최고 단계는 차분한 은행 블루 상담 초대.
  const t =
    audience === 'customer' && state === 'risk'
      ? { line: 'var(--miri-consult)', text: 'var(--miri-consult-text)' }
      : t0
  const text = label || COPY[state][audience]
  const fz = size === 'sm' ? '11px' : '12px'

  // Staff(관제실) 레지스터: 컨테이너 없는 점+라벨 — 밀집 테이블에서 깔끔하게.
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
      >
        <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '999px', background: t.line, flex: 'none' }} />
        {text}
      </span>
    )
  }

  // Customer 레지스터: 부드러운 외곽선 필 — 틴트 채움 없음.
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
    >
      <span aria-hidden="true" style={{ width: '6px', height: '6px', borderRadius: '999px', background: t.line, flex: 'none' }} />
      {text}
    </span>
  )
}

export default SignalBadge
