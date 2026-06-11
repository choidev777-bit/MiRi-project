import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { SignalBadge } from '@/components/miri/SignalBadge'
import { ApprovalStatus, type ApprovalStatusValue } from '@/components/miri/ApprovalStatus'
import type { SignalState } from '@/components/miri/SignalDot'

/**
 * MIRI QueueRow — 주목 차주 큐의 한 행. 숫자만 던지지 않는다: 항상 한 줄
 * "지금 봐야 하는 이유"를 점수 옆에 동반하고, 담당자·승인 상태·최근 접촉을 표시.
 *
 * 접근성: role="button", 키보드 조작(Enter/Space), 보이는 포커스 링,
 * aria-pressed 선택 상태, 합성 aria-label. 선택 = 좌측 3px 블루 레일 + 1px 링
 * (틴트·필 금지). 상태: default · hover · selected · focus · unread · disabled.
 */
export interface QueueRowProps {
  name: string
  /** 업종/지역 서브라인, 예: "외식업 · 전주 덕진". */
  segment?: string
  /** @default "watch" */
  state?: SignalState
  /** 자동 상태 라벨 덮어쓰기 (예: "주의"). */
  stateLabel?: string
  /** 필수 "지금 봐야 하는 이유" 한 줄. */
  reason: ReactNode
  score?: number | string
  /** 부호 있는 변화량; 양수는 risk 톤, 음수는 safe 톤. */
  scoreDelta?: number
  assignee?: string
  /** @default "pending" */
  approval?: ApprovalStatusValue
  lastContact?: string
  selected?: boolean
  /** 새 항목 마커 표시. @default false */
  unread?: boolean
  /** 잠김/비인터랙티브 행. @default false */
  disabled?: boolean
  onClick?: () => void
  style?: CSSProperties
}

export function QueueRow({
  name,
  segment,
  state = 'watch',
  stateLabel,
  reason,
  score,
  scoreDelta,
  assignee,
  approval = 'pending',
  lastContact,
  selected = false,
  unread = false,
  disabled = false,
  onClick,
  style,
}: QueueRowProps) {
  const deltaColor =
    scoreDelta == null ? 'var(--miri-muted)' : scoreDelta > 0 ? 'var(--miri-risk-text)' : 'var(--miri-safe-text)'

  const interactive = !disabled && !!onClick
  const activate = () => {
    if (interactive && onClick) onClick()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive || !onClick) return
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault()
      onClick()
    }
  }

  // SR 사용자가 셀 더미가 아닌 한 호흡의 요약을 듣도록 합성.
  const ariaLabel = [
    name,
    segment,
    stateLabel || state,
    typeof reason === 'string' ? reason : null,
    score != null ? `관찰 점수 ${score}` : null,
  ]
    .filter(Boolean)
    .join(', ')

  const onMouseEnter = (e: MouseEvent<HTMLDivElement>) => {
    if (interactive && !selected) e.currentTarget.style.background = 'var(--miri-surface-cool)'
  }
  const onMouseLeave = (e: MouseEvent<HTMLDivElement>) => {
    if (!selected) e.currentTarget.style.background = 'var(--miri-surface)'
  }

  return (
    <div
      className={'miri-row miri-focusable miri-focusable--inset' + (unread ? ' is-unread' : '')}
      role="button"
      tabIndex={interactive ? 0 : -1}
      aria-pressed={interactive ? selected : undefined}
      aria-disabled={disabled || undefined}
      aria-label={ariaLabel}
      onClick={activate}
      onKeyDown={onKeyDown}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{
        fontFamily: 'var(--font-ui)',
        display: 'grid',
        gridTemplateColumns: '200px 1fr 96px 150px',
        alignItems: 'center',
        gap: '16px',
        minHeight: 'var(--layout-table-row)',
        padding: '12px 18px',
        background: 'var(--miri-surface)',
        borderBottom: '1px solid var(--miri-hairline)',
        borderLeft: selected ? '3px solid var(--miri-primary)' : '3px solid transparent',
        boxShadow: selected ? 'inset 0 0 0 1px var(--miri-primary)' : 'none',
        cursor: interactive ? 'pointer' : 'default',
        opacity: disabled ? 0.55 : 1,
        transition: 'background 120ms ease',
        ...style,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {unread && (
            <span
              aria-hidden="true"
              title="새 항목"
              style={{ width: '7px', height: '7px', borderRadius: '999px', background: 'var(--miri-primary)', flex: 'none' }}
            />
          )}
          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--miri-ink)' }}>{name}</span>
          <SignalBadge state={state} audience="staff" label={stateLabel} size="sm" />
        </div>
        <div style={{ fontSize: '12px', color: 'var(--miri-muted)', marginTop: '3px' }}>{segment}</div>
      </div>

      <div style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--miri-ink-soft)', textWrap: 'pretty' }}>{reason}</div>

      <div style={{ textAlign: 'right' }}>
        <div
          style={{
            fontFamily: 'var(--font-number)',
            fontSize: '20px',
            fontWeight: 700,
            color: 'var(--miri-ink)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {score}
        </div>
        {scoreDelta != null && (
          <div style={{ fontSize: '12px', fontWeight: 600, color: deltaColor, fontVariantNumeric: 'tabular-nums' }}>
            <span aria-hidden="true">{scoreDelta > 0 ? '▲' : '▼'}</span> {Math.abs(scoreDelta)}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
        <ApprovalStatus status={approval} assignee={assignee} />
        {lastContact && <span style={{ fontSize: '11px', color: 'var(--miri-muted)' }}>최근 접촉 {lastContact}</span>}
      </div>
    </div>
  )
}

export default QueueRow
