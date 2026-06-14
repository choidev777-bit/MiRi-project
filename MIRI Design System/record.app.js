/* MIRI 상담 기록 — 상담 준비에서 저장한 건의 목록(축소 가능) + 상세
   왼쪽: 준비 완료 고객 리스트(접으면 이름·상태만). 클릭하면 오른쪽에 준비된
   금융지원·정부지원(핵심) · 상담 대본 · 케어 · 메모가 펼쳐진다. 상담을 진행하며
   메모하고 '상담 완료'로 종결. (window.MIRIRecord) */
(function () {
const { useState: useStateRec, useMemo: useMemoRec } = React;
const CDR = () => window.MIRICareData;
const TYPE_LABEL = { loan: '대출', gov: '정부지원', extend: '만기연장', restart: '재기지원' };

function GbadgeR({ grade }) {
  const m = CDR().GRADE_META[grade];
  return <span className={'gbadge g-' + m.tone}><span className="gb-l">{grade}</span><span className="gb-t">{m.label}</span></span>;
}
function SignalR({ grade, dotOnly }) {
  const m = CDR().GRADE_META[grade];
  return <span className={'sigdot t-' + m.tone + (dotOnly ? ' dot-only' : '')} title={grade + ' ' + m.label}><i />{!dotOnly && m.label}</span>;
}
function RcCheck({ s = 13 }) {
  return <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4 10-11" /></svg>;
}
function relTime(ts) {
  const d = Date.now() - ts, m = Math.floor(d / 60000);
  if (m < 1) return '방금 전';
  if (m < 60) return m + '분 전';
  const dt = new Date(ts), hh = String(dt.getHours()).padStart(2, '0'), mm = String(dt.getMinutes()).padStart(2, '0');
  const sameDay = new Date().toDateString() === dt.toDateString();
  return (sameDay ? '오늘' : (dt.getMonth() + 1) + '.' + dt.getDate()) + ' ' + hh + ':' + mm;
}

function FinanceLine({ f }) {
  if (typeof f === 'string') return <div className="rec-finchip">{f}</div>;
  return (
    <div className={'rec-fincard t-' + f.type}>
      <div className="rec-fincard-head">
        <div className="rec-fincard-tags">
          <span className={'rec-fintag t-' + f.type}>{TYPE_LABEL[f.type] || '지원'}</span>
          {f.lead && <span className="rec-finlead">우선 추천</span>}
        </div>
        <div className="rec-fincard-tt">
          <div className="rec-fincard-title">{f.title}</div>
          {f.org && <div className="rec-fincard-org">{f.org}</div>}
        </div>
      </div>
      {(f.limit || f.rate || f.term) && (
        <div className="rec-finspecs">
          {f.limit && <span><b>한도</b>{f.limit}</span>}
          {f.rate && <span><b>금리</b>{f.rate}</span>}
          {f.term && <span><b>기간</b>{f.term}</span>}
        </div>
      )}
      {f.reason && <div className="rec-finwhy"><b>근거</b> {f.reason}</div>}
    </div>
  );
}

function Detail({ rec, onMemo, onDone, onBack }) {
  const [memo, setMemo] = useStateRec(rec.memo || '');
  const [confirm, setConfirm] = useStateRec(false);
  React.useEffect(() => { setMemo(rec.memo || ''); setConfirm(false); }, [rec.id]);
  const saveMemo = (v) => { setMemo(v); onMemo(rec.id, v); };
  const done = rec.status === 'done';

  return (
    <div className="rec-detail">
      <div className="card rec-dhead">
        <div className="rec-dhead-main">
          <div className="rec-dhead-name"><span className="rec-dhead-nm">{rec.name}</span><SignalR grade={rec.grade} />{done ? <span className="rec-donechip"><RcCheck s={12} />상담 완료</span> : <span className="rec-waitchip">상담 대기</span>}</div>
          <div className="rec-dhead-sub">{rec.owner} 사장님 · {rec.region} · {rec.biz} · 담당 {rec.rm}</div>
        </div>
        <div className="rec-dhead-meta"><span className="rec-dhead-when">{relTime(rec.completedAt)} 준비</span><span className="rec-dhead-score">위험 {rec.score}{rec.horizon ? ' · ' + rec.horizon : ''}</span></div>
      </div>

      {/* 금융지원 — 상담의 핵심, 최상단 강조 */}
      <div className="card rec-fin-sec">
        <div className="rec-fin-h">
          <span className="rec-fin-title"><span className="rec-fin-star">★</span>맞춤 금융지원 · 정부지원</span>
          <span className="rec-fin-cnt">{rec.finance.length}건 · 상담에서 안내</span>
        </div>
        {rec.finance.length ? (
          <div className="rec-finlist">{rec.finance.map((f, i) => <FinanceLine key={i} f={f} />)}</div>
        ) : <div className="rec-empty-s">포함된 금융지원이 없습니다.</div>}
        <div className="rec-fin-foot"><i />고객 부담은 낮추고 은행은 거래를 잇는 제안입니다. 실행은 상담에서 직원이 직접 진행합니다.</div>
      </div>

      <div className="rec-dcols">
        <div className="rec-dcol">
          <div className="card rec-sec">
            <div className="rec-sec-h">상담 대본 <span className="rec-sec-s">준비 단계 생성</span></div>
            <pre className="rec-script">{rec.script}</pre>
          </div>
          <div className="card rec-sec">
            <div className="rec-sec-h">고객 안내 문구 초안</div>
            <div className="rec-draft">{rec.draft}</div>
            <div className="rec-draft-note"><i />자동 발송되지 않습니다. 직원이 검토 후 직접 보냅니다.</div>
          </div>
        </div>

        <div className="rec-dcol">
          <div className="card rec-sec">
            <div className="rec-sec-h">함께 진행할 케어 액션 <span className="rec-sec-s">{rec.actions.length}건</span></div>
            <div className="rec-chklist">
              {rec.actions.length ? rec.actions.map((a, i) => (
                <div className="rec-chk" key={i}><span className="rec-chk-i"><RcCheck s={12} /></span><span>{a}</span></div>
              )) : <div className="rec-empty-s">선택된 케어 액션 없음</div>}
            </div>
          </div>

          <div className="rec-finish">
          <div className="card rec-sec rec-memo">
            <div className="rec-sec-h">상담 메모 <span className="rec-sec-s">상담 중 직접 작성</span></div>
            <textarea className="rec-memo-input" value={memo} rows={8} disabled={done}
              placeholder="상담하면서 메모하세요. 고객 반응·합의 사항·다음 약속 등."
              onChange={(e) => saveMemo(e.target.value)} />
            <div className="rec-memo-foot"><span className="rec-memo-dot" />{done ? '종결된 상담입니다' : '입력 즉시 기록에 저장돼요'} · {memo.length}자</div>
          </div>

          {done ? (
            <div className="rec-done-banner"><RcCheck s={15} />상담 완료로 종결됨 · {rec.rm}</div>
          ) : confirm ? (
            <div className="card rec-confirm">
              <div className="rec-confirm-t">이 상담을 <b>완료</b>로 종결할까요?</div>
              <div className="rec-confirm-s">메모와 함께 기록에 저장됩니다.</div>
              <div className="rec-confirm-actions">
                <button type="button" className="rec-btn sec" onClick={() => setConfirm(false)}>취소</button>
                <button type="button" className="rec-btn primary" onClick={() => onDone(rec.id, memo)}>상담 완료 처리</button>
              </div>
            </div>
          ) : (
            <button type="button" className="rec-btn primary lg" onClick={() => setConfirm(true)}>상담 완료 처리</button>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [records, setRecords] = useStateRec(() => CDR().getPrepRecords());
  const [selId, setSelId] = useStateRec(() => { const r = CDR().getPrepRecords(); return r.length ? r[0].id : null; });
  const [compact, setCompact] = useStateRec(false);
  const refresh = () => setRecords(CDR().getPrepRecords());
  const sel = useMemoRec(() => records.find((r) => r.id === selId) || null, [records, selId]);

  const onMemo = (id, v) => { CDR().updatePrepRecord(id, { memo: v }); };
  const onDone = (id, v) => { CDR().updatePrepRecord(id, { memo: v, status: 'done' }); refresh(); };

  const readyCount = records.filter((r) => r.status !== 'done').length;
  const doneCount = records.length - readyCount;

  return (
    <div className="page">
      <div className="pagehead"><h1>상담 기록</h1><p>상담 준비에서 저장한 건이 여기에 쌓입니다. 고객을 선택하면 준비된 금융지원·대본을 보며 상담을 진행하고 메모를 남기세요.</p></div>

      {records.length === 0 ? (
        <div className="card rec-empty">
          <div className="rec-empty-ico"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h11l3 3v13H5z" /><path d="M9 9h7M9 13h7M9 17h4" /></svg></div>
          <div className="rec-empty-t">아직 저장한 상담 준비가 없어요</div>
          <div className="rec-empty-d">‘상담 준비’에서 금융지원·케어를 고르고 AI 대본을 생성해 저장하면 여기에 ‘상담 대기’로 쌓입니다.</div>
          <button type="button" className="rec-btn primary" onClick={() => { var b = document.querySelector('[data-go="prep"]'); if (b) b.click(); }}>상담 준비로 가기 →</button>
        </div>
      ) : (
        <div className={'rec-grid' + (compact ? ' compact' : '')}>
          <div className="rec-side">
            <div className="rec-side-h">
              <span className="rec-side-title">고객 리스트 <em>{readyCount}건 대기{doneCount ? ' · 완료 ' + doneCount : ''}</em></span>
              <button type="button" className="rec-collapse" onClick={() => setCompact((c) => !c)} aria-label={compact ? '목록 펼치기' : '목록 접기'} title={compact ? '펼치기' : '접기'}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{compact ? <path d="M9 6l6 6-6 6" /> : <path d="M15 6l-6 6 6 6" />}</svg>
              </button>
            </div>
            <div className="rec-list">
              {records.map((r) => (
                <button type="button" key={r.id} className={'rec-item' + (selId === r.id ? ' on' : '') + (r.status === 'done' ? ' done' : '')} onClick={() => setSelId(r.id)}>
                  <span className="rec-item-top"><SignalR grade={r.grade} dotOnly /><span className="rec-item-name">{r.name}</span></span>
                  <span className={'rec-item-status' + (r.status === 'done' ? ' done' : '')}>{r.status === 'done' ? '상담 완료' : '상담 대기'}</span>
                  <span className="rec-item-sub">{r.owner} 사장님 · {r.region} · {r.biz}</span>
                  <span className="rec-item-foot">
                    <span className="rec-item-tags">금융 {r.finance.length} · 케어 {r.actions.length}</span>
                    <span className="rec-item-when">{relTime(r.completedAt)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          {sel ? <Detail rec={sel} onMemo={onMemo} onDone={onDone} onBack={() => setCompact(true)} /> : (
            <div className="card rec-pick"><div className="rec-pick-t">고객을 선택하세요</div><div className="rec-pick-d">왼쪽 목록에서 상담 준비 건을 선택하면 준비된 금융지원·대본·메모 화면이 열립니다.</div></div>
          )}
        </div>
      )}
    </div>
  );
}

(function () {
  let root = null;
  function doMount(el) { if (!el) return; if (!root) root = ReactDOM.createRoot(el); root.render(<App />); }
  window.MIRIRecord = { mount: doMount, unmount: function () { if (root) { root.unmount(); root = null; } }, __ready: true };
  var existing = document.getElementById('record-mount');
  if (existing && existing.parentNode) {
    var fresh = document.createElement('div');
    fresh.id = 'record-mount'; fresh.className = existing.className;
    existing.parentNode.replaceChild(fresh, existing);
    doMount(fresh);
  }
})();
})();
