import * as React from 'react';

/**
 * Quiet trust-metadata chip pinned to judgement cards. Shows source, consent
 * scope, evidence, last-update, or staff-approval — calm bank-service footnote,
 * not an AI showcase. Label-led, no sparkle.
 */
export interface EvidenceChipProps {
  /** What this chip documents. @default "source" */
  kind?: 'source' | 'consent' | 'evidence' | 'updated' | 'approval' | 'review';
  /** The value text, e.g. "카드매출, 배달정산, 리뷰 24건". */
  children: React.ReactNode;
  style?: React.CSSProperties;
}

export function EvidenceChip(props: EvidenceChipProps): JSX.Element;
