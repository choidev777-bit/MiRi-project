import * as React from 'react'
import { SignalBadge } from './SignalBadge'
import { EvidenceChip, type EvidenceChipProps } from './EvidenceChip'
import { Button } from '@/components/ui/button'

/**
 * MIRI SignalCard — 고객 추천 카드의 고정 구조:
 * 1) 상태 배지  2) 한 줄 판단  3) 쉬운 말 이유 2~3개
 * 4) 출처/동의 칩  5) 다음 행동 CTA.
 * 플랫 카드: 흰 면 + 12px 라운드 + 1px 헤어라인, 그림자 없음.
 *
 * 상태 매트릭스:
 *  - variant: "default" | "compact" (타일용 타이트 패딩)
 *  - empty: 보여줄 신호 없음 — 차분한 플레이스홀더
 *  - stale: 데이터 지연 — 조용한 "업데이트 지연" 노트 (숨기지 않음)
 *  - consentMissing: 동의 필요 — 근거 대신 부드러운 동의 안내
 *  - approvalPending: HITL 노트 — "직원 확인 후 안내"
 * (이식 원본: DS components/customer/SignalCard.jsx + .d.ts)
 */
export interface SignalCardProps {
  /** @default "safe" */
  state?: 'safe' | 'watch' | 'caution' | 'risk'
  /** 한 줄 판단, 예: "이번 주 가게 흐름이 안정적이에요" */
  title: React.ReactNode
  /** 쉬운 말 이유 2~3개 */
  reasons?: string[]
  /** 근거 칩: { kind, text } */
  evidence?: Array<{ kind?: EvidenceChipProps['kind']; text: string }>
  ctaLabel?: string
  onCta?: () => void
  secondaryLabel?: string
  onSecondary?: () => void
  /** "default" | "compact" (타일용). @default "default" */
  variant?: 'default' | 'compact'
  /** 보여줄 신호 없음 — 차분한 플레이스홀더 렌더. @default false */
  empty?: boolean
  emptyText?: string
  emptySub?: string
  /** 데이터 지연 — 조용한 "업데이트 지연" 노트. @default false */
  stale?: boolean
  /** 예: "6월 6일" — stale 노트 뒤에 붙는 기준 시점 */
  staleNote?: string
  /** 동의 필요 — 근거 대신 부드러운 동의 안내 + 동의 CTA. @default false */
  consentMissing?: boolean
  consentText?: string
  /** HITL 노트("신청 전 직원이 함께 확인") 표시. @default false */
  approvalPending?: boolean
  style?: React.CSSProperties
}

export function SignalCard({
  state = 'safe',
  title,
  reasons = [],
  evidence = [],
  ctaLabel,
  onCta,
  secondaryLabel,
  onSecondary,
  variant = 'default',
  empty = false,
  emptyText = '아직 살펴볼 신호가 없어요',
  emptySub = '새로운 변화가 보이면 MiRi가 먼저 알려드릴게요.',
  stale = false,
  staleNote,
  consentMissing = false,
  consentText = '이 신호를 보려면 매출·정산 분석 동의가 필요해요.',
  approvalPending = false,
  style,
}: SignalCardProps) {
  const compact = variant === 'compact'
  const pad = compact ? '16px' : '20px'
  const gap = compact ? '10px' : '14px'

  const shell: React.CSSProperties = {
    fontFamily: 'var(--font-ui)',
    background: 'var(--miri-surface)',
    border: '1px solid var(--miri-hairline)',
    borderRadius: 'var(--radius-xl)',
    boxShadow: 'var(--shadow-card)',
    padding: pad,
    display: 'flex',
    flexDirection: 'column',
    gap,
    ...style,
  }

  /* ---- Empty: 보여줄 판단이 없음 ---- */
  if (empty) {
    return (
      <div style={{ ...shell, alignItems: 'flex-start', gap: '6px' }}>
        <SignalBadge state="safe" audience="customer" label="확인 완료" style={{ alignSelf: 'flex-start' }} />
        <div
          style={{
            fontSize: compact ? '15px' : '17px',
            fontWeight: 700,
            color: 'var(--miri-ink)',
            marginTop: '6px',
            textWrap: 'pretty',
          }}
        >
          {emptyText}
        </div>
        <div style={{ fontSize: '13px', lineHeight: '20px', color: 'var(--miri-muted)', textWrap: 'pretty' }}>
          {emptySub}
        </div>
      </div>
    )
  }

  return (
    <div style={shell}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <SignalBadge state={state} audience="customer" />
        {stale && (
          <span
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--miri-muted)' }}
          >
            <span aria-hidden="true">↻</span>
            업데이트 지연{staleNote ? ` · ${staleNote} 기준` : ''}
          </span>
        )}
      </div>

      <div
        style={{
          fontSize: 'var(--type-h2-size)',
          lineHeight: 'var(--type-h2-line)',
          fontWeight: 700,
          letterSpacing: 'var(--type-h2-tracking)',
          color: 'var(--miri-ink)',
          textWrap: 'pretty',
        }}
      >
        {title}
      </div>

      {/* ---- 동의 필요: 근거 대신 부드러운 동의 안내 ---- */}
      {consentMissing ? (
        <div
          style={{
            fontSize: '13px',
            lineHeight: '20px',
            color: 'var(--miri-ink-soft)',
            background: 'var(--miri-surface)',
            border: '1px solid var(--miri-hairline-strong)',
            borderRadius: 'var(--radius-md)',
            padding: '12px 14px',
            textWrap: 'pretty',
          }}
        >
          <span aria-hidden="true" style={{ marginRight: '6px' }}>
            ✓
          </span>
          {consentText}
        </div>
      ) : (
        <>
          {reasons.length > 0 && (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {reasons.map((r, i) => (
                <li
                  key={i}
                  style={{ display: 'flex', gap: '8px', fontSize: '14px', lineHeight: '21px', color: 'var(--miri-ink-soft)' }}
                >
                  <span aria-hidden="true" style={{ color: 'var(--miri-primary-action)', marginTop: '1px' }}>
                    ·
                  </span>
                  <span style={{ textWrap: 'pretty' }}>{r}</span>
                </li>
              ))}
            </ul>
          )}

          {evidence.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {evidence.map((e, i) => (
                <EvidenceChip key={i} kind={e.kind}>
                  {e.text}
                </EvidenceChip>
              ))}
            </div>
          )}
        </>
      )}

      {/* ---- HITL 노트: 아무것도 자동으로 결정되지 않는다 ---- */}
      {approvalPending && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', color: 'var(--miri-muted)' }}>
          <span
            aria-hidden="true"
            style={{ width: '5px', height: '5px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', flex: 'none' }}
          />
          신청 전 전북은행 직원이 함께 확인해 드려요.
        </div>
      )}

      {(ctaLabel || secondaryLabel || consentMissing) && (
        <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}>
          {consentMissing ? (
            <Button variant="primary" fullWidth onClick={onCta}>
              {ctaLabel || '동의하고 보기'}
            </Button>
          ) : (
            <>
              {ctaLabel && (
                <Button variant="primary" fullWidth={!secondaryLabel} onClick={onCta}>
                  {ctaLabel}
                </Button>
              )}
              {secondaryLabel && (
                <Button variant="secondary" onClick={onSecondary}>
                  {secondaryLabel}
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
