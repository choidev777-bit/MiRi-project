import * as React from 'react';

/**
 * A row in the staff 주목 차주 큐. Always carries a one-line "why look now"
 * reason alongside the score — never bare numbers — plus assignee, approval
 * status, and last contact date.
 *
 * Accessible: role="button", keyboard-operable (Enter/Space), visible focus ring,
 * aria-pressed for selection, composed aria-label. Selection = left rail + soft
 * tint (no pill). States: default · hover · selected · focus · unread · disabled.
 */
export interface QueueRowProps {
  name: string;
  /** Business segment / sub-line, e.g. "외식업 · 전주 덕진". */
  segment?: string;
  /** @default "watch" */
  state?: 'safe' | 'watch' | 'caution' | 'risk';
  /** Override the auto state label (e.g. "주의"). Falls back to the staff copy for `state`. */
  stateLabel?: string;
  /** The mandatory "why look now" sentence. */
  reason: React.ReactNode;
  score?: number | string;
  /** Signed change; positive shown in risk tone, negative in safe tone. */
  scoreDelta?: number;
  assignee?: string;
  /** @default "pending" */
  approval?: 'draft' | 'pending' | 'needs-review' | 'approved' | 'rejected' | 'auto-blocked' | 'held' | 'sent';
  lastContact?: string;
  selected?: boolean;
  /** Shows a leading marker for new/unseen rows. @default false */
  unread?: boolean;
  /** Locked / non-interactive row. @default false */
  disabled?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}

export function QueueRow(props: QueueRowProps): JSX.Element;
