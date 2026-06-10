import * as React from 'react';

export interface DataTableColumn<Row = any> {
  key: string;
  label: React.ReactNode;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  width?: number | string;
  /** Custom cell renderer; defaults to row[key]. Use for dot+label status cells. */
  render?: (row: Row) => React.ReactNode;
}

/**
 * Staff-console table for managing / browsing / comparing / history. Separate
 * from QueueRow (triage queue) but shares the rules: selection = left rail +
 * tint, visible focus, dot+label status. State matrix: default · loading
 * (skeleton) · empty · error (+retry) · stale (banner). Sortable headers,
 * checkbox selection with indeterminate select-all.
 *
 * @startingPoint section="Forms" subtitle="Sortable, selectable table + states" viewport="760x460"
 */
export interface DataTableProps<Row = any> {
  columns: DataTableColumn<Row>[];
  rows: Row[];
  getRowId?: (row: Row, index: number) => string | number;
  /** Active sort. */
  sort?: { key: string; dir: 'asc' | 'desc' };
  onSort?: (key: string) => void;
  selectable?: boolean;
  selectedIds?: Array<string | number>;
  onSelectionChange?: (ids: Array<string | number>) => void;
  onRowClick?: (row: Row) => void;
  /** @default "default" */
  state?: 'default' | 'loading' | 'empty' | 'error' | 'stale';
  emptyText?: React.ReactNode;
  errorText?: React.ReactNode;
  onRetry?: () => void;
  /** Appended to the stale banner, e.g. "표시는 09:20 기준". */
  staleNote?: React.ReactNode;
  skeletonRows?: number;
  stickyHeader?: boolean;
  style?: React.CSSProperties;
}

export function DataTable<Row = any>(props: DataTableProps<Row>): JSX.Element;
