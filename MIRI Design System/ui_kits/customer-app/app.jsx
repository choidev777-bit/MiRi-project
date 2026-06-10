/* MIRI customer-app — shell: 전북은행-style top bar, phone frame, bottom tabs. */
const {
  ScreenOnboard, ScreenSignal, ScreenFlow, ScreenSupport, ScreenConsult, ScreenConsent,
} = window;

const TABS = [
  { id: 'signal', label: '시그널', glyph: '◎' },
  { id: 'flow', label: '대시보드', glyph: '◧' },
  { id: 'support', label: '금융', glyph: '₩' },
  { id: 'consent', label: '내정보', glyph: '◔' },
];

function TopBar({ title }) {
  return (
    <div style={{ height: 52, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 16px', background: 'var(--miri-primary-bank)', color: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em' }}>전북은행</span>
        <span style={{ fontSize: 12, opacity: 0.8 }}>›</span>
        <span style={{ fontSize: 14, fontWeight: 600, opacity: 0.95 }}>{title}</span>
      </div>
      <span style={{ fontSize: 12, opacity: 0.85 }}>MIRI</span>
    </div>
  );
}

function BottomTabs({ active, go }) {
  return (
    <div style={{ flex: 'none', display: 'flex', borderTop: '1px solid var(--miri-hairline)', background: '#fff', paddingBottom: 6 }}>
      {TABS.map(t => {
        const on = active === t.id;
        return (
          <button key={t.id} onClick={() => go(t.id)} style={{ flex: 1, background: 'none', border: 'none', cursor: 'pointer',
            padding: '10px 0 6px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: 18, lineHeight: 1, color: on ? 'var(--miri-primary)' : 'var(--miri-muted)' }}>{t.glyph}</span>
            <span style={{ fontSize: 11, fontWeight: on ? 700 : 500, color: on ? 'var(--miri-primary)' : 'var(--miri-muted)' }}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const TITLES = { onboard: '가게 코치', signal: '시그널', flow: '가게 흐름', support: '금융 지원', consult: '상담 연결', consent: '내 정보' };

function App() {
  const [screen, setScreen] = React.useState('onboard');
  const scrollRef = React.useRef(null);
  const go = (s) => { setScreen(s); if (scrollRef.current) scrollRef.current.scrollTop = 0; };

  const body = {
    onboard: <ScreenOnboard go={go} />,
    signal: <ScreenSignal go={go} />,
    flow: <ScreenFlow go={go} />,
    support: <ScreenSupport go={go} />,
    consult: <ScreenConsult go={go} />,
    consent: <ScreenConsent go={go} />,
  }[screen];

  const showChrome = screen !== 'onboard';
  const tabActive = ['signal', 'flow', 'support', 'consent'].includes(screen) ? screen : 'signal';

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--miri-surface-cool)', padding: 24 }}>
      {/* Phone frame — thin neutral, flat (real-capture feel, not a Figma mockup) */}
      <div style={{ width: 390, height: 800, borderRadius: 30, background: 'var(--miri-surface)', padding: 1,
        boxShadow: '0 0 0 1px var(--miri-hairline)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: 29, overflow: 'hidden', background: 'var(--miri-surface)',
          display: 'flex', flexDirection: 'column', position: 'relative' }}>
          {/* status bar */}
          <div style={{ height: 28, flex: 'none', background: showChrome ? 'var(--miri-primary-bank)' : 'var(--miri-surface-warm)',
            color: showChrome ? '#fff' : 'var(--miri-ink)', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0 18px', fontSize: 12, fontWeight: 600 }}>
            <span>9:41</span>
            <span style={{ opacity: 0.85 }}>5G · ▮▮▮</span>
          </div>
          {showChrome && <TopBar title={TITLES[screen]} />}
          <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
            {body}
          </div>
          {showChrome && <BottomTabs active={tabActive} go={go} />}
        </div>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
