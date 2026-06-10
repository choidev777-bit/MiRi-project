/* MIRI — shared data→recommendation engine (plain script, no JSX).
   Exposed as window.MIRIRecommend so the care / report / prep React islands all
   show the SAME recommendations for a given borrower. Signals are the same kind
   of data the care queue scores on; rules turn them into ranked support
   recommendations, each with a reason derived straight from the data. */
(function () {
  // Per-borrower financial signals, keyed by the care-queue id.
  var SIGNALS = {
    park:  { biz: '외식업', region: '정읍', cashGapDate: '6/14', cashGapDays: 9,  repayDate: '6/25', repayNearPayPeak: true,  salesTrendPct: -8,  settlementDelays: 0, cardUtilPct: 58, seasonalDip: false },
    haeng: { biz: '외식업', region: '전주', cashGapDate: '6/10', cashGapDays: 5,  repayDate: '6/20', repayNearPayPeak: true,  salesTrendPct: -16, settlementDelays: 2, cardUtilPct: 71, seasonalDip: false },
    min:   { biz: '서비스업', region: '군산', cashGapDate: null,  cashGapDays: null, repayDate: '6/28', repayNearPayPeak: false, salesTrendPct: -7,  settlementDelays: 0, cardUtilPct: 83, seasonalDip: true },
    woori: { biz: '소매업', region: '익산', cashGapDate: null,  cashGapDays: null, repayDate: '6/30', repayNearPayPeak: false, salesTrendPct: -4,  settlementDelays: 0, cardUtilPct: 49, seasonalDip: false },
    jang:  { biz: '외식업', region: '전주', cashGapDate: null,  cashGapDays: null, repayDate: '7/05', repayNearPayPeak: false, salesTrendPct: 2,   settlementDelays: 0, cardUtilPct: 52, seasonalDip: false, leaseRenewal: true },
    seo:   { biz: '외식업', region: '익산', cashGapDate: null,  cashGapDays: null, repayDate: '7/02', repayNearPayPeak: false, salesTrendPct: -3,  settlementDelays: 0, cardUtilPct: 60, seasonalDip: false, newStore: true },
    kim:   { biz: '외식업', region: '정읍', cashGapDate: null,  cashGapDays: null, repayDate: '7/10', repayNearPayPeak: false, salesTrendPct: 2,   settlementDelays: 0, cardUtilPct: 38, seasonalDip: false },
    han:   { biz: '서비스업', region: '정읍', cashGapDate: null,  cashGapDays: null, repayDate: '7/12', repayNearPayPeak: false, salesTrendPct: 1,   settlementDelays: 0, cardUtilPct: 35, seasonalDip: false },
  };

  function recommend(s) {
    if (!s) return [];
    var recs = [];
    if (s.cashGapDays != null) {
      recs.push({ key: 'cash', title: '운영자금 상담',
        desc: '결제 집중 시기의 단기 자금 공백을 메울 수 있는지 함께 확인해요.',
        reason: '자금 공백 ' + s.cashGapDate + ' 예상 · ' + s.cashGapDays + '일 내',
        priority: s.cashGapDays <= 7 ? 100 : 80 });
    }
    if (s.settlementDelays > 0) {
      recs.push({ key: 'settle', title: '정산 지연 점검',
        desc: '입금이 미뤄진 건을 확인하고 자금 흐름에 미치는 영향을 점검해요.',
        reason: '정산 지연 ' + s.settlementDelays + '건 · 입금 흐름 확인',
        priority: 92 });
    }
    if (s.repayNearPayPeak) {
      recs.push({ key: 'calendar', title: '상환 일정 조정 검토',
        desc: '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봐요.',
        reason: '상환일 ' + s.repayDate + ' · 결제 집중 주와 근접',
        priority: 85 });
    }
    if (s.cardUtilPct >= 70) {
      recs.push({ key: 'card', title: '카드 한도 · 상환 관리',
        desc: '한도 근접 상태를 확인하고 상환·한도 구조를 조정할 수 있는지 봐요.',
        reason: '카드 사용률 ' + s.cardUtilPct + '% · 한도 근접',
        priority: 78 });
    }
    if (s.leaseRenewal) {
      recs.push({ key: 'chart', title: '비용 구조 점검',
        desc: '임대 갱신 시점을 앞두고 고정비 부담 변화를 같이 정리해요.',
        reason: '임대 갱신 임박 · 고정비 비중 점검',
        priority: 74 });
    }
    if (s.seasonalDip || s.salesTrendPct <= -10) {
      recs.push({ key: 'chart', title: '비용 구조 점검',
        desc: '고정비 비중과 매출 흐름을 같이 정리해 부담을 낮출 여지를 찾아요.',
        reason: (s.seasonalDip ? '계절 매출 둔화' : '매출 ' + s.salesTrendPct + '%') + ' · 고정비 비중 점검',
        priority: 70 });
    }
    if (s.newStore) {
      recs.push({ key: 'chart', title: '매출 변동성 점검',
        desc: '개업 초기 매출 변동을 함께 보고 안정적인 운영 흐름을 잡아요.',
        reason: '신규 개업 · 매출 변동성 관찰',
        priority: 68 });
    }
    recs.push({ key: 'doc', title: '소상공인 지원 프로그램',
      desc: '업종·지역 기준으로 신청 가능한 정책 지원을 안내해요.',
      reason: s.biz + '·' + s.region + ' · 신청 가능 정책 매칭',
      priority: 40 });
    // de-dup by title (keep highest priority), then sort
    var seen = {}, out = [];
    recs.sort(function (a, b) { return b.priority - a.priority; });
    recs.forEach(function (r) { if (!seen[r.title]) { seen[r.title] = 1; out.push(r); } });
    return out;
  }

  window.MIRIRecommend = {
    signalsFor: function (id) { return SIGNALS[id] || null; },
    recommend: function (id) { return recommend(SIGNALS[id]); },
    recommendFromSignals: recommend,
  };
})();
