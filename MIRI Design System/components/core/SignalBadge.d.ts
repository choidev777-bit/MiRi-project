import * as React from 'react';

/**
 * State badge that always pairs color with a text label. Customer copy softens
 * internal "risk" into "도움 필요 신호"; staff copy uses operational terms.
 */
export interface SignalBadgeProps {
  /** Internal state. @default "safe" */
  state?: 'safe' | 'watch' | 'caution' | 'risk';
  /** Picks the copy register. @default "customer" */
  audience?: 'customer' | 'staff';
  /** Override the auto label text. */
  label?: string;
  size?: 'sm' | 'md';
  style?: React.CSSProperties;
}

export function SignalBadge(props: SignalBadgeProps): JSX.Element;
