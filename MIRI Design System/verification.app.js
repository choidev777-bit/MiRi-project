/* MIRI 검증 — 사후관리 · 개입 효과 (직원 업무 관점)
   케어 액션이 실제로 위험을 낮췄는지 전후로 확인하고, 미개선 케이스를
   재상담·대면상담·채무조정·재기지원으로 에스컬레이션한다. 모델 성능(AUC)도 함께. */
(function () {
const { useState: useStateV, useMemo: useMemoV } = React;
const CDV = () => window.MIRICareData;

function clampV(v) { return Math.max(8, Math.min(98, Math.round(v))); }
function prepost(b) {
  if (b.status === 'reopen') return { intervened: true, before: clampV(b.score - 7), after: b.score, result: 'worse' };
  if (b.status === 'done' || b.status === 'confirmed') { const imp = 9 + (b.name.length * 3) % 9; return { intervened: true, before: clampV(b.score + imp), after: b.score, result: 'better' }; }
  if (b.status === 'preparing') return { intervened: true, before: clampV(b.score + 5), after: b.score, result: 'progress' };
  return { intervened: false };
}
const RESULT_META = {
  better: { label: '개선', tone: 'a', next: '정기 점검 유지' },
  progress: { label: '진행 중', tone: 'b', next: '상담 진행 · 경과 관찰' },
  worse: { label: '미개선', tone: 'd', next: '에스컬레이션 검토' }
};
function GbadgeV({ grade }) { const m = CDV().GRADE_META[grade]; return <span className={'gbadge g-' + m.tone}><span className="gb-l">{grade}</span><span className="gb-t">{m.label}</span></span>; }
function SignalV({ grade }) { const m = CDV().GRADE_META[grade]; return <span className={'sigdot t-' + m.tone} title={grade + ' ' + m.label}><i />{m.label}</span>; }

function Kpi({ label, value, unit, meta, tone }) {
  return <div className={'ckpi' + (tone ? ' t-' + tone : '')}><div className="ckpi-l">{label}</div><div className="ckpi-v">{value}{unit && <small>{unit}</small>}</div><div className="ckpi-m">{meta}</div></div>;
}

const ESCALATION = [
  { key: 'recall', step: '1', title: '재상담', desc: '추가 자료를 확인하고 다시 상담 일정을 잡습니다.' },
  { key: 'face', step: '2', title: '대면 상담', desc: '지점 방문으로 깊이 있는 점검을 진행합니다.' },
  { key: 'debt', step: '3', title: '채무조정', desc: '새출발기금 등 채무조정으로 상환 부담을 조정합니다.' },
  { key: 'restart', step: '4', title: '재기지원 연계', desc: '재기지원 컨설팅·정책자금으로 재기를 돕습니다.' }
];

function App() {
  const list = useMemoV(() => CDV().list(), []);
  const rows = useMemoV(() => list.map((b) => ({ b, pp: prepost(b) })).filter((r) => r.pp.intervened)
    .sort((a, c) => (a.pp.after - a.pp.before) - (c.pp.after - c.pp.before)), [list]);

  const intervened = rows.length;
  const better = rows.filter((r) => r.pp.result === 'better').length;
  const worse = rows.filter((r) => r.pp.result === 'worse').length;
  const progress = rows.filter((r) => r.pp.result === 'progress').length;
  const avgChange = Math.round(rows.reduce((s, r) => s + (r.pp.after - r.pp.before), 0) / rows.length * 10) / 10;
  const worseRows = rows.filter((r) => r.pp.result === 'worse');

  const [esc, setEsc] = useStateV({});
  const [vres, setVres] = useStateV('all');
  const [vgrade, setVgrade] = useStateV('all');
  const [toast, setToast] = useStateV({ msg: '', on: false });
  const showToast = (msg) => { setToast({ msg, on: true }); setTimeout(() => setToast((t) => ({ ...t, on: false })), 2200); };
  const assign = (caseId, key, label) => { setEsc((s) => ({ ...s, [caseId]: key })); showToast(label + ' 조치로 배정 (데모)'); };

  return (
    <div className="page">
      <div className="pagehead"><h1>케어 성과 · 사후관리</h1><p>케어 액션이 실제로 위험을 낮췄는지 전후로 확인하고, 개선되지 않은 케이스는 다음 조치로 연계합니다. 모델 성능도 함께 점검합니다.</p></div>

      <div className="ckpis vf-kpis">
        <Kpi label="개입 케이스" value={intervened} unit="건" meta="최근 90일" />
        <Kpi label="개선" value={better} unit="건" meta={Math.round(better / intervened * 100) + '% 개선'} tone="good" />
        <Kpi label="진행 중" value={progress} unit="건" meta="상담 진행 단계" />
        <Kpi label="미개선" value={worse} unit="건" meta="에스컬레이션 대상" tone="danger" />
        <Kpi label="평균 위험점수 변화" value={(avgChange > 0 ? '+' : '') + avgChange} meta="개입 전 대비" tone={avgChange < 0 ? 'good' : 'warn'} />
        <Kpi label="모델 AUC" value="0.86" meta="조기경보 판별력" />
      </div>

      <div className="vf-grid">
        <div className="card vf-table-card">
          <div className="vf-card-top">
            <div className="vf-card-h">케이스별 전후 위험점수 <span className="vf-card-cnt">{rows.filter((r) => (vres === 'all' || r.pp.result === vres) && (vgrade === 'all' || r.b.grade === vgrade)).length}건</span></div>
            <div className="vf-filterbar">
              <div className="vf-fgroup">
                {[['all', '전체'], ['better', '개선'], ['progress', '진행 중'], ['worse', '미개선']].map((f) => (
                  <button type="button" key={f[0]} className={'vf-fbtn' + (vres === f[0] ? ' on' : '')} onClick={() => setVres(f[0])}>{f[1]}</button>
                ))}
              </div>
              <div className="vf-fgroup">
                {[['all', '전등급'], ['D', 'D'], ['C', 'C'], ['B', 'B'], ['A', 'A']].map((f) => (
                  <button type="button" key={f[0]} className={'vf-fbtn sm' + (vgrade === f[0] ? ' on' : '')} onClick={() => setVgrade(f[0])}>{f[1]}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="vf-table">
            <div className="vf-thead"><span>고객 · 등급</span><span className="vf-c">개입 전</span><span className="vf-c">현재</span><span className="vf-c">변화</span><span className="vf-c">결과</span><span>다음 조치</span></div>
            {(() => { const toneOf = (s) => CDV().GRADE_META[CDV().gradeOf(s)].tone; const shownRows = rows.filter((r) => (vres === 'all' || r.pp.result === vres) && (vgrade === 'all' || r.b.grade === vgrade)); return shownRows.length ? shownRows.map((r) => {
              const ch = r.pp.after - r.pp.before, rm = RESULT_META[r.pp.result];
              return (
                <div className="vf-trow" key={r.b.id}>
                  <div className="vf-cust"><span className="vf-sig"><SignalV grade={r.b.grade} /></span><div className="vf-cust-n">{r.b.name}</div></div>
                  <span className="vf-c vf-num"><i className={'vf-ndot t-' + toneOf(r.pp.before)} />{r.pp.before}</span>
                  <span className="vf-c vf-num"><i className={'vf-ndot t-' + toneOf(r.pp.after)} />{r.pp.after}</span>
                  <span className={'vf-c vf-chg ' + (ch < 0 ? 'down' : ch > 0 ? 'up' : 'flat')}>{ch < 0 ? '▼' : ch > 0 ? '▲' : '±'}{Math.abs(ch)}</span>
                  <span className="vf-c"><span className={'vf-rbadge g-' + rm.tone}>{rm.label}</span></span>
                  <span className="vf-next">{esc[r.b.id] ? '→ ' + ({ recall: '재상담', face: '대면 상담', debt: '채무조정', restart: '재기지원' })[esc[r.b.id]] + ' 배정됨' : rm.next}</span>
                </div>
              );
            }) : <div className="vf-noresult">해당 조건의 케이스가 없어요.</div>; })()}
          </div>
        </div>

        <aside className="vf-side">
          <div className="card vf-esc">
            <div className="vf-card-h">미개선 케이스 에스컬레이션</div>
            <div className="vf-esc-sub">{worse}건이 개입 후에도 위험이 낮아지지 않았어요. 다음 단계로 연계하세요.</div>
            {worseRows.map((r) => (
              <div className="vf-esc-case" key={r.b.id}>
                <div className="vf-esc-cust"><span className="vf-esc-name">{r.b.name}</span><span className="vf-esc-chg">개입 전 {r.pp.before} → 현재 {r.pp.after}</span></div>
                <div className="vf-esc-opts">
                  {ESCALATION.map((e) => (
                    <button type="button" key={e.key} className={'vf-esc-btn' + (esc[r.b.id] === e.key ? ' on' : '')} onClick={() => assign(r.b.id, e.key, e.title)}>{e.title}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="card vf-ladder">
            <div className="vf-card-h">에스컬레이션 단계</div>
            {ESCALATION.map((e) => (
              <div className="vf-ladder-row" key={e.key}><span className="vf-ladder-num">{e.step}</span><div><div className="vf-ladder-t">{e.title}</div><div className="vf-ladder-d">{e.desc}</div></div></div>
            ))}
          </div>
        </aside>
      </div>

      <div className={'toast' + (toast.on ? ' on' : '')} role="status" aria-live="polite">{toast.msg}</div>
    </div>
  );
}

(function () {
  let root = null;
  function doMount(el) { if (!el) return; if (!root) root = ReactDOM.createRoot(el); root.render(<App />); }
  window.MIRIVerification = { mount: doMount, unmount: function () { if (root) { root.unmount(); root = null; } }, __ready: true };
  var existing = document.getElementById('verification-mount');
  if (existing && existing.parentNode) {
    var fresh = document.createElement('div');
    fresh.id = 'verification-mount'; fresh.className = existing.className;
    existing.parentNode.replaceChild(fresh, existing);
    doMount(fresh);
  }
})();
})();
