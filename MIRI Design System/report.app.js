/* MIRI 직원 데모 — 고객 리포트 화면 (DS 컴포넌트 구동)
   Reuses the demo's existing report CSS classes (.profile/.statuscard/.flow3/
   .chartcard/.keypoints…) but renders state/evidence/action through real design-
   system components: SignalBadge · EvidenceChip · Button. Mounted as a React
   island into #report-mount by the vanilla router (same pattern as staff-care). */
const { useState: useStateR } = React;

const R_FLOW = [
  ['var(--watch)', '매출 입금', '전월 대비 소폭 감소했어요. 저녁 시간대 주문이 조금 줄었습니다.', '전월 대비 -8%', 'var(--watch-text)'],
  ['var(--watch)', '고정비', '식자재·인건비 결제가 이번 달 특정 주에 집중되어 있어요.', '6월 넷째 주 집중', 'var(--watch-text)'],
  ['var(--check)', '상환 일정', '월말 상환이 예정되어 있어요. 결제 집중 시기와 가깝습니다.', '6/25 · 142만원', 'var(--check-text)'],
];
const R_KP = [
  ['1', '이번 달 결제일이 특정 주에 집중되어 있나요?', '식자재·인건비·상환이 6월 넷째 주에 겹칩니다.'],
  ['2', '단기 운영자금이 필요한 상황인가요?', '결제 집중 시기에 일시적 자금 공백이 생길 수 있어요.'],
  ['3', '기존 상환 일정 조정이 도움이 될까요?', '상환일을 결제 집중 주 이후로 옮길 수 있는지 검토합니다.'],
];

// 3개월 수입 vs 지출 (만원) — 매출은 줄고 고정비는 늘어 이익 여력(gap)이 좁아짐
const RG = { months: ['4월', '5월', '6월'], sales: [620, 580, 530], cost: [380, 410, 470] };
// 잔액 흐름 (최근 5주, 만원)
const R_LINE = [780, 690, 640, 520, 470];
// 동종업종·상권 비교 — 정읍 한식당 평균 대비
const R_PEER = [
  { label: '월 매출', me: 530, avg: 580, unit: '만원', tone: 'low', note: '평균보다 낮음' },
  { label: '고정비 비중', me: 47, avg: 38, unit: '%', tone: 'high', note: '평균보다 높음' },
  { label: '재방문율', me: 64, avg: 52, unit: '%', tone: 'good', note: '강점' },
  { label: '객단가', me: 1.4, avg: 1.3, unit: '만원', tone: 'flat', note: '평균 수준' },
];
// 매출 구성 (도넛) — 시간대별 매출 비중 (고정비 구성 % 대신 — 영업의 매출 구조가 은행 입장에서 더 유용)
const R_SALES_MIX = [
  ['점심', 46, 'var(--primary)'],
  ['저녁', 35, 'var(--check)'],
  ['배달·포장', 19, 'var(--watch)'],
];

// 수입 vs 지출 그룹 막대 — 매출(파랑) / 고정비(주황)
function GroupedBars() {
  const max = Math.max.apply(null, RG.sales.concat(RG.cost)) * 1.12;
  return (
    <div className="gb">
      {RG.months.map((m, i) => {
        const margin = RG.sales[i] - RG.cost[i];
        return (
          <div className="gb-grp" key={i}>
            <div className="gb-bars">
              <div className="gb-col">
                <span className="gb-val">{RG.sales[i]}</span>
                <div className="gb-bar sales" style={{ height: (RG.sales[i] / max * 100) + '%' }} />
              </div>
              <div className="gb-col">
                <span className="gb-val cost">{RG.cost[i]}</span>
                <div className="gb-bar cost" style={{ height: (RG.cost[i] / max * 100) + '%' }} />
              </div>
            </div>
            <div className="gb-x">{m}<span className="gb-margin">여유 {margin}</span></div>
          </div>
        );
      })}
    </div>
  );
}

// 잔액 흐름 — 큰 그라데이션 영역. 값 라벨은 HTML로 띄워 가로 늘어짐 방지
function BalanceArea({ pts }) {
  const max = Math.max.apply(null, pts), min = Math.min.apply(null, pts);
  const W = 320, H = 132, padT = 18, padB = 26, span = max - min || 1;
  const x = (i) => 8 + i / (pts.length - 1) * (W - 16);
  const y = (v) => padT + (1 - (v - min) / span) * (H - padT - padB);
  const coords = pts.map((v, i) => [x(i), y(v)]);
  const line = coords.map((c, i) => (i ? 'L' : 'M') + c[0].toFixed(1) + ' ' + c[1].toFixed(1)).join(' ');
  const area = line + ' L' + x(pts.length - 1).toFixed(1) + ' ' + (H - padB) + ' L' + x(0).toFixed(1) + ' ' + (H - padB) + ' Z';
  const last = pts.length - 1;
  return (
    <div className="barea-wrap">
      <svg viewBox={'0 0 ' + W + ' ' + H} className="barea" preserveAspectRatio="none">
        <defs>
          <linearGradient id="bareaG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.20" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="8" y1={padT + (H - padT - padB) * 0.5} x2={W - 8} y2={padT + (H - padT - padB) * 0.5} stroke="var(--hairline)" strokeWidth="1" strokeDasharray="3 4" />
        <path d={area} fill="url(#bareaG)" stroke="none" />
        <path d={line} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c, i) => <circle key={i} cx={c[0]} cy={c[1]} r={i === last ? 4 : 2.6} fill="#fff" stroke="var(--primary)" strokeWidth={i === last ? 3 : 2} />)}
      </svg>
      <span className="barea-tag" style={{ left: (x(0) / W * 100) + '%', top: (y(pts[0]) / H * 100) + '%' }}>{pts[0]}</span>
      <span className="barea-tag end" style={{ left: (x(last) / W * 100) + '%', top: (y(pts[last]) / H * 100) + '%' }}>{pts[last]}</span>
    </div>
  );
}

// 동종업종 비교 — 내 값(막대) + 평균(눈금)
function CompareRow({ d }) {
  // 평균 눈금을 모든 행에서 같은 x(고정)에 두고, 막대는 평균 대비 비율로 그린다.
  // → 왼쪽에 일관된 '평균' 기준선이 생기고 각 막대가 평균 대비 위/아래로 바로 읽힌다.
  const AVG_X = 64;
  const avgPct = AVG_X;
  const mePct = Math.max(8, Math.min(95, (d.me / d.avg) * AVG_X));
  return (
    <div className="cmp">
      <div className="cmp-top">
        <span className="cmp-label">{d.label}</span>
        <span className="cmp-me">{d.me}{d.unit === '%' ? '%' : ''}<span className="cmp-unit">{d.unit !== '%' ? d.unit : ''}</span></span>
      </div>
      <div className="cmp-track">
        <div className={'cmp-fill ' + d.tone} style={{ width: mePct + '%' }} />
        <div className="cmp-avg" style={{ left: avgPct + '%' }}><i /></div>
      </div>
      <div className="cmp-foot"><span className={'cmp-note ' + d.tone}>{d.note}</span><span className="cmp-avglbl">한식당 평균 {d.avg}{d.unit === '%' ? '%' : d.unit}</span></div>
    </div>
  );
}

// 도넛 — 중앙 라벨은 props
function Donut({ data, c1, c2 }) {
  const total = data.reduce((s, d) => s + d[1], 0);
  const R = 56, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 150 150" className="donut-svg">
        <g transform="rotate(-90 75 75)">
          {data.map((d, i) => {
            const frac = d[1] / total;
            const dash = frac * C;
            const seg = (
              <circle key={i} cx="75" cy="75" r={R} fill="none" stroke={d[2]} strokeWidth="22"
                strokeDasharray={dash + ' ' + (C - dash)} strokeDashoffset={-acc * C} />
            );
            acc += frac;
            return seg;
          })}
        </g>
        <text x="75" y="70" textAnchor="middle" className="donut-c1">{c1}</text>
        <text x="75" y="90" textAnchor="middle" className="donut-c2">{c2}</text>
      </svg>
      <div className="donut-legend">
        {data.map((d, i) => (
          <div className="donut-li" key={i}><span className="donut-dot" style={{ background: d[2] }} /><span className="donut-name">{d[0]}</span><span className="donut-pct">{d[1]}%</span></div>
        ))}
      </div>
    </div>
  );
}

function Report() {
  const { SignalBadge, EvidenceChip, Button } = window.MIRIDesignSystem_eb0ed5;
  const goPrep = () => { var b = document.querySelector('[data-go="prep"]'); if (b) b.click(); };

  return (
    <div className="page">
      <div className="pagehead"><h1>고객 상세 리포트</h1><p>상담 준비를 위해 박진설 사장님의 최근 상황을 정리했습니다.</p></div>
      <div className="stack" style={{ gap: '22px' }}>

        <div className="card profile">
          <span className="pa"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8.5" r="4" /><path d="M4 20.5a8 8 0 0 1 16 0z" /></svg></span>
          <div>
            <div className="pn">박진설 사장님 <SignalBadge state="watch" audience="staff" label="주의" size="sm" /></div>
            <div className="pm">정읍 한식당 · 한식 · 정읍</div>
          </div>
          <div className="facts">
            <div className="fact"><div className="fk">거래 기간</div><div className="fv">4년 8개월</div></div>
            <div className="fact"><div className="fk">최근 상담 신청</div><div className="fv">2026.06.07</div></div>
            <div className="fact"><div className="fk">담당</div><div className="fv">김상담 주임</div></div>
          </div>
        </div>

        <div className="card statuscard">
          <div className="seclabel" style={{ marginBottom: '14px' }}>관계금융 상태</div>
          <div className="status2">
            <div className="score2">
              <div className="score2-num">72</div>
              <div className="score2-side">
                <SignalBadge state="watch" audience="staff" label="주의" size="sm" />
                <span className="score2-delta">지난달 78 <span className="dn">▼6</span></span>
              </div>
            </div>
            <div className="interp">
              <div className="lead">안정적인 거래 흐름은 유지되고 있으나, 이번 달 고정비 부담이 커졌습니다.</div>
              <div className="para">4년 넘게 성실히 거래해온 고객이에요. 점수보다는 이번 달 현금흐름이 잠시 빠듯해진 맥락을 함께 살펴보는 것이 중요합니다.</div>
              <div className="statusmeta">
                <span><b>출처</b> 카드매출·정산·상환 일정</span>
                <span className="sep">·</span>
                <span><b>동의 범위</b> 운영·매출 분석</span>
                <span className="sep">·</span>
                <span><b>업데이트</b> 오늘 09:20</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card chartcard">
          <div className="chart2">
            <div className="chartblock">
              <div className="cb-head">
                <div className="cb-title">수입 vs 지출 <span className="cb-sub">최근 3개월 · 만원</span></div>
                <div className="cb-legend"><span className="lg"><i className="dot sales" />매출 입금</span><span className="lg"><i className="dot cost" />고정비 지출</span></div>
              </div>
              <GroupedBars />
              <div className="cb-foot"><span className="cb-foot-em">매출과 고정비의 차이가 240 → 60만원으로 좁아졌어요.</span> 매출은 줄고 고정비는 늘어 격차가 빠르게 붙고 있습니다.</div>
            </div>
            <div className="chartblock">
              <div className="cb-head">
                <div className="cb-title">잔액 흐름 <span className="cb-sub">최근 5주 · 만원</span></div>
                <span className="cb-trend down">−40%</span>
              </div>
              <BalanceArea pts={R_LINE} />
              <div className="cb-foot">5주 전 <b>780</b>에서 <b>470만원</b>까지 꾸준히 내려왔어요. 결제 집중 주를 지나며 더 빠듯해질 수 있습니다.</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="seclabel" style={{ marginBottom: '4px' }}>동종업종 · 상권 비교</div>
          <div className="cmp-cap">정읍 한식당 18곳 평균과 비교했어요. 매출은 평균에 가깝지만 <b>고정비 비중이 높고</b>, <b>재방문은 강점</b>입니다.</div>
          <div className="cmp-grid">
            <div className="cmp-list">
              {R_PEER.map((d, i) => <CompareRow d={d} key={i} />)}
            </div>
            <div className="cmp-donut">
              <Donut data={R_SALES_MIX} c1="매출 구성" c2="시간대" />
            </div>
          </div>
        </div>

        <div className="cols">
          <div className="stack" style={{ gap: '22px' }}>

            <div className="card" style={{ padding: '20px 22px' }}>
              <div className="seclabel" style={{ marginBottom: '14px' }}>최근 흐름 요약</div>
              <div className="flow3">
                {R_FLOW.map((f, i) => (
                  <div className="fitem" key={i}>
                    <div className="fh"><i style={{ background: f[0] }} />{f[1]}</div>
                    <div className="fd">{f[2]}</div>
                    <div className="fdelta" style={{ color: f[4] }}>{f[3]}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card keypoints">
              <div className="seclabel" style={{ marginBottom: '14px' }}>직원이 확인할 핵심 포인트</div>
              {R_KP.map((k, i) => (
                <div className="kp" key={i}><span className="kn">{k[0]}</span><div><div className="kt">{k[1]}</div><div className="kd">{k[2]}</div></div></div>
              ))}
            </div>
          </div>

          <div className="stack">
            <div className="card" style={{ padding: '20px 22px' }}>
              <div className="seclabel" style={{ marginBottom: '12px' }}>주요 니즈 <span className="airec" style={{ marginLeft: '6px' }}><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></svg>미리 추천</span></div>
              <div className="stack" style={{ gap: '10px' }}>
                {(window.MIRIRecommend ? window.MIRIRecommend.recommend('park') : []).slice(0, 3).map((r) => (
                  <div className="needrow" key={r.key}>{r.title}<span className="needrow-why">{r.reason}</span></div>
                ))}
              </div>
            </div>
            <div className="card" style={{ padding: '20px 22px' }}>
              <div className="seclabel" style={{ marginBottom: '14px' }}>최근 접촉 이력</div>
              <div className="stack" style={{ gap: '14px' }}>
                {[['2026.05.12', '정기 점검 · 전화', '특이사항 없음'], ['2026.02.20', '만기연장 안내 · 방문', '서류 보완 후 연장 완료'], ['2025.11.08', '매출 부진 상담 · 전화', '상권 변화 함께 확인']].map((c, i) => (
                  <div key={i} style={{ display: 'flex', gap: '11px' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '999px', background: 'var(--hairline-strong)', flex: 'none', marginTop: '6px' }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--ink)' }}>{c[1]}</div>
                      <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '2px' }}>{c[0]} · {c[2]}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="card" style={{ padding: '20px 22px' }}>
              <div className="seclabel" style={{ marginBottom: '8px' }}>다음 단계</div>
              <div style={{ fontSize: '13.5px', lineHeight: '21px', color: 'var(--ink-soft)' }}>미리가 정리한 상담 준비 내용을 확인하고, 상담에서 무엇을 함께 확인할지 미리 챙겨보세요.</div>
              <div style={{ marginTop: '16px' }}>
                <Button variant="dashboard" size="md" fullWidth onClick={goPrep}>상담 준비 보기 →</Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Mount into #report-mount when 고객 리포트 is active. Standalone copy wins
   (same swap-fresh-node trick as staff-care.app.js). */
(function () {
  let root = null;
  function doMount(el) { if (!el) return; if (!root) root = ReactDOM.createRoot(el); root.render(<Report />); }
  window.MIRIReport = {
    mount: doMount,
    unmount: function () { if (root) { root.unmount(); root = null; } },
    __ready: true,
  };
  var existing = document.getElementById('report-mount');
  if (existing && existing.parentNode) {
    var fresh = document.createElement('div');
    fresh.id = 'report-mount';
    fresh.className = existing.className;
    existing.parentNode.replaceChild(fresh, existing);
    doMount(fresh);
  }
})();
