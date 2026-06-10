import * as React from 'react';

/**
 * Customer recommendation card with the fixed MIRI structure: badge → one-line
 * judgement → plain reasons → evidence chips → next-action CTA.
 *
 * States: default · compact (tiles) · empty (no signal) · stale (data behind) ·
 * consentMissing (soft consent ask) · approvalPending (HITL note). Customer copy
 * never exposes 위험/부실/연체 — risk is softened to "도움 필요 신호".
 *
 * @startingPoint section="Customer" subtitle="Customer signal / coaching card" viewport="380x320"
 */
export interface SignalCardProps {
  /** @default "safe" */
  state?: 'safe' | 'watch' | 'caution' | 'risk';
  /** One-line judgement, e.g. "이번 주 가게 흐름이 안정적이에요". */
  title: React.ReactNode;
  /** 2–3 plain-language reasons. */
  reasons?: string[];
  /** Evidence chips: { kind, text }. */
  evidence?: Array<{ kind?: 'source' | 'consent' | 'evidence' | 'updated' | 'approval' | 'review' | 'ai'; text: string }>;
  ctaLabel?: string;
  onCta?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** "default" | "compact" (tighter, for signal tiles). @default "default" */
  variant?: 'default' | 'compact';
  /** No signal to show — renders a calm placeholder. @default false */
  empty?: boolean;
  emptyText?: string;
  emptySub?: string;
  /** Data is behind — shows a quiet "업데이트 지연" note. @default false */
  stale?: boolean;
  /** e.g. "6월 6일" — appended to the stale note. */
  staleNote?: string;
  /** Needs consent — replaces evidence with a soft consent ask + consent CTA. @default false */
  consentMissing?: boolean;
  consentText?: string;
  /** Shows the HITL note ("신청 전 직원이 함께 확인"). @default false */
  approvalPending?: boolean;
  style?: React.CSSProperties;
}

export function SignalCard(props: SignalCardProps): JSX.Element;
