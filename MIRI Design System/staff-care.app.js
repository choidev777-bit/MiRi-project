/* MIRI 관계금융 케어 홈 — 목록형 + 상단 4타일 (DS 정렬)
   · 등급색 = DS 신호색(선명): A초록 B앰버 C주황 D빨강
   · 오늘 먼저 볼 고객 = QueueRow식 목록(등급 좌측, 좌측 색띠 없음, hover=회색면)
   · 상단 4타일: 우선 케어 수 / 등급 분포 도넛 / 지역별 우선 케어(전북 지도) / 위험 사유
   · 상세 = 중앙 모달. 알약/투명배경 없음 */
(function () {
const { useState: useStateC, useMemo: useMemoC, useRef: useRefC, useEffect: useEffectC } = React;
const CD = () => window.MIRICareData;
const TONE = { a: 'var(--grade-a)', b: 'var(--grade-b)', c: 'var(--grade-c)', d: 'var(--grade-d)' };

function GradeTag({ grade, big }) {
  const m = CD().GRADE_META[grade];
  return (
    <span className={'gtag' + (big ? ' big' : '')}>
      <span className="gtag-dot" style={{ background: TONE[m.tone] }} />
      <span className="gtag-l">{grade} {m.label}</span>
    </span>
  );
}
function StatusBadge({ status }) {
  const m = CD().STATUS_META[status];
  return <span className={'stbadge st-' + m.tone}><i />{m.label}</span>;
}
function Delta({ v }) {
  if (v === 0) return <span className="ldelta flat">±0</span>;
  return <span className={'ldelta ' + (v > 0 ? 'up' : 'down')}><span aria-hidden="true">{v > 0 ? '▲' : '▼'}</span>{Math.abs(v)}</span>;
}

/* 위험점수 12개월 추이 — 라인 차트(Y축 라벨 없이, X축 월 단위) */
function TrendLine({ pts, tone }) {
  const W = 340, H = 150, padL = 12, padR = 12, padT = 12, padB = 28;
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const x = (i) => padL + i / (pts.length - 1) * innerW;
  const y = (v) => padT + (1 - v / 100) * innerH;
  const line = pts.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const last = pts.length - 1;
  const now = new Date();
  const months = pts.map((_, i) => new Date(now.getFullYear(), now.getMonth() - (pts.length - 1 - i), 1).getMonth() + 1);
  return (
    <div className="trend">
      <svg viewBox={'0 0 ' + W + ' ' + H} className="trend-svg" preserveAspectRatio="xMidYMid meet">
        <line x1={padL} y1={y(0)} x2={W - padR} y2={y(0)} stroke="var(--hairline-strong)" strokeWidth="1" />
        <line x1={padL} y1={y(75)} x2={W - padR} y2={y(75)} stroke="var(--grade-d)" strokeWidth="1.1" strokeDasharray="4 3" />
        <text x={W - padR} y={y(75) - 4} textAnchor="end" className="trend-th d">D 75</text>
        <line x1={padL} y1={y(55)} x2={W - padR} y2={y(55)} stroke="var(--grade-c)" strokeWidth="1.1" strokeDasharray="4 3" />
        <text x={W - padR} y={y(55) - 4} textAnchor="end" className="trend-th c">C 55</text>
        <path d={line} fill="none" stroke={TONE[tone]} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === last ? 4 : 2.3} fill={i === last ? TONE[tone] : '#fff'} stroke={TONE[tone]} strokeWidth="1.8" />)}
        {months.map((m, i) => <text key={'m' + i} x={x(i)} y={H - 9} textAnchor="middle" className="trend-xl">{m}</text>)}
      </svg>
      <div className="trend-xcap">최근 12개월 · 월 단위</div>
    </div>
  );
}
function ShapBars({ items }) {
  const max = Math.max.apply(null, items.map((d) => d.impact));
  return (
    <div className="shap">
      {items.map((d, i) => (
        <div className="shap-row" key={i}>
          <span className="shap-name">{d.name}</span>
          <span className="shap-track"><span className={'shap-fill ' + d.dir} style={{ width: (d.impact / max * 100) + '%' }} /></span>
          <span className={'shap-val ' + d.dir}>{d.dir === 'down' ? '보호' : '+' + d.impact}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- 목록 행 (DS QueueRow 정렬) ---------- */
function ListRow({ b, onOpen }) {
  return (
    <button type="button" className="lrow" data-bid={b.id} onClick={() => onOpen(b.id)}>
      <span className="lrow-grade"><GradeTag grade={b.grade} big /></span>
      <span className="lrow-main">
        <span className="lrow-top"><span className="lrow-name">{b.name}</span><span className="lrow-sub">{b.owner} 사장님 · {b.region} · {b.biz} · 담당 {b.rm}</span></span>
        <span className="lrow-reason"><span className={'lrow-rtag g-' + b.grade}>{REASON_LABEL[b.arche] || '기타'}</span><span className="lrow-rtext">{b.reasons[0]}</span></span>
      </span>
      <span className="lrow-score"><span className="lrow-num">{b.score}</span><Delta v={b.delta} /></span>
      <span className="lrow-act">{b.action.label}</span>
      <span className="lrow-status"><StatusBadge status={b.status} /></span>
    </button>
  );
}

/* ---------- 등급 분포 도넛 (크게 + 범례 아래) ---------- */
function Donut({ counts, total }) {
  const segs = ['A', 'B', 'C', 'D'];
  const R = 46, C = 2 * Math.PI * R; let acc = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 130 130" className="donut-svg" aria-hidden="true">
        <circle cx="65" cy="65" r={R} fill="none" stroke="#EEF0F2" strokeWidth="16" />
        <g transform="rotate(-90 65 65)">
          {segs.map((g) => {
            const v = counts[g]; if (!v) return null;
            const frac = v / total, dash = frac * C;
            const el = <circle key={g} cx="65" cy="65" r={R} fill="none" stroke={TONE[CD().GRADE_META[g].tone]} strokeWidth="16" strokeDasharray={dash + ' ' + (C - dash)} strokeDashoffset={-acc * C} strokeLinecap="butt" />;
            acc += frac; return el;
          })}
        </g>
        <text x="65" y="72" textAnchor="middle" className="donut-c1">{total}</text>
        <text x="65" y="91" textAnchor="middle" className="donut-c2">담당 차주</text>
      </svg>
    </div>
  );
}
function GradeLegend({ counts }) {
  return (
    <div className="pf-legend">
      {['A', 'B', 'C', 'D'].map((g) => (
        <span className="pf-leg-row" key={g}><i style={{ background: TONE[CD().GRADE_META[g].tone] }} />{g} {CD().GRADE_META[g].label}<b>{counts[g]}</b></span>
      ))}
    </div>
  );
}

/* ---------- 지역 지도 (전북 · 전남 전환) ---------- */
function choro(n) { return n >= 3 ? 'var(--grade-d)' : n === 2 ? 'var(--grade-c)' : n === 1 ? 'var(--grade-b)' : '#E9ECF1'; }
function RegionMap({ counts }) {
  const MAPS = (window.MIRI_REGION_MAPS) ? [window.MIRI_REGION_MAPS.JB, window.MIRI_REGION_MAPS.GJ, window.MIRI_REGION_MAPS.JN] : [];
  const [idx, setIdx] = React.useState(0);
  const [hover, setHover] = React.useState(null);
  if (!MAPS.length) return null;
  const map = MAPS[idx];
  const countOf = (d) => (map.code === 'JB' ? (counts[d.name] || 0) : (d.n || 0));
  const total = map.districts.reduce((s, d) => s + countOf(d), 0);
  const active = map.districts.filter((d) => countOf(d) > 0).length;
  const go = (step) => { setHover(null); setIdx((i) => (i + step + MAPS.length) % MAPS.length); };
  const hd = hover ? map.districts.find((d) => d.name === hover) : null;

  return (
    <div className="rmap">
      <div className="rmap-head">
        <span className="rmap-title">지역별 현황</span>
        <div className="rmap-switch">
          <button type="button" onClick={() => go(-1)} aria-label="이전 지역">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <span className="rmap-region">{map.label}</span>
          <button type="button" onClick={() => go(1)} aria-label="다음 지역">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>
      <div className="rmap-stage">
        <svg viewBox="0 0 320 300" className="rmap-svg" onMouseLeave={() => setHover(null)}>
          {map.districts.map((d) => {
            const n = countOf(d); const on = n > 0; const isHover = hover === d.name;
            return (
              <g key={d.name} onMouseEnter={() => setHover(d.name)} className="rmap-g">
                {d.rings.map((pts, ri) => (
                  <polygon
                    key={ri} points={pts}
                    fill={on ? choro(n) : '#E8EBEF'}
                    className={'rmap-area' + (on ? ' on' : ' off') + (isHover ? ' hl' : '')}
                  />
                ))}
              </g>
            );
          })}
          {map.districts.map((d) => {
            const n = countOf(d);
            if (!n || hover === d.name) return null;
            return <text key={'n' + d.name} x={d.cx} y={d.cy + 3.5} textAnchor="middle" className={'rmap-num' + (n >= 2 ? ' lt' : '')} style={{ pointerEvents: 'none' }}>{n}</text>;
          })}
          {hd && (() => {
            const w = Math.max(54, (hd.name.length * 11) + 30);
            return (
              <g style={{ pointerEvents: 'none' }}>
                <rect x={hd.cx - w / 2} y={hd.cy - 14} width={w} height="21" rx="5" className="rmap-tip-bg" />
                <text x={hd.cx} y={hd.cy + 0.5} textAnchor="middle" className="rmap-tip-txt">{hd.name} · {countOf(hd)}</text>
              </g>
            );
          })()}
        </svg>
        <div className="rmap-read">우선 <b>{active}</b>개 구역 · {total}건</div>
      </div>
      <div className="rmap-legend">
        <span><i style={{ background: '#E9ECF1' }} />0</span>
        <span><i style={{ background: 'var(--grade-b)' }} />1</span>
        <span><i style={{ background: 'var(--grade-c)' }} />2</span>
        <span><i style={{ background: 'var(--grade-d)' }} />3+</span>
      </div>
    </div>
  );
}

/* ---------- 위험 사유 타일 ---------- */
const REASON_LABEL = { cashgap: '자금 공백', sales: '매출 급감', cost: '고정비 부담', settle: '정산 지연', seasonal: '계절 둔화', card: '한도 근접', newstore: '개업 초기', stable: '안정' };
function RiskReasons({ cdList }) {
  const m = {};
  cdList.forEach((b) => { const k = REASON_LABEL[b.arche] || '기타'; m[k] = (m[k] || 0) + 1; });
  const rows = Object.keys(m).map((k) => [k, m[k]]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const max = Math.max.apply(null, rows.map((r) => r[1])) || 1;
  return (
    <div className="rzn">
      {rows.map((r, i) => (
        <div className="rzn-row" key={i}>
          <span className="rzn-k">{r[0]}</span>
          <span className="rzn-track"><span className="rzn-fill" style={{ width: (r[1] / max * 100) + '%' }} /></span>
          <span className="rzn-v">{r[1]}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- 중앙 상세 모달 ---------- */
function EvLine({ cat, items }) {
  return (
    <div className="ev3">
      <div className="ev3-cat">{cat}</div>
      <div className="ev3-rows">
        {items.map((it, i) => <div className="ev3-row" key={i}><span className="ev3-k">{it[0]}</span><span className="ev3-v">{it[1]}</span></div>)}
      </div>
    </div>
  );
}
function DetailModal({ b, open, onClose, onConfirm, onPrep, onAction, comment, setComment }) {
  useEffectC(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    if (open) document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!b) return <div className={'modal-wrap' + (open ? ' open' : '')} style={{ display: open ? 'flex' : 'none' }} aria-hidden="true" />;
  const f = b.forecast, TY = { loan: '대출', gov: '정부지원', extend: '만기연장', restart: '재기지원' }, ev = b.evidence;
  return (
    <div className={'modal-wrap' + (open ? ' open' : '')} role="dialog" aria-modal="true" aria-label={b.name + ' 상세'}>
      <div className="modal-scrim" onClick={onClose} />
      <div className="modal">
        <div className="modal-head">
          <div className="modal-id">
            <div className="modal-name">{b.name} <GradeTag grade={b.grade} big /></div>
            <div className="modal-sub">{b.owner} 사장님 · {b.store} · {b.biz} · 담당 {b.rm}</div>
          </div>
          <button type="button" className="modal-x" onClick={onClose} aria-label="닫기">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="modal-body">
          {(() => { const q = CD().getAppRequests()[b.id]; if (!q) return null; return (
            <div className="m-appreq">
              <span className="m-appreq-ico"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M11 18.5h2" /></svg></span>
              <div className="m-appreq-b"><div className="m-appreq-h"><b>고객앱에서 상담 신청</b> · {q.at} · {q.topic}</div><div className="m-appreq-msg">“{q.msg}”</div></div>
            </div>
          ); })()}
          <div className="m-ai">
            <div className="m-ai-h"><span className="m-ai-mk">AI 해석</span><span className="m-ai-care">{b.gradeMeta.care} · 예상 위험 {b.horizon}</span></div>
            <div className="m-ai-t">{b.ai}</div>
          </div>
          <div className="modal-cols">
            <div className="modal-col">
              <div className="m-risk">
                <div className="m-risk-score"><div className="m-risk-num">{b.score}</div><div className={'m-risk-d ' + (b.delta > 0 ? 'up' : b.delta < 0 ? 'down' : '')}>{b.delta > 0 ? '▲' : b.delta < 0 ? '▼' : '±'}{Math.abs(b.delta)}</div></div>
                <div className="m-fore">
                  {[['3개월', f.m3], ['6개월', f.m6], ['12개월', f.m12]].map((p, i) => (
                    <div className="m-ff" key={i}><span className="m-ff-k">{p[0]}</span><span className="m-ff-v">{p[1]}</span></div>
                  ))}
                </div>
              </div>
              <div className="m-sec" data-tour="m-trend"><div className="m-l">최근 12개월 위험점수 추이</div><TrendLine pts={b.trend} tone={b.gradeMeta.tone} /></div>
              <div className="m-sec" data-tour="m-evidence">
                <div className="m-l">근거</div>
                <EvLine cat="매출" items={ev.sales.map((r) => [r[0], r[1]])} />
                <EvLine cat="상권" items={ev.market.map((r) => [r[0], r[1]])} />
                <EvLine cat="금융행태" items={ev.finance.map((r) => [r[0], r[1]])} />
              </div>
            </div>
            <div className="modal-col">
              {b.finance.length > 0 && (
                <div className="m-sec" data-tour="m-finance">
                  <div className="m-l">맞춤 금융지원 제안 <span className="m-l-mk">미리 추천</span></div>
                  <div className="m-recs">
                    {b.finance.map((r) => (
                      <div className={'m-rec' + (r.lead ? ' lead' : '')} key={r.key}>
                        <span className={'m-rec-tag t-' + r.type}>{TY[r.type]}</span>
                        <div className="m-rec-body"><div className="m-rec-title">{r.title}{r.lead && <span className="m-rec-lead">우선</span>}</div><div className="m-rec-why">{r.reason}</div></div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="m-sec"><div className="m-l">위험 요인 Top 5 <span className="m-l-sub">SHAP</span></div><ShapBars items={b.shap} /></div>
              <div className="m-sec"><div className="m-l">직원 코멘트</div><textarea className="m-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="예: 결제 집중 구간 확인 후 상환일 조정안 우선 제시." /></div>
            </div>
          </div>
        </div>
        <div className="modal-foot">
          <span className="modal-foot-note"><i />고객 승인 전 자동 발송되지 않습니다</span>
          <span className="modal-foot-r">
            <button type="button" className="mbtn sec" onClick={onConfirm}>확인 완료</button>
            <button type="button" className="mbtn primary" onClick={onPrep}>상담 준비로 →</button>
          </span>
        </div>
      </div>
    </div>
  );
}

function Toast({ msg, on }) { return <div className={'toast' + (on ? ' on' : '')} role="status" aria-live="polite">{msg}</div>; }

/* ---------- App ---------- */
function App() {
  const dThresh = CD().DEFAULTS.dThresh;
  const [filter, setFilter] = useStateC('attn');
  const [openId, setOpenId] = useStateC(null);
  const [modalOpen, setModalOpen] = useStateC(false);
  const [statuses, setStatuses] = useStateC({});
  const [comments, setComments] = useStateC({});
  const [reqExpanded, setReqExpanded] = useStateC(false);
  const [toast, setToast] = useStateC({ msg: '', on: false });
  const toastT = useRefC(null), closeT = useRefC(null);
  const showToast = (msg) => { setToast({ msg, on: true }); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast((t) => ({ ...t, on: false })), 2400); };

  const list = useMemoC(() => CD().list(dThresh).map((b) => ({ ...b, status: statuses[b.id] || b.status, statusMeta: CD().STATUS_META[statuses[b.id] || b.status] })), [dThresh, statuses]);
  const g = (b) => CD().gradeOf(b.score, dThresh);
  const cnt = useMemoC(() => { const c = { A: 0, B: 0, C: 0, D: 0 }; list.forEach((b) => c[g(b)]++); return c; }, [list]);
  const cdList = useMemoC(() => list.filter((b) => g(b) === 'C' || g(b) === 'D'), [list]);
  const regionCounts = useMemoC(() => { const m = {}; cdList.forEach((b) => m[b.region] = (m[b.region] || 0) + 1); return m; }, [cdList]);

  const FILTERS = [['attn', '주목'], ['mine', '내 담당'], ['all', '전체'], ['D', 'D 우선'], ['C', 'C 주의'], ['B', 'B 양호'], ['A', 'A 안정']];
  const fcount = useMemoC(() => ({
    attn: list.filter((b) => g(b) === 'C' || g(b) === 'D' || b.delta >= 6 || b.status === 'reopen').length,
    mine: list.filter((b) => b.rm === '김상담').length,
    all: list.length,
    D: cnt.D, C: cnt.C, B: cnt.B, A: cnt.A
  }), [list, cnt, cdList]);
  const focus = useMemoC(() => {
    let r;
    if (filter === 'mine') r = list.filter((b) => b.rm === '김상담');
    else if (filter === 'D') r = list.filter((b) => g(b) === 'D');
    else if (filter === 'C') r = list.filter((b) => g(b) === 'C');
    else if (filter === 'B') r = list.filter((b) => g(b) === 'B');
    else if (filter === 'A') r = list.filter((b) => g(b) === 'A');
    else if (filter === 'all') r = list.slice();
    else r = list.filter((b) => g(b) === 'C' || g(b) === 'D' || b.delta >= 6 || b.status === 'reopen');
    return r.slice().sort((a, b) => b.score - a.score);
  }, [list, filter]);

  const openDetail = (id) => { clearTimeout(closeT.current); setOpenId(id); setModalOpen(true); };
  const closeDetail = () => { setModalOpen(false); closeT.current = setTimeout(() => setOpenId(null), 220); };
  const current = openId ? list.find((b) => b.id === openId) : null;
  const confirm = () => { if (!current) return; setStatuses((s) => ({ ...s, [current.id]: 'confirmed' })); showToast(current.name + ' · 확인 완료'); };
  const goPrep = () => { if (current) { CD().setCase(current.id); setStatuses((s) => ({ ...s, [current.id]: 'preparing' })); } closeDetail(); const btn = document.querySelector('[data-go="prep"]'); if (btn) setTimeout(() => btn.click(), 120); };
  const makeAction = () => { if (current) { CD().setCase(current.id); setStatuses((s) => ({ ...s, [current.id]: 'preparing' })); } closeDetail(); const btn = document.querySelector('[data-go="prep"]'); if (btn) setTimeout(() => btn.click(), 120); };
  const setComment = (v) => { if (current) setComments((c) => ({ ...c, [current.id]: v })); };

  return (
    <React.Fragment>
      <div className="care-head">
        <h1>고객 케어 홈</h1>
        <p>담당 차주 전체를 한눈에 보고, 오늘 먼저 볼 고객을 추려 상세 근거를 확인하세요. 모든 연락·지원은 직원 검토 후 진행됩니다.</p>
      </div>

      <div className="tiles tiles-2">
        <div className="tile tile-portfolio">
          <div className="tile-h">오늘의 케어 현황 <span className="tile-hs">담당 {list.length}곳</span></div>
          <div className="pf-2x2">
            <div className="pf-left">
              <div className="pf-q pf-q-donut"><Donut counts={cnt} total={list.length} /></div>
              <div className="pf-q pf-q-head">
                <span className="pf-headline-n">{cnt.C + cnt.D}</span>
                <span className="pf-headline-l">이번 주<br />우선 케어
                  <em className="pf-headline-dc"><span className="pf-dc"><i className="vf-ndot t-d" />D {cnt.D}</span><span className="pf-dc"><i className="vf-ndot t-c" />C {cnt.C}</span></em>
                </span>
              </div>
            </div>
            <div className="pf-right">
              <div className="pf-q pf-q-legend">
                <div className="pf-col-h">등급 분포</div>
                <GradeLegend counts={cnt} />
              </div>
              <div className="pf-q pf-q-reasons pf-reasons">
                <div className="pf-col-h">주요 위험 사유 <span>C·D</span></div>
                <RiskReasons cdList={cdList} />
              </div>
            </div>
          </div>
        </div>
        <div className="tile tile-map">
          <RegionMap counts={regionCounts} />
        </div>
      </div>

      {(() => {
        const reqs = CD().getAppRequests();
        const reqList = list.filter((b) => reqs[b.id]).sort((a, b) => b.score - a.score);
        if (!reqList.length) return null;
        const BASE = 6;
        const shown = reqExpanded ? reqList : reqList.slice(0, BASE);
        const extra = reqList.length - BASE;
        const canExpand = !reqExpanded && extra > 0;
        return (
          <div className="appreq">
            <div className="appreq-h">
              <span className="appreq-title">
                <span className="appreq-ico"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M11 18.5h2" /></svg></span>
                고객앱에서 들어온 상담 신청<span className="appreq-cnt">{reqList.length}건</span>
              </span>
              <span className="appreq-sub">고객이 직접 신청했어요 · 바로 상담을 준비하세요</span>
            </div>
            <div className="appreq-list">
              {shown.map((b) => {
                const q = reqs[b.id];
                return (
                  <div className="appreq-card" key={b.id}>
                    <div className="appreq-top"><GradeTag grade={b.grade} big /><span className="appreq-at">{q.at}</span></div>
                    <div className="appreq-nm">{b.name}</div>
                    <div className="appreq-topic">{q.topic}</div>
                    <div className="appreq-msg">“{q.msg}”</div>
                    <div className="appreq-acts">
                      <button type="button" className="appreq-btn ghost" onClick={() => openDetail(b.id)}>근거 보기</button>
                      <button type="button" className="appreq-btn primary" onClick={() => { CD().setCase(b.id); setStatuses((s) => ({ ...s, [b.id]: 'preparing' })); const btn = document.querySelector('[data-go="prep"]'); if (btn) setTimeout(() => btn.click(), 60); }}>상담 준비 →</button>
                    </div>
                  </div>
                );
              })}
            </div>
            {canExpand && (
              <div className="appreq-more">
                <button type="button" className="appreq-more-btn" onClick={() => setReqExpanded(true)}>
                  신청 {extra}건 더보기
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                </button>
              </div>
            )}
            {reqExpanded && reqList.length > BASE && (
              <div className="appreq-more">
                <button type="button" className="appreq-more-btn" onClick={() => setReqExpanded(false)}>
                  접기
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M18 15l-6-6-6 6" /></svg>
                </button>
              </div>
            )}
          </div>
        );
      })()}

      <div className="listwrap">
        <div className="cl-head"><h2>오늘 먼저 볼 고객</h2><span className="cl-count">{focus.length}곳</span></div>
        <div className="focus-filters">
          {FILTERS.map((ff) => (
            <button key={ff[0]} type="button" className={'ffilter' + (filter === ff[0] ? ' on' : '')} onClick={() => setFilter(ff[0])}>
              {ff[1]}<span className="ffilter-n">{fcount[ff[0]]}</span>
            </button>
          ))}
        </div>
        <div className="list">
          <div className="list-head"><span>등급</span><span>고객 · 사유</span><span className="lh-c">위험점수</span><span>추천 케어</span><span>상태</span></div>
          {focus.length ? focus.map((b) => <ListRow key={b.id} b={b} onOpen={openDetail} />) : <div className="list-empty">해당 조건의 차주가 없어요.</div>}
        </div>
        <div className="care-foot"><span className="care-foot-dot" />위험점수는 매출·정산·상권·금융행태 변화 기반의 업무 보조 지표이며 자동 판정이 아닙니다. 행을 누르면 근거와 케어 액션이 열립니다.</div>
      </div>

      <DetailModal b={current} open={modalOpen} onClose={closeDetail} onConfirm={confirm} onPrep={goPrep} onAction={makeAction}
        comment={current ? (comments[current.id] || '') : ''} setComment={setComment} />
      <Toast msg={toast.msg} on={toast.on} />
    </React.Fragment>
  );
}

(function () {
  let root = null;
  function doMount(el) { if (!el) return; if (!root) root = ReactDOM.createRoot(el); root.render(<App />); }
  window.MIRICare = { mount: doMount, unmount: function () { if (root) { root.unmount(); root = null; } }, __ready: true };
  var existing = document.getElementById('care-mount');
  if (existing && existing.parentNode) {
    var fresh = document.createElement('div');
    fresh.id = 'care-mount'; fresh.className = existing.className;
    existing.parentNode.replaceChild(fresh, existing);
    doMount(fresh);
  }
})();
})();
