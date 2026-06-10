/* MIRI staff-dashboard — shell: navy sidebar, top bar, KPI row, queue + detail. */
const { Kpi, Queue, DetailPanel } = window;
const BORROWERS = window.MIRI_BORROWERS;

const NAV = [
  ['관계금융 홈', '◧', true],
  ['주목 차주 큐', '◎', false],
  ['승인 대기', '✓', false],
  ['상권 인사이트', '◔', false],
  ['리포트', '▤', false],
];

function Sidebar() {
  return (
    <div style={{ width: 'var(--layout-sidebar-w)', flex: 'none', background: 'var(--miri-dashboard-navy)',
      color: '#fff', display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '22px 20px', display: 'flex', alignItems: 'center', gap: 11, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ width: 34, height: 34, borderRadius: 9, background: 'var(--miri-primary-bank)', display: 'grid', placeItems: 'center' }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: '#fff', display: 'grid', placeItems: 'center' }}>
            <div style={{ width: 5, height: 5, borderRadius: 999, background: 'var(--miri-primary-bank)' }} />
          </div>
        </div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}>전북은행</div>
          <div style={{ fontSize: 11, color: 'var(--miri-on-dark-soft)' }}>관계금융 업무 콘솔 · MIRI</div>
        </div>
      </div>
      <div style={{ padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
        {NAV.map(([label, glyph, active]) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '11px 13px', borderRadius: 'var(--radius-sm)',
            cursor: 'pointer', fontSize: 14, fontWeight: active ? 700 : 500,
            color: active ? '#fff' : 'var(--miri-on-dark-soft)', background: active ? 'rgba(0,94,176,0.32)' : 'transparent' }}>
            <span style={{ fontSize: 15, width: 18, textAlign: 'center' }}>{glyph}</span>{label}
          </div>
        ))}
      </div>
      <div style={{ padding: 16, margin: 12, borderRadius: 'var(--radius-md)', background: 'rgba(255,255,255,0.05)' }}>
        <div style={{ fontSize: 12, color: 'var(--miri-on-dark-soft)', lineHeight: '18px' }}>
          모든 판단은 직원 승인을 거칩니다. 고객 연락은 승인 전 자동 실행되지 않습니다.
        </div>
      </div>
      <div style={{ padding: '14px 20px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--miri-primary-bank)', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700 }}>김</div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>김상담 주임</div>
          <div style={{ fontSize: 11, color: 'var(--miri-on-dark-soft)' }}>덕진지점 · 관계금융</div>
        </div>
      </div>
    </div>
  );
}

function TopBar() {
  return (
    <div style={{ height: 64, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 28px', background: 'var(--miri-surface)', borderBottom: '1px solid var(--miri-hairline)' }}>
      <div>
        <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--miri-ink)' }}>관계금융 · 이번 주 개요</div>
        <div style={{ fontSize: 12, color: 'var(--miri-muted)', marginTop: 2 }}>전북은행 덕진지점 · 소상공인 포트폴리오 248곳</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ fontSize: 13, color: 'var(--miri-ink-soft)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 7, height: 7, borderRadius: 999, background: 'var(--miri-safe)' }} />데이터 업데이트 오늘 09:20
        </div>
      </div>
    </div>
  );
}

function EmptyDetail() {
  return (
    <div style={{ width: 'var(--layout-detail-panel)', flex: 'none', background: 'var(--miri-surface)',
      borderLeft: '1px solid var(--miri-hairline)', height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', padding: '40px 32px', textAlign: 'center', gap: 16 }}>
      <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--miri-soft)', display: 'grid', placeItems: 'center', color: 'var(--miri-primary-strong)' }}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>
      </div>
      <div>
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--miri-ink)' }}>차주를 선택해 주세요</div>
        <div style={{ fontSize: 13, lineHeight: '20px', color: 'var(--miri-muted)', marginTop: 8, textWrap: 'pretty' }}>
          왼쪽 큐에서 차주를 선택하면 근거와 선제 연락 초안을 확인하고 승인할 수 있습니다.
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 4, padding: '8px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--miri-surface-cool)' }}>
        <span style={{ width: 7, height: 7, borderRadius: 999, background: 'var(--miri-safe)', flex: 'none' }} />
        <span style={{ fontSize: 12, color: 'var(--miri-ink-soft)' }}>직원 승인 전 자동 연락은 없습니다</span>
      </div>
    </div>
  );
}

function App() {
  const [selectedId, setSelectedId] = React.useState(null);
  const selected = BORROWERS.find(b => b.id === selectedId);

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--miri-surface-cool)', overflow: 'hidden' }}>
      <Sidebar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <TopBar />
        <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--space-dashboard-gap)', minWidth: 0 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 16 }}>
              <Kpi label="이번 주 우선 개입" value="12" unit="건" delta="▲ 3" deltaTone="down" meta="전주 대비 · 자금 공백 임박" />
              <Kpi label="승인 대기" value="5" unit="건" accent meta="직원 검토 필요" />
              <Kpi label="선제 연락 승인률" value="86" unit="%" delta="+4%p" deltaTone="up" meta="최근 30일" />
              <Kpi label="개입 후 안정화" value="71" unit="%" delta="+6%p" deltaTone="up" meta="상담 4주 경과 기준" />
            </div>
            <Queue borrowers={BORROWERS} selectedId={selectedId} onSelect={setSelectedId} />
            <div style={{ fontSize: 12, color: 'var(--miri-muted)', textAlign: 'center', marginTop: 16 }}>
              행을 선택하면 근거와 선제 연락 초안을 확인하고 승인할 수 있어요.
            </div>
          </div>
          {selected ? <DetailPanel b={selected} onClose={() => setSelectedId(null)} /> : <EmptyDetail />}
        </div>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
