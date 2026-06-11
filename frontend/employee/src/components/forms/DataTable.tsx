import { useEffect, useRef } from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode } from 'react'

/**
 * MIRI DataTable — 관리·탐색·근거 비교·이력용 직원 콘솔 테이블.
 * QueueRow(주목 큐)와 구분되지만 규칙은 공유: 선택 = 좌측 레일 + 1px 링(틴트 금지),
 * 보이는 포커스, 상태 셀은 점+라벨.
 *
 * state: 'default' | 'loading'(skeleton) | 'empty' | 'error'(+retry) | 'stale'(배너).
 * 선택(selectable): 체크박스 열 + 헤더 전체 선택(indeterminate).
 * 정렬: sortable 헤더는 버튼 — 클릭 시 onSort(key).
 */
export interface DataTableColumn<Row = unknown> {
  key: string
  label: ReactNode
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
  width?: number | string
  /** 커스텀 셀 렌더러; 기본은 row[key]. 상태 셀은 점+라벨로. */
  render?: (row: Row) => ReactNode
}

export interface DataTableProps<Row = unknown> {
  columns: DataTableColumn<Row>[]
  rows: Row[]
  getRowId?: (row: Row, index: number) => string | number
  /** 활성 정렬. */
  sort?: { key: string; dir: 'asc' | 'desc' }
  onSort?: (key: string) => void
  selectable?: boolean
  selectedIds?: Array<string | number>
  onSelectionChange?: (ids: Array<string | number>) => void
  onRowClick?: (row: Row) => void
  /** @default "default" */
  state?: 'default' | 'loading' | 'empty' | 'error' | 'stale'
  emptyText?: ReactNode
  errorText?: ReactNode
  onRetry?: () => void
  /** stale 배너 뒤에 덧붙는 문구, 예: "표시는 09:20 기준". */
  staleNote?: ReactNode
  skeletonRows?: number
  stickyHeader?: boolean
  style?: CSSProperties
}

function defaultRowId<Row>(row: Row, index: number): string | number {
  const id = (row as { id?: string | number }).id
  return id != null ? id : index
}

function skel(w: number, h: number): CSSProperties {
  return {
    display: 'inline-block',
    width: `${w}px`,
    height: `${h}px`,
    borderRadius: '4px',
    background: 'linear-gradient(90deg, var(--miri-surface-cool), var(--miri-hairline), var(--miri-surface-cool))',
    backgroundSize: '200% 100%',
    animation: 'miri-skel 1.2s ease-in-out infinite',
  }
}

export function DataTable<Row = unknown>({
  columns = [],
  rows = [],
  getRowId = defaultRowId,
  sort,
  onSort,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  onRowClick,
  state = 'default',
  emptyText = '표시할 항목이 없어요',
  errorText = '데이터를 불러오지 못했어요',
  onRetry,
  staleNote,
  skeletonRows = 5,
  stickyHeader = false,
  style,
}: DataTableProps<Row>) {
  const colCount = columns.length + (selectable ? 1 : 0)
  const selSet = new Set(selectedIds)
  const allIds = rows.map(getRowId)
  const allSel = allIds.length > 0 && allIds.every((id) => selSet.has(id))
  const someSel = allIds.some((id) => selSet.has(id))
  const headRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (headRef.current) headRef.current.indeterminate = someSel && !allSel
  }, [someSel, allSel])

  const toggleAll = () => {
    if (!onSelectionChange) return
    onSelectionChange(allSel ? [] : allIds)
  }
  const toggleOne = (id: string | number) => {
    if (!onSelectionChange) return
    const n = new Set(selSet)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    onSelectionChange([...n])
  }

  const align = (a?: 'left' | 'center' | 'right'): 'left' | 'center' | 'right' =>
    a === 'right' ? 'right' : a === 'center' ? 'center' : 'left'
  const thBase: CSSProperties = {
    padding: '11px 14px',
    fontSize: '11.5px',
    fontWeight: 700,
    letterSpacing: '0.02em',
    color: 'var(--miri-muted)',
    background: 'var(--miri-surface-cool)',
    borderBottom: '1px solid var(--miri-hairline)',
    whiteSpace: 'nowrap',
    position: stickyHeader ? 'sticky' : 'static',
    top: 0,
    zIndex: 1,
  }
  const tdBase: CSSProperties = {
    padding: '13px 14px',
    fontSize: '14px',
    color: 'var(--miri-ink)',
    borderBottom: '1px solid var(--miri-hairline)',
    verticalAlign: 'middle',
  }

  const renderHeadCell = (col: DataTableColumn<Row>) => {
    const active = !!sort && sort.key === col.key
    const arrow = active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'
    return (
      <th
        key={col.key}
        scope="col"
        style={{ ...thBase, textAlign: align(col.align), width: col.width }}
        aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : col.sortable ? 'none' : undefined}
      >
        {col.sortable ? (
          <button
            type="button"
            className="miri-focusable"
            onClick={() => onSort && onSort(col.key)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              border: 0,
              background: 'transparent',
              font: 'inherit',
              fontSize: '11.5px',
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: active ? 'var(--miri-ink)' : 'var(--miri-muted)',
              cursor: 'pointer',
              padding: 0,
              flexDirection: col.align === 'right' ? 'row-reverse' : 'row',
            }}
          >
            {col.label}
            <span aria-hidden="true" style={{ fontSize: '9px', opacity: active ? 1 : 0.5 }}>
              {arrow}
            </span>
          </button>
        ) : (
          col.label
        )}
      </th>
    )
  }

  const messageRow = (content: ReactNode) => (
    <tr>
      <td colSpan={colCount} style={{ padding: '44px 16px', textAlign: 'center', borderBottom: 0 }}>
        {content}
      </td>
    </tr>
  )

  let body: ReactNode
  if (state === 'loading') {
    body = Array.from({ length: skeletonRows }).map((_, r) => (
      <tr key={r}>
        {selectable && (
          <td style={tdBase}>
            <span style={skel(14, 14)} />
          </td>
        )}
        {columns.map((c, i) => (
          <td key={c.key} style={{ ...tdBase, textAlign: align(c.align) }}>
            <span style={skel(i === 0 ? 70 : 48, 12)} />
          </td>
        ))}
      </tr>
    ))
  } else if (state === 'error') {
    body = messageRow(
      <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 600, color: 'var(--miri-ink)' }}>
          <span aria-hidden="true" style={{ width: '7px', height: '7px', borderRadius: '999px', background: 'var(--miri-risk)' }} />
          {errorText}
        </span>
        {onRetry && (
          <button
            type="button"
            className="miri-focusable"
            onClick={onRetry}
            style={{
              height: '32px',
              padding: '0 14px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--miri-hairline-strong)',
              background: 'var(--miri-surface)',
              font: 'inherit',
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--miri-ink)',
              cursor: 'pointer',
            }}
          >
            다시 시도
          </button>
        )}
      </div>
    )
  } else if (rows.length === 0 || state === 'empty') {
    body = messageRow(<span style={{ fontSize: '13.5px', color: 'var(--miri-muted)' }}>{emptyText}</span>)
  } else {
    body = rows.map((row, i) => {
      const id = getRowId(row, i)
      const selected = selSet.has(id)
      const interactive = !!onRowClick
      const onKeyDown = (e: KeyboardEvent<HTMLTableRowElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onRowClick?.(row)
        }
      }
      const onMouseEnter = (e: MouseEvent<HTMLTableRowElement>) => {
        if (interactive && !selected) e.currentTarget.style.background = 'var(--miri-surface-cool)'
      }
      const onMouseLeave = (e: MouseEvent<HTMLTableRowElement>) => {
        if (!selected) e.currentTarget.style.background = 'transparent'
      }
      return (
        <tr
          key={id}
          className={interactive ? 'miri-focusable miri-focusable--inset' : undefined}
          role={interactive ? 'button' : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-selected={selectable ? selected : undefined}
          onClick={interactive ? () => onRowClick?.(row) : undefined}
          onKeyDown={interactive ? onKeyDown : undefined}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          style={{
            background: 'transparent',
            boxShadow: selected ? 'inset 3px 0 0 var(--miri-primary), inset 0 0 0 1px var(--miri-primary)' : 'none',
            cursor: interactive ? 'pointer' : 'default',
            transition: 'background 120ms ease',
          }}
        >
          {selectable && (
            <td style={{ ...tdBase, width: '40px' }} onClick={(e) => e.stopPropagation()}>
              <input
                type="checkbox"
                aria-label="행 선택"
                checked={selected}
                onChange={() => toggleOne(id)}
                style={{ width: '15px', height: '15px', accentColor: 'var(--miri-primary)', cursor: 'pointer' }}
              />
            </td>
          )}
          {columns.map((c) => (
            <td
              key={c.key}
              style={{ ...tdBase, textAlign: align(c.align), fontVariantNumeric: c.align === 'right' ? 'tabular-nums' : 'normal' }}
            >
              {c.render ? c.render(row) : ((row as Record<string, ReactNode>)[c.key] ?? null)}
            </td>
          ))}
        </tr>
      )
    })
  }

  return (
    <div
      style={{
        fontFamily: 'var(--font-ui)',
        border: '1px solid var(--miri-hairline)',
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
        background: 'var(--miri-surface)',
        ...style,
      }}
    >
      {state === 'stale' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            padding: '8px 14px',
            fontSize: '12px',
            color: 'var(--miri-watch-text)',
            background: 'var(--miri-surface)',
            borderBottom: '1px solid var(--miri-hairline)',
          }}
        >
          <span aria-hidden="true">↻</span>업데이트 지연{staleNote ? <> · {staleNote}</> : ''}
        </div>
      )}
      <div style={{ overflowX: 'auto', overflowY: stickyHeader ? 'auto' : 'visible', maxHeight: stickyHeader ? '100%' : undefined }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 'max-content' }}>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" style={{ ...thBase, width: '40px' }}>
                  <input
                    ref={headRef}
                    type="checkbox"
                    aria-label="전체 선택"
                    checked={allSel}
                    onChange={toggleAll}
                    style={{ width: '15px', height: '15px', accentColor: 'var(--miri-primary)', cursor: 'pointer' }}
                  />
                </th>
              )}
              {columns.map(renderHeadCell)}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </div>
    </div>
  )
}

export default DataTable
