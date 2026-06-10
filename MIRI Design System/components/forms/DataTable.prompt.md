Staff table for managing / browsing / comparing / history. **Separate from QueueRow** (the triage queue) but shares the rules: selection = left rail + tint (no pill), visible focus, dot+label status cells.

```jsx
<DataTable
  columns={[
    { key:'name', label:'차주', sortable:true, render:r => <b>{r.name}</b> },
    { key:'state', label:'상태', render:r => <SignalBadge state={r.state} audience="staff" size="sm" /> },
    { key:'score', label:'관찰 점수', align:'right', sortable:true },
    { key:'approval', label:'승인', render:r => <ApprovalStatus status={r.approval} /> },
  ]}
  rows={rows} sort={sort} onSort={onSort}
  selectable selectedIds={sel} onSelectionChange={setSel}
  onRowClick={openDetail} state="default" />
```

State matrix via `state`: `default · loading` (skeleton) `· empty · error` (+`onRetry`) `· stale` (banner + `staleNote`). Right-aligned columns get tabular-nums automatically. Use QueueRow for the priority queue, DataTable for everything tabular.
