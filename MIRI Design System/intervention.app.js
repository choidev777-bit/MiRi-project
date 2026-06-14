/* MIRI 상담 준비 — AI 금융·정부지원 추천 → 직원 선택 → AI 대본 생성 → 저장
   플로우: 맞춤 금융지원/정부지원을 AI가 추천 → 직원이 선택(클릭) → 케어 액션 선택
   → 'AI 상담 대본 생성' → 대본·안내 문구가 생성됨 → 수정/저장 →
   상담 기록에 '상담 대기'로 저장. 금융지원 제안이 이 화면의 핵심(은행 수익 기회). */
(function () {
const { useState: useStateI, useMemo: useMemoI, useEffect: useEffectI } = React;
const CDI = () => window.MIRICareData;

function GbadgeI({ grade, lg }) {
  const m = CDI().GRADE_META[grade];
  return <span className={'gbadge g-' + m.tone + (lg ? ' lg' : '')}><span className="gb-l">{grade}</span><span className="gb-t">{m.label}</span></span>;
}
const TYPE_LABEL = { loan: '대출', gov: '정부지원', extend: '만기연장', restart: '재기지원' };

/* 맞춤 금융지원 추천 카드 — 화면의 핵심 */
function FinanceCard({ rec, product, attached, onToggle }) {
  return (
    <div className={'fincard t-' + rec.type + (rec.lead ? ' lead' : '') + (attached ? ' on' : '')}>
      <div className="fincard-head">
        <span className={'fincard-tag t-' + rec.type}>{TYPE_LABEL[rec.type]}</span>
        <div className="fincard-titlewrap">
          <div className="fincard-title">{product.title}{rec.lead && <span className="fincard-lead">AI 우선 추천</span>}</div>
          <div className="fincard-org">{product.org}</div>
        </div>
        <button type="button" className={'fincard-toggle' + (attached ? ' on' : '')} onClick={onToggle} aria-pressed={attached}>
          {attached
            ? <React.Fragment><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4 10-11" /></svg>제안에 포함</React.Fragment>
            : '제안에 추가'}
        </button>
      </div>
      <div className="fincard-specs">
        <div className="fspec"><span className="fspec-k">한도</span><span className="fspec-v">{product.limit}</span></div>
        <div className="fspec"><span className="fspec-k">금리</span><span className="fspec-v">{product.rate}</span></div>
        <div className="fspec"><span className="fspec-k">기간</span><span className="fspec-v">{product.term}</span></div>
      </div>
      <div className="fincard-why"><b>추천 근거</b> {rec.reason}</div>
      <div className="fincard-terms">{product.terms.map((t, i) => <span className="fterm" key={i}>{t}</span>)}</div>
    </div>
  );
}

function ActionItem({ a, on, onToggle }) {
  return (
    <button type="button" className={'careact' + (on ? ' on' : '')} onClick={onToggle} aria-pressed={on}>
      <span className={'careact-check' + (on ? ' on' : '')}>
        {on && <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4 10-11" /></svg>}
      </span>
      <span className="careact-body">
        <span className="careact-title">{a.title}</span>
        <span className="careact-desc">{a.desc}</span>
        <span className="careact-basis"><i />{a.basis}</span>
      </span>
    </button>
  );
}

function App() {
  const [caseId, setCaseId] = useStateI(CDI().getCase());
  const b = useMemoI(() => CDI().byId(caseId), [caseId]);

  const [actOn, setActOn] = useStateI({});
  const [finOn, setFinOn] = useStateI({});
  const [draft, setDraft] = useStateI('');
  const [saved, setSaved] = useStateI(false);
  const [toast, setToast] = useStateI({ msg: '', on: false });
  const [genState, setGenState] = useStateI('idle');    // idle | loading | done
  const [script, setScript] = useStateI('');

  useEffectI(() => {
    if (!b) return;
    const a = {}; b.careActions.forEach((x) => { a[x.key] = x.on; });
    const f = {}; b.finance.forEach((x, i) => { f[x.key] = !(i === b.finance.length - 1); });
    setActOn(a); setFinOn(f); setDraft(b.draft);
    setSaved(false); setGenState('idle'); setScript('');
  }, [caseId]);

  const showToast = (msg) => { setToast({ msg, on: true }); setTimeout(() => setToast((t) => ({ ...t, on: false })), 2400); };
  if (!b) return null;

  const actCount = Object.values(actOn).filter(Boolean).length;
  const finList = b.finance.filter((r) => finOn[r.key]);

  const buildScript = () => {
    const acts = b.careActions.filter((x) => actOn[x.key]);
    const fins = b.finance.filter((r) => finOn[r.key]);
    const L = [];
    L.push('① 인사 · 최근 흐름 공유 — "' + b.owner + ' 사장님, 최근 가게 흐름을 함께 살펴봤습니다."');
    if (b.reasons[0]) L.push('② 상황 짚기 — ' + b.reasons[0]);
    if (fins.length) {
      L.push('③ 금융지원 제안 (핵심) —');
      fins.forEach((r, i) => { const p = CDI().PRODUCT[r.key]; L.push('   ③-' + (i + 1) + ' ' + TYPE_LABEL[r.type] + ' · ' + p.title + ' — 한도 ' + p.limit + ' / ' + p.rate + ' / ' + p.term); });
    }
    acts.forEach((a, i) => L.push('④-' + (i + 1) + ' 케어 — ' + a.title + ': ' + a.desc));
    L.push('⑤ 마무리 — 후속 연락 일정 합의 · 필요 서류 안내');
    return L.join('\n');
  };
  const generate = () => {
    if (!finList.length && !actCount) { showToast('금융지원이나 케어 액션을 먼저 선택하세요'); return; }
    setGenState('loading');
    setTimeout(() => { setScript(buildScript()); setDraft(b.draft); setGenState('done'); }, 1300);
  };

  const save = () => {
    if (genState !== 'done') { showToast('먼저 AI 상담 대본을 생성하세요'); return; }
    const acts = b.careActions.filter((x) => actOn[x.key]).map((x) => x.title);
    const fins = finList.map((r) => ({ title: CDI().PRODUCT[r.key].title, type: r.type, org: CDI().PRODUCT[r.key].org, limit: CDI().PRODUCT[r.key].limit, rate: CDI().PRODUCT[r.key].rate, term: CDI().PRODUCT[r.key].term, reason: r.reason, lead: !!r.lead }));
    const rec = {
      id: 'rec_' + caseId + '_' + Date.now(),
      caseId: caseId, name: b.name, owner: b.owner, region: b.region, biz: b.biz, rm: b.rm,
      grade: b.grade, score: b.score, horizon: b.horizon,
      reasons: b.reasons.slice(),
      actions: acts, finance: fins,
      script: script, draft: draft, memo: '', status: 'ready', completedAt: Date.now()
    };
    CDI().addPrepRecord(rec);
    setSaved(true);
    CDI().setCase(caseId);
    setTimeout(() => showToast(b.name + ' · 상담 기록에 저장됐어요 (상담 대기)'), 750);
  };
  const goRecord = () => { var t = document.querySelector('[data-go="record"]'); if (t) t.click(); };

  const stepNow = saved ? 4 : genState === 'loading' ? 2 : genState === 'done' ? 3 : 1;
  const dupCount = CDI().getPrepRecords().filter((r) => r.caseId === caseId).length;

  return (
    <div className="page">
      <div className="ix-steps">
        {[['금융·케어 선택'], ['AI 대본 생성'], ['저장 → 상담 대기']].map((s, i) => {
          const n = i + 1;
          const state = n < stepNow ? 'done' : n === stepNow ? 'on' : 'wait';
          return (
            <div className={'ix-step' + (state === 'on' ? ' on' : state === 'done' ? ' done' : '')} key={i}>
              <span className="ix-step-n">{state === 'done' ? '✓' : n}</span>{s[0]}
              <span className="ix-step-tag">{state === 'done' ? '완료' : state === 'on' ? '진행중' : '대기'}</span>
            </div>
          );
        })}
      </div>

      <div className="pagehead ix-head">
        <h1>상담 준비</h1>
        <label className="ix-switch">
          <span>고객</span>
          <select value={caseId} onChange={(e) => setCaseId(e.target.value)}>
            {CDI().list().slice().sort((x, y) => y.score - x.score).map((x) => (
              <option key={x.id} value={x.id}>{x.name} · {x.grade} {x.gradeMeta.label}</option>
            ))}
          </select>
        </label>
        <p>AI가 추천한 <b>맞춤 금융지원·정부지원</b>을 선택하고, 케어 액션을 고른 뒤 <b>AI 상담 대본 생성</b>을 누르면 대본이 만들어집니다. 저장하면 상담 기록에 ‘상담 대기’로 들어가요.</p>
      </div>

      {/* 고객 요약 — 최상단 */}
      <div className="card ix-topbar">
        <div className="ix-topbar-id">
          <div className="ix-topbar-name">{b.name} <span className={'sigdot dot-only t-' + b.gradeMeta.tone}><i /></span><GbadgeI grade={b.grade} /></div>
          <div className="ix-topbar-sub">{b.owner} 사장님 · {b.region} · {b.biz} · 담당 {b.rm}</div>
        </div>
        <div className="ix-topbar-score"><span className="ix-topbar-num">{b.score}</span><span className={'delta ' + (b.delta > 0 ? 'up' : b.delta < 0 ? 'down' : 'flat')}>{b.delta > 0 ? '▲' : b.delta < 0 ? '▼' : '±'}{Math.abs(b.delta)}</span></div>
        <div className="ix-topbar-hz"><span>{b.gradeMeta.care}</span><b>예상 위험 {b.horizon}</b></div>
        <ul className="ix-topbar-reasons">{b.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </div>

      {dupCount > 0 && !saved && (
        <div className="ix-dup">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.6 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z" /></svg>
          <div className="ix-dup-t"><b>이미 이 고객의 상담 준비 기록이 {dupCount}건 있어요.</b> 새로 저장하면 기록이 하나 더 추가됩니다.</div>
          <button type="button" className="ix-dup-btn" onClick={goRecord}>상담 기록 보기 →</button>
        </div>
      )}

      <div className="ix-main ix-main-full">
        {/* ① 맞춤 금융지원 — 핵심 */}
        <div className="card ix-card ix-fin">
          <div className="ix-sec-h">
            <div className="ix-sec-t"><span className="ix-sec-step">1</span>맞춤 금융지원 · 정부지원 제안 <span className="ix-rec-mk core">핵심 · AI 추천</span></div>
            <div className="ix-sec-s">고객 부담은 낮추고 은행은 거래를 잇는 제안 · <b>{finList.length}건</b> 포함</div>
          </div>
          <div className="fincard-list">
            {b.finance.map((rec) => (
              <FinanceCard key={rec.key} rec={rec} product={CDI().PRODUCT[rec.key]} attached={!!finOn[rec.key]} onToggle={() => setFinOn((s) => ({ ...s, [rec.key]: !s[rec.key] }))} />
            ))}
          </div>
          <div className="ix-fin-foot"><i /><span>대출·정부지원·만기연장·재기지원을 묶어 제안하면, 고객은 부담을 덜고 은행은 관계와 거래를 이어갑니다.</span></div>
        </div>

        {/* 케어 액션 */}
        <div className="card ix-card">
          <div className="ix-sec-h">
            <div className="ix-sec-t"><span className="ix-sec-step">1</span>함께 진행할 케어 액션 <span className="ix-rec-mk">AI 추천</span></div>
            <div className="ix-sec-s">상담에서 같이 다룰 관리 행동 · {actCount}건 선택</div>
          </div>
          <div className="careact-list">
            {b.careActions.map((a) => (
              <ActionItem key={a.key} a={a} on={!!actOn[a.key]} onToggle={() => setActOn((s) => ({ ...s, [a.key]: !s[a.key] }))} />
            ))}
          </div>
        </div>

        {/* ② AI 상담 대본 */}
        <div className="card ix-card" data-tour="ix-ai">
          <div className="ix-sec-h"><div className="ix-sec-t"><span className="ix-sec-step">2</span>AI 상담 대본 · 문구</div><div className="ix-sec-s">선택한 금융지원·케어를 반영 · 수정 가능</div></div>
          {genState !== 'done' ? (
            <div className="ix-gen">
              <button type="button" className="ix-gen-btn" onClick={generate} disabled={genState === 'loading'}>
                {genState === 'loading'
                  ? <React.Fragment><span className="ix-spin" aria-hidden="true" />상담 대본 생성 중…</React.Fragment>
                  : <React.Fragment><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></svg>AI 상담 대본 생성</React.Fragment>}
              </button>
              <div className="ix-gen-hint">금융지원 <b>{finList.length}</b>건 · 케어 액션 <b>{actCount}</b>건을 반영합니다</div>
            </div>
          ) : (
            <React.Fragment>
              <div className="ix-field-l">상담 진행 대본 <span className="ix-field-hint">직접 수정할 수 있어요</span></div>
              <textarea className="ix-script ix-script-ta" rows={Math.min(16, script.split('\n').length + 1)} value={script} onChange={(e) => setScript(e.target.value)} />
              <div className="ix-field-l">고객 안내 문구 <span className="ix-field-hint">직접 수정할 수 있어요</span><button type="button" className="ix-regen" onClick={generate}>다시 생성</button></div>
              <textarea className="ix-draft" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} />
              <div className="ix-draft-note">메모는 상담을 진행하며 ‘상담 기록’에서 작성합니다. 자동 발송은 없습니다.</div>
            </React.Fragment>
          )}
        </div>

        {/* ③ 저장 — 대본 생성 후에만 노출 */}
        {genState === 'done' && (
          <div className="card ix-card ix-save ix-script-enter">
            <div className="ix-sec-h"><div className="ix-sec-t"><span className="ix-sec-step">3</span>저장 → 상담 대기</div><div className="ix-sec-s">상담 기록에 저장돼 상담을 진행할 수 있어요</div></div>
            <div className="ix-pack-grid">
              <div className="ix-pack-row prime"><span>금융·정부지원</span><b>{finList.length}건</b></div>
              <div className="ix-pack-row"><span>케어 액션</span><b>{actCount}건</b></div>
              <div className="ix-pack-row"><span>AI 대본</span><b>생성됨</b></div>
            </div>
            {finList.length > 0 && (
              <div className="ix-pack-chips">{finList.map((r) => <span key={r.key} className={'ix-pack-chip t-' + r.type}>{CDI().PRODUCT[r.key].title}</span>)}</div>
            )}
            {saved
              ? <div className="ix-save-foot">
                  <div className="ix-approved"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4 10-11" /></svg>상담 기록에 저장됨 · 상담 대기</div>
                  <button type="button" className="ix-btn primary" onClick={goRecord}>상담 기록에서 보기 →</button>
                </div>
              : <button type="button" className="ix-btn primary" onClick={save}>상담 기록에 저장 · 상담 대기</button>}
          </div>
        )}
      </div>

      <div className={'toast' + (toast.on ? ' on' : '')} role="status" aria-live="polite">{toast.msg}</div>
    </div>
  );
}

(function () {
  let root = null;
  function doMount(el) { if (!el) return; if (!root) root = ReactDOM.createRoot(el); root.render(<App />); }
  window.MIRIIntervention = { mount: doMount, unmount: function () { if (root) { root.unmount(); root = null; } }, __ready: true };
  var existing = document.getElementById('intervention-mount');
  if (existing && existing.parentNode) {
    var fresh = document.createElement('div');
    fresh.id = 'intervention-mount'; fresh.className = existing.className;
    existing.parentNode.replaceChild(fresh, existing);
    doMount(fresh);
  }
})();
})();
