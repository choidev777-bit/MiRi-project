/* MIRI 직원 데모 — 상담 준비 화면 (DS 컴포넌트 구동)
   Reuses existing prep CSS (.aibox/.qlist/.qrow/.supgrid/.supcard/.phrase…) and
   renders evidence/actions via EvidenceChip · Button. Question checklist holds
   React state. Mounted into #prep-mount by the vanilla router (staff-care pattern). */
const { useState: useStateP } = React;

const P_Q = [
  ['이번 달 가장 부담되는 결제일은 언제인가요?', '결제 집중 시점을 함께 확인합니다'],
  ['상환 일정 조정이 필요하신가요?', '상환일을 결제 집중 주 이후로 옮길 수 있어요'],
  ['운영자금이 필요한 기간은 어느 정도인가요?', '단기·일시적 자금 공백 여부를 확인합니다'],
];
const P_SUP = [
  ['cash', '운영자금 상담', '결제 집중 시기의 단기 자금 공백을 메울 수 있는지 함께 확인해요.', '6월 결제 집중 · 자금 공백 6/14 예상'],
  ['calendar', '상환 일정 조정 검토', '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봐요.', '상환일 6/25 · 결제 집중 주와 근접'],
  ['doc', '소상공인 지원 프로그램', '업종·지역 기준으로 신청 가능한 정책 지원을 안내해요.', '외식업·정읍 · 신청 가능 정책 매칭'],
];
const P_DOCS = ['사업자등록증 사본', '최근 3개월 매출 내역', '임대차계약서 (해당 시)'];
const P_FOLLOW = [['d7', '1주 후 · 6/14'], ['d14', '2주 후 · 6/21'], ['pick', '직접 선택']];
const P_ICON = {
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 9h16M9 3v4M15 3v4"/>',
  doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 13h5M10 16h5"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
  chart: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16l3-4 3 2 4-6"/>',
  settle: '<path d="M12 3v18"/><path d="M7 7h7a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h7"/>',
};

/* ===== Data → recommendation engine =========================================
   Each borrower carries financial SIGNALS (the same data the care queue scores
   on). Rules below turn those signals into ranked support recommendations, each
   with a reason derived straight from the data — so a different customer's data
   yields different proposals. Top 3 by priority are shown. */
const BORROWER_PROFILES = [
  {
    id: 'park', name: '박진설', store: '정읍 한식당', biz: '외식업', region: '정읍', state: 'caution', stateLabel: '주의',
    signals: { cashGapDate: '6/14', cashGapDays: 9, repayDate: '6/25', repayNearPayPeak: true, salesTrendPct: -8, settlementDelays: 0, cardUtilPct: 58, seasonalDip: false },
    summary: '안정적인 거래를 이어오고 있으나, 이번 달 식자재 결제와 인건비 지급이 겠쳐 단기 현금흐름 부담이 커질 수 있습니다.',
  },
  {
    id: 'happy', name: '행복분식', store: '전주 덕진점', biz: '외식업', region: '전주', state: 'risk', stateLabel: '우선 개입',
    signals: { cashGapDate: '6/10', cashGapDays: 5, repayDate: '6/20', repayNearPayPeak: true, salesTrendPct: -19, settlementDelays: 2, cardUtilPct: 71, seasonalDip: false },
    summary: '정산 지연과 카드매출 급감이 겹쳐 이번 주 자금 공백이 임박했습니다. 먼저 연락드려 단기 자금과 입금 흐름을 같이 점검하는 게 좋겠습니다.',
  },
  {
    id: 'flower', name: '민들레꽃집', store: '군산 수송점', biz: '서비스업', region: '군산', state: 'caution', stateLabel: '주의',
    signals: { cashGapDate: null, cashGapDays: null, repayDate: '6/28', repayNearPayPeak: false, salesTrendPct: -6, settlementDelays: 0, cardUtilPct: 83, seasonalDip: true },
    summary: '계절적 매출 둔화와 카드 한도 사용률 상승이 같이 나타납니다. 당장의 자금 공백보다는 비용 구조와 한도 관리를 먼저 살펴보면 좋겠습니다.',
  },
];

function recommendSupports(p) {
  const s = p.signals;
  const recs = [];
  // 1) 자금 공백 — 공백일이 가까울수록 우선
  if (s.cashGapDays != null) {
    recs.push({
      key: 'cash', title: '운영자금 상담',
      desc: '결제 집중 시기의 단기 자금 공백을 메울 수 있는지 함께 확인해요.',
      reason: '자금 공백 ' + s.cashGapDate + ' 예상 · ' + s.cashGapDays + '일 내',
      priority: s.cashGapDays <= 7 ? 100 : 80,
    });
  }
  // 2) 정산 지연
  if (s.settlementDelays > 0) {
    recs.push({
      key: 'settle', title: '정산 지연 점검',
      desc: '입금이 미뤄진 건을 확인하고 자금 흐름에 미치는 영향을 점검해요.',
      reason: '정산 지연 ' + s.settlementDelays + '건 · 입금 흐름 확인',
      priority: 92,
    });
  }
  // 3) 상환 일정 조정
  if (s.repayNearPayPeak) {
    recs.push({
      key: 'calendar', title: '상환 일정 조정 검토',
      desc: '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봐요.',
      reason: '상환일 ' + s.repayDate + ' · 결제 집중 주와 근접',
      priority: 85,
    });
  }
  // 4) 카드 한도 관리
  if (s.cardUtilPct >= 70) {
    recs.push({
      key: 'card', title: '카드 한도 · 상환 관리',
      desc: '한도 근접 상태를 확인하고 상환·한도 구조를 조정할 수 있는지 봐요.',
      reason: '카드 사용률 ' + s.cardUtilPct + '% · 한도 근접',
      priority: 78,
    });
  }
  // 5) 비용 구조 · 매출 둔화
  if (s.seasonalDip || s.salesTrendPct <= -10) {
    recs.push({
      key: 'chart', title: '비용 구조 점검',
      desc: '고정비 비중과 매출 흐름을 같이 정리해 부담을 낮출 여지를 찾아요.',
      reason: (s.seasonalDip ? '계절 매출 둔화' : '매출 ' + s.salesTrendPct + '%') + ' · 고정비 비중 점검',
      priority: 70,
    });
  }
  // 6) 정책 지원 — 항상 후보(가장 낮은 우선순위)
  recs.push({
    key: 'doc', title: '소상공인 지원 프로그램',
    desc: '업종·지역 기준으로 신청 가능한 정책 지원을 안내해요.',
    reason: p.biz + '·' + p.region + ' · 신청 가능 정책 매칭',
    priority: 40,
  });
  recs.sort((a, b) => b.priority - a.priority);
  return recs.slice(0, 3);
}
function PIcon({ k }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: P_ICON[k] }} />;
}
function PCheck() {
  return <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4 10-11" /></svg>;
}

const CASE_TO_BI = { park: 0, haeng: 1, happy: 1, min: 2 };
const STATE_TONE = { safe: 'var(--grade-a)', watch: 'var(--grade-b)', caution: 'var(--grade-c)', risk: 'var(--grade-d)' };

function Prep() {
  const { EvidenceChip, Button } = window.MIRIDesignSystem_eb0ed5;
  const initialBi = CASE_TO_BI[window.MIRICareData ? window.MIRICareData.getCase() : ''] || 0;
  const [bi, setBi] = useStateP(initialBi);
  const profile = BORROWER_PROFILES[bi];
  const recs = (window.MIRIRecommend
    ? window.MIRIRecommend.recommendFromSignals(Object.assign({ biz: profile.biz, region: profile.region }, profile.signals)).slice(0, 3)
    : recommendSupports(profile));
  const [checked, setChecked] = useStateP([false, false, false]);
  const toggle = (i) => setChecked((c) => c.map((v, j) => (j === i ? !v : v)));
  const [docs, setDocs] = useStateP([false, false, false]);
  const toggleDoc = (i) => setDocs((c) => c.map((v, j) => (j === i ? !v : v)));
  const [followup, setFollowup] = useStateP(null);
  const go = (id) => { var b = document.querySelector('[data-go="' + id + '"]'); if (b) b.click(); };
  const pickBorrower = (i) => { setBi(i); setChecked([false, false, false]); setDocs([false, false, false]); setFollowup(null); };

  return (
    <div className="page">
      <div className="pagehead"><h1>미리 AI 상담 준비</h1><p>고객의 최근 흐름을 바탕으로 상담 준비 내용을 정리했습니다.</p></div>

      <div className="prep-head">
        <div className="prep-cust">
          <span className="prep-ava">{profile.name.slice(0, 1)}</span>
          <div className="prep-cust-id">
            <div className="prep-cust-n">{profile.name} 사장님 <span className="prep-grade" style={{ color: STATE_TONE[profile.state] }}><i style={{ background: STATE_TONE[profile.state] }} />{profile.stateLabel}</span></div>
            <div className="prep-cust-s">{profile.store} · {profile.biz} · {profile.region} · 오늘 상담 예정</div>
          </div>
        </div>
        <label className="prep-switch">
          <span className="prep-switch-l">상담 대상</span>
          <select value={bi} onChange={(e) => pickBorrower(+e.target.value)}>
            {BORROWER_PROFILES.map((b, i) => <option key={b.id} value={i}>{b.name} · {b.store}</option>)}
          </select>
        </label>
      </div>

      <div className="stack" style={{ gap: '22px' }}>

        <div className="prep-ai">
          <div className="prep-ai-top">
            <span className="prep-ai-mk">AI 상담 준비 요약</span>
            <span className="prep-ai-meta">동의된 운영·매출 데이터 기준 · 직원 확인용</span>
          </div>
          <div className="prep-ai-t">{profile.summary}</div>
          <div className="prep-ai-foot">
            <span className="pf-i"><b>근거</b> 6월 결제 집중·매출 흐름</span>
            <span className="pf-sep">·</span>
            <span className="pf-i"><b>동의 범위</b> 운영·매출 분석</span>
            <span className="pf-note">최종 판단과 안내는 직원이 진행합니다</span>
          </div>
        </div>

        <div className="block">
          <div className="bhead"><h2>상담에서 확인할 질문</h2><span className="hint">체크하며 상담을 진행하세요</span></div>
          <div className="card qlist">
            {P_Q.map((q, i) => (
              <div className={'qrow' + (checked[i] ? ' checked' : '')} key={i} role="button" tabIndex={0} aria-pressed={checked[i]}
                onClick={() => toggle(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(i); } }}>
                <span className="qbox" aria-hidden="true"><PCheck /></span>
                <div><div className="qt">{q[0]}</div><div className="qd">{q[1]}</div></div>
              </div>
            ))}
          </div>
        </div>

        <div className="block">
          <div className="bhead"><h2>제안 가능한 지원 <span className="airec"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></svg>미리 추천</span></h2><span className="hint">{profile.name} 사장님 데이터 기준 자동 추천 · 최종 판단은 직원</span></div>
          <div className="supgrid">
            {recs.map((s, i) => (
              <div className={'supcard' + (i === 0 ? ' lead' : '')} key={s.key}>
                <div className="sh"><span className="si"><PIcon k={s.key} /></span><span className="st">{s.title}</span>{i === 0 && <span className="sprio">우선 제안</span>}</div>
                <div className="sd">{s.desc}</div>
                <div className="srec"><span className="srec-dot" aria-hidden="true" />{s.reason}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="block">
          <div className="bhead"><h2>상담 표현 가이드</h2><span className="hint">고객이 평가받는 느낌이 들지 않도록</span></div>
          <div className="card phrase">
            <div className="pcol avoid">
              <div className="ph"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>이렇게는 피해요</div>
              <div className="prow">"위험합니다"</div>
              <div className="prow">"신용에 문제가 있습니다"</div>
            </div>
            <div className="pcol prefer">
              <div className="ph"><PCheck />이렇게 말해요</div>
              <div className="prow">"함께 점검해보겠습니다"</div>
              <div className="prow">"현금흐름 부담을 줄일 방법을 찾아보겠습니다"</div>
            </div>
          </div>
        </div>

        <div className="block">
          <div className="bhead"><h2>상담 후 할 일</h2><span className="hint">상담을 마치며 함께 정해요</span></div>
          <div className="card afterwrap">
            <div className="aftersec">
              <div className="afterlbl">후속 연락 일정</div>
              <div className="chiprow">
                {P_FOLLOW.map((o) => (
                  <button key={o[0]} type="button" className={'datechip' + (followup === o[0] ? ' on' : '')} aria-pressed={followup === o[0]} onClick={() => setFollowup(o[0])}>{o[1]}</button>
                ))}
              </div>
            </div>
            <div className="aftersec">
              <div className="afterlbl">필요 서류 체크리스트 <span className="aftercount">{docs.filter(Boolean).length}/{P_DOCS.length}</span></div>
              <div className="doclist">
                {P_DOCS.map((d, i) => (
                  <button key={i} type="button" className={'docrow' + (docs[i] ? ' on' : '')} aria-pressed={docs[i]} onClick={() => toggleDoc(i)}>
                    <span className="docbox" aria-hidden="true"><PCheck /></span><span className="doct">{d}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <Button variant="secondary" size="md" onClick={() => go('care')}>케어 홈으로</Button>
          <Button variant="dashboard" size="md" onClick={() => { var t = document.querySelector('[data-ctab="record"]'); if (t) t.click(); }}>상담 완료 · 기록 남기기 →</Button>
        </div>
      </div>
    </div>
  );
}

/* Mount into #prep-mount when 상담 준비 is active (staff-care swap-fresh pattern). */
(function () {
  let root = null;
  function doMount(el) { if (!el) return; if (!root) root = ReactDOM.createRoot(el); root.render(<Prep />); }
  window.MIRIPrep = {
    mount: doMount,
    unmount: function () { if (root) { root.unmount(); root = null; } },
    __ready: true,
  };
  var existing = document.getElementById('prep-mount');
  if (existing && existing.parentNode) {
    var fresh = document.createElement('div');
    fresh.id = 'prep-mount';
    fresh.className = existing.className;
    existing.parentNode.replaceChild(fresh, existing);
    doMount(fresh);
  }
})();
