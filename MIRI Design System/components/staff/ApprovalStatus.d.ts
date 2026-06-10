import * as React from 'react';

/**
 * Human-in-the-loop status indicator. Makes the AI-draft → staff-approval →
 * contact boundary explicit; customer contact never auto-runs before approval.
 *
 * Control-room rule: default is a quiet dot + label (no pill). `variant="outline"`
 * adds a thin squared 1px outline for emphasis in the approval panel.
 */
export interface ApprovalStatusProps {
  /** @default "pending" */
  status?: 'draft' | 'pending' | 'needs-review' | 'approved' | 'rejected' | 'auto-blocked' | 'held' | 'sent';
  /** "plain" = bare dot + label (default, for dense rows); "outline" = thin squared tag. @default "plain" */
  variant?: 'plain' | 'outline';
  /** Optional owner name appended after the label. */
  assignee?: string;
  style?: React.CSSProperties;
}

export function ApprovalStatus(props: ApprovalStatusProps): JSX.Element;
