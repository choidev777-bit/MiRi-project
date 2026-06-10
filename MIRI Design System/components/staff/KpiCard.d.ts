import * as React from 'react';

/**
 * Staff dashboard KPI card — number plus labeled change and a meta line.
 * Low radius, clear border, minimal shadow for data density.
 */
export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  unit?: string;
  /** Change text, e.g. "▲ 3" or "+8.4%". */
  delta?: string;
  /** Color register for the delta. @default "neutral" */
  deltaTone?: 'up' | 'down' | 'neutral';
  /** Caption under the number (source, period…). */
  meta?: React.ReactNode;
  /** Filled navy emphasis variant for the headline KPI. */
  accent?: boolean;
  style?: React.CSSProperties;
}

export function KpiCard(props: KpiCardProps): JSX.Element;
