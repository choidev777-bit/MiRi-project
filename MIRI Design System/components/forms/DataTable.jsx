import React from 'react';

/**
 * MIRI DataTable — the staff-console table for managing, browsing, comparing
 * evidence, and history. Distinct from QueueRow (the triage queue): the table
 * is for scanning & sorting many records, but it SHARES the rules — selection =
 * left rail + tint (no pill), visible focus, dot+label status cells.
 *
 * columns: [{ key, label, align?, sortable?, width?, render?(row) }]
 * State matrix via `state`: 'default' | 'loading' | 'empty' | 'error' | 'stale'.
 *  - loading → skeleton rows
 *  - empty   → centred message
 *  - error   → message + retry
 *  - stale   → a thin "업데이트 지연" banner above live rows
 * Selection (selectable): checkbox column + header select-all (indeterminate).
 * Sorting: sortable headers are buttons with an arrow; click → onSort(key).
 */
export function DataTable({
  columns = [],
  rows = [],
  getRowId = (r, i) => (r.id != null ? r.id : i),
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
}) {
  const colCount = columns.length + (selectable ? 1 : 0);
  const selSet = new Set(selectedIds);
  const allIds = rows.map(getRowId);
  const allSel = allIds.length > 0 && allIds.every((id) => selSet.has(id));
  const someSel = allIds.some((id) => selSet.has(id));
  const headRef = React.useRef(null);
  React.useEffect(() => { if (headRef.current) headRef.current.indeterminate = someSel && !allSel; }, [someSel, allSel]);

  const toggleAll = () => { if (!onSelectionChange) return; onSelectionChange(allSel ? [] : allIds); };
  const toggleOne = (id) => { if (!onSelectionChange) return; const n = new Set(selSet); n.has(id) ? n.delete(id) : n.add(id); onSelectionChange([...n]); };

  const align = (a) => (a === 'right' ? 'right' : a === 'center' ? 'center' : 'left');
  const thBase = { padding: '11px 14px', fontSize: '11.5px', fontWeight: 700, letterSpacing: '0.02em', color: 'var(--miri-muted)', background: 'var(--miri-surface-cool)', borderBottom: '1px solid var(--miri-hairline)', whiteSpace: 'nowrap', position: stickyHeader ? 'sticky' : 'static', top: 0, zIndex: 1 };
  const tdBase = { padding: '13px 14px', fontSize: '14px', color: 'var(--miri-ink)', borderBottom: '1px solid var(--miri-hairline)', verticalAlign: 'middle' };

  const renderHeadCell = (col) => {
    const arrow = sort && sort.key === col.key ? (sort.dir === 'asc' ? '▲' : '▼') : '↕';
    const active = sort && sort.key === col.key;
    return (
      <th key={col.key} scope="col" style={{ ...thBase, textAlign: align(col.align), width: col.width }} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : (col.sortable ? 'none' : undefined)}>
        {col.sortable ? (
          <button type="button" className="miri-focusable" onClick={() => onSort && onSort(col.key)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', border: 0, background: 'transparent', font: 'inherit', fontSize: '11.5px', fontWeight: 700, letterSpacing: '0.02em', color: active ? 'var(--miri-ink)' : 'var(--miri-muted)', cursor: 'pointer', padding: 0, flexDirection: col.align === 'right' ? 'row-reverse' : 'row' }}>
            {col.label}
            <span aria-hidden="true" style={{ fontSize: '9px', opacity: active ? 1 : 0.5 }}>{arrow}</span>
          </button>
        ) : col.label}
      </th>
    );
  };

  const messageRow = (content) => (
    <tr><td colSpan={colCount} style={{ padding: '44px 16px', textAlign: 'center', borderBottom: 0 }}>{content}</td></tr>
  );

  let body;
  if (state === 'loading') {
    body = Array.from({ length: skeletonRows }).map((_, r) => (
      <tr key={r}>
        {selectable && <td style={tdBase}><span style={skel(14, 14)} /></td>}
        {columns.map((c, i) => <td key={c.key} style={{ ...tdBase, textAlign: align(c.align) }}><span style={skel(i === 0 ? 70 : 48, 12)} /></td>)}
      </tr>
    ));
  } else if (state === 'error') {
    body = messageRow(
      <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 600, color: 'var(--miri-ink)' }}>
          <span aria-hidden="true" style={{ width: '7px', height: '7px', borderRadius: '999px', background: 'var(--miri-risk)' }} />{errorText}
        </span>
        {onRetry && <button type="button" className="miri-focusable" onClick={onRetry} style={{ height: '32px', padding: '0 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--miri-hairline-strong)', background: 'var(--miri-surface)', font: 'inherit', fontSize: '13px', fontWeight: 600, color: 'var(--miri-ink)', cursor: 'pointer' }}>다시 시도</button>}
      </div>
    );
  } else if (rows.length === 0 || state === 'empty') {
    body = messageRow(<span style={{ fontSize: '13.5px', color: 'var(--miri-muted)' }}>{emptyText}</span>);
  } else {
    body = rows.map((row, i) => {
      const id = getRowId(row, i);
      const selected = selSet.has(id);
      const interactive = !!onRowClick;
      return (
        <tr key={id}
          className={interactive ? 'miri-focusable miri-focusable--inset' : undefined}
          role={interactive ? 'button' : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-selected={selectable ? selected : undefined}
          onClick={interactive ? () => onRowClick(row) : undefined}
          onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowClick(row); } } : undefined}
          onMouseEnter={(e) => { if (interactive && !selected) e.currentTarget.style.background = 'var(--miri-surface-cool)'; }}
          onMouseLeave={(e) => { if (!selected) e.currentTarget.style.background = 'transparent'; }}
          style={{ background: 'transparent', boxShadow: selected ? 'inset 3px 0 0 var(--miri-primary), inset 0 0 0 1px var(--miri-primary)' : 'none', cursor: interactive ? 'pointer' : 'default', transition: 'background 120ms ease' }}>
          {selectable && (
            <td style={{ ...tdBase, width: '40px' }} onClick={(e) => e.stopPropagation()}>
              <input type="checkbox" aria-label="행 선택" checked={selected} onChange={() => toggleOne(id)} style={{ width: '15px', height: '15px', accentColor: 'var(--miri-primary)', cursor: 'pointer' }} />
            </td>
          )}
          {columns.map((c) => <td key={c.key} style={{ ...tdBase, textAlign: align(c.align), fontVariantNumeric: c.align === 'right' ? 'tabular-nums' : 'normal' }}>{c.render ? c.render(row) : row[c.key]}</td>)}
        </tr>
      );
    });
  }

  return (
    <div style={{ fontFamily: 'var(--font-ui)', border: '1px solid var(--miri-hairline)', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: 'var(--miri-surface)', ...style }}>
      {state === 'stale' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '8px 14px', fontSize: '12px', color: 'var(--miri-watch-text)', background: 'var(--miri-surface)', borderBottom: '1px solid var(--miri-hairline)' }}>
          <span aria-hidden="true">↻</span>업데이트 지연{staleNote ? ' · ' + staleNote : ''}
        </div>
      )}
      <div style={{ overflowX: 'auto', overflowY: stickyHeader ? 'auto' : 'visible', maxHeight: stickyHeader ? '100%' : undefined }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 'max-content' }}>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" style={{ ...thBase, width: '40px' }}>
                  <input ref={headRef} type="checkbox" aria-label="전체 선택" checked={allSel} onChange={toggleAll} style={{ width: '15px', height: '15px', accentColor: 'var(--miri-primary)', cursor: 'pointer' }} />
                </th>
              )}
              {columns.map(renderHeadCell)}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </div>
    </div>
  );
}

function skel(w, h) {
  return { display: 'inline-block', width: w + 'px', height: h + 'px', borderRadius: '4px', background: 'linear-gradient(90deg, var(--miri-surface-cool), #e9ebee, var(--miri-surface-cool))', backgroundSize: '200% 100%', animation: 'miri-skel 1.2s ease-in-out infinite' };
}
