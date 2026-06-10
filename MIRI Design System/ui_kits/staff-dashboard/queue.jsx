/* MIRI staff-dashboard — attention queue (주목 차주 큐). */
const { SBadge, Approval } = window;

function QRow({ b, selected, onClick }) {
  const deltaColor = b.delta > 0 ? 'var(--miri-risk-text)' : 'var(--miri-safe-text)';
  return (
    <div onClick={onClick} style={{ display: 'grid', gridTemplateColumns: '220px 1fr 92px 168px',
      alignItems: 'center', gap: 16, minHeight: 52, padding: '9px 20px',
      background: selected ? 'var(--miri-soft)' : 'var(--miri-surface)', cursor: 'pointer',
      borderBottom: '1px solid var(--miri-hairline)', borderLeft: selected ? '3px solid var(--miri-primary)' : '3px solid transparent',
      transition: 'background 120ms ease' }}
      onMouseEnter={(e) => { if (!selected) e.currentTarget.style.background = 'var(--miri-surface-cool)'; }}
      onMouseLeave={(e) => { if (!selected) e.currentTarget.style.background = 'var(--miri-surface)'; }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--miri-ink)' }}>{b.name}</span>
          <SBadge state={b.state} size="sm" />
        </div>
        <div style={{ fontSize: 12, color: 'var(--miri-muted)', marginTop: 3 }}>{b.segment}</div>
      </div>
      <div style={{ fontSize: 14, lineHeight: '20px', color: 'var(--miri-ink-soft)', textWrap: 'pretty' }}>{b.reason}</div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontFamily: 'var(--font-number)', fontSize: 20, fontWeight: 700, color: 'var(--miri-ink)', fontVariantNumeric: 'tabular-nums' }}>{b.score}</div>
        <div style={{ fontSize: 12, fontWeight: 600, color: deltaColor, fontVariantNumeric: 'tabular-nums' }}>
          {b.delta > 0 ? '▲' : '▼'} {Math.abs(b.delta)}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
        <Approval status={b.approval} assignee={b.assignee} />
        <span style={{ fontSize: 11, color: 'var(--miri-muted)' }}>최근 접촉 {b.last}</span>
      </div>
    </div>
  );
}

function Queue({ borrowers, selectedId, onSelect }) {
  const [filter, setFilter] = React.useState('전체');
  const filters = ['전체', '우선 개입', '승인 대기'];
  const shown = borrowers.filter(b => {
    if (filter === '우선 개입') return b.state === 'caution' || b.state === 'risk';
    if (filter === '승인 대기') return b.approval === 'pending';
    return true;
  });
  return (
    <div style={{ background: 'var(--miri-surface)', border: '1px solid var(--miri-hairline)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--miri-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--miri-ink)' }}>주목 차주 큐</span>
          <span style={{ fontSize: 12, color: 'var(--miri-muted)' }}>악화 속도 + 자금 공백 임박순</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {filters.map((f) => {
            const active = f === filter;
            return (
              <button key={f} onClick={() => setFilter(f)} style={{ fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 600, padding: '6px 13px',
                borderRadius: 'var(--radius-sm)', cursor: 'pointer', color: active ? '#fff' : 'var(--miri-ink-soft)',
                background: active ? 'var(--miri-primary-strong)' : 'var(--miri-surface)',
                border: active ? '1px solid var(--miri-primary-strong)' : '1px solid var(--miri-hairline-strong)', transition: 'all 120ms ease' }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = 'var(--miri-surface-cool)'; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'var(--miri-surface)'; }}>{f}</button>
            );
          })}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr 92px 168px', gap: 16, padding: '10px 20px',
        background: 'var(--miri-surface-cool)', fontSize: 11, fontWeight: 600, letterSpacing: '0.03em',
        textTransform: 'uppercase', color: 'var(--miri-muted)', borderBottom: '1px solid var(--miri-hairline)' }}>
        <span>차주 · 상태</span><span>왜 먼저 봐야 하는지</span>
        <span style={{ textAlign: 'right', display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}
          title="최근 매출·정산·리뷰 변화 기반 · 높을수록 이번 주 확인 우선">
          관찰 점수
          <span style={{ width: 13, height: 13, borderRadius: 999, border: '1px solid var(--miri-hairline-strong)', color: 'var(--miri-muted)', fontSize: 9, fontWeight: 700, display: 'inline-grid', placeItems: 'center', textTransform: 'none', cursor: 'help' }}>i</span>
        </span>
        <span>담당 · 승인</span>
      </div>
      {shown.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', fontSize: 13, color: 'var(--miri-muted)' }}>해당 조건의 차주가 없어요.</div>
      ) : shown.map(b => <QRow key={b.id} b={b} selected={selectedId === b.id} onClick={() => onSelect(b.id)} />)}
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '11px 20px', borderTop: '1px solid var(--miri-hairline)', background: 'var(--miri-surface-cool)' }}>
        <span style={{ width: 14, height: 14, borderRadius: 999, border: '1px solid var(--miri-hairline-strong)', color: 'var(--miri-muted)', fontSize: 9, fontWeight: 700, display: 'inline-grid', placeItems: 'center', flex: 'none' }}>i</span>
        <span style={{ fontSize: 12, color: 'var(--miri-muted)' }}><b style={{ fontWeight: 600, color: 'var(--miri-ink-soft)' }}>관찰 점수</b>는 최근 매출·정산·리뷰 변화를 바탕으로 한 확인 우선도예요. 높을수록 이번 주에 먼저 살펴보면 좋다는 뜻이며, 신용평가 점수가 아니에요.</span>
      </div>
    </div>
  );
}

Object.assign(window, { Queue });
