/* @ds-bundle: {"format":3,"namespace":"MIRIDesignSystem_eb0ed5","components":[{"name":"Button","sourcePath":"components/core/Button.jsx"},{"name":"EvidenceChip","sourcePath":"components/core/EvidenceChip.jsx"},{"name":"SignalBadge","sourcePath":"components/core/SignalBadge.jsx"},{"name":"BottomSheet","sourcePath":"components/customer/BottomSheet.jsx"},{"name":"SignalCard","sourcePath":"components/customer/SignalCard.jsx"},{"name":"DataTable","sourcePath":"components/forms/DataTable.jsx"},{"name":"FormField","sourcePath":"components/forms/FormField.jsx"},{"name":"Modal","sourcePath":"components/forms/Modal.jsx"},{"name":"SearchInput","sourcePath":"components/forms/SearchInput.jsx"},{"name":"Select","sourcePath":"components/forms/Select.jsx"},{"name":"TextInput","sourcePath":"components/forms/TextInput.jsx"},{"name":"Textarea","sourcePath":"components/forms/Textarea.jsx"},{"name":"ApprovalStatus","sourcePath":"components/staff/ApprovalStatus.jsx"},{"name":"Delta","sourcePath":"components/staff/Delta.jsx"},{"name":"DonutChart","sourcePath":"components/staff/DonutChart.jsx"},{"name":"KpiCard","sourcePath":"components/staff/KpiCard.jsx"},{"name":"QueueRow","sourcePath":"components/staff/QueueRow.jsx"},{"name":"RegionMap","sourcePath":"components/staff/RegionMap.jsx"},{"name":"SignalDot","sourcePath":"components/staff/SignalDot.jsx"},{"name":"StepFlow","sourcePath":"components/staff/StepFlow.jsx"},{"name":"TrendLine","sourcePath":"components/staff/TrendLine.jsx"}],"sourceHashes":{"care-data.js":"e7b3806599d6","components/core/Button.jsx":"496c4469702a","components/core/EvidenceChip.jsx":"f7f0bfee6284","components/core/SignalBadge.jsx":"eb5d0decd2b0","components/customer/BottomSheet.jsx":"4d9e30f5b045","components/customer/SignalCard.jsx":"f7114c1d06ba","components/forms/DataTable.jsx":"9513fc9e7754","components/forms/FormField.jsx":"c835c614587d","components/forms/Modal.jsx":"dca223756be5","components/forms/SearchInput.jsx":"220737e390f8","components/forms/Select.jsx":"c1b2b0d4cd86","components/forms/TextInput.jsx":"eaaf1b3ffca2","components/forms/Textarea.jsx":"ae77e1adea12","components/staff/ApprovalStatus.jsx":"88dfbe9fb1b5","components/staff/Delta.jsx":"f2c8f1284f44","components/staff/DonutChart.jsx":"86c708cd2ea3","components/staff/KpiCard.jsx":"f9e260d660fd","components/staff/QueueRow.jsx":"29c9a883b3df","components/staff/RegionMap.jsx":"16aac0710822","components/staff/SignalDot.jsx":"063f4041083e","components/staff/StepFlow.jsx":"0a5cf31b2746","components/staff/TrendLine.jsx":"cef6b8f5f841","intervention.app.js":"3f3376cfe681","prep.app.js":"448b0ce9ad99","recommend.js":"644e4f423e44","record.app.js":"4c213090d5c5","region-maps.js":"f827360d008c","report.app.js":"3f8dc609f425","staff-care.app.js":"f45dbc2b560a","ui_kits/customer-app/app.jsx":"74349d35a49e","ui_kits/customer-app/primitives.jsx":"b4933051ffde","ui_kits/customer-app/screens.jsx":"c719a5383830","ui_kits/staff-dashboard/app.jsx":"e6b983bfe981","ui_kits/staff-dashboard/data.jsx":"04969df73ebc","ui_kits/staff-dashboard/detail.jsx":"58e41321f0c0","ui_kits/staff-dashboard/primitives.jsx":"7efe77594fd0","ui_kits/staff-dashboard/queue.jsx":"a2a0f3251108","verification.app.js":"63bd1cf365c4"},"inlinedExternals":[],"unexposedExports":[]} */

(() => {

const __ds_ns = (window.MIRIDesignSystem_eb0ed5 = window.MIRIDesignSystem_eb0ed5 || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// care-data.js
try { (() => {
/* MIRI 관계금융 케어 — 차주 포트폴리오 데이터 + 파생 엔진 (plain script)
   Exposed as window.MIRICareData. 컴팩트한 seed(차주 26명) + 아키타입 기반으로
   등급/3·6·12개월 전망/점수추이/SHAP 위험요인/근거(매출·상권·금융행태)/AI요약/
   맞춤 금융지원(대출·정부지원·만기연장·재기지원)을 결정론적으로 파생한다.
   "감시"가 아니라 "조기 발견 → 케어 + 은행 수익기회" 톤. 자동 판정 아님. */
(function () {
  'use strict';

  // ---- 차주 seed (score: 위험점수 0~100, 높을수록 위험 / delta: 최근 1개월 변화, +면 악화) ----
  var SEED = [
  // D — 우선 케어 대상
  {
    id: 'haeng',
    name: '행복분식',
    owner: '박진철',
    store: '전주 덕진점',
    biz: '외식업',
    region: '전주',
    score: 86,
    delta: 14,
    rm: '박과장',
    arche: 'cashgap',
    status: 'new'
  }, {
    id: 'baram',
    name: '바람커피',
    owner: '신우람',
    store: '익산 모현점',
    biz: '외식업',
    region: '익산',
    score: 82,
    delta: 9,
    rm: '이주임',
    arche: 'sales',
    status: 'new'
  }, {
    id: 'narae',
    name: '나래국밥',
    owner: '문나래',
    store: '군산 수송점',
    biz: '외식업',
    region: '군산',
    score: 78,
    delta: 7,
    rm: '박과장',
    arche: 'cost',
    status: 'reopen'
  }, {
    id: 'sol',
    name: '솔밭삼겹살',
    owner: '한정수',
    store: '정읍 시내점',
    biz: '외식업',
    region: '정읍',
    score: 76,
    delta: 5,
    rm: '정대리',
    arche: 'settle',
    status: 'preparing'
  },
  // C — 주의
  {
    id: 'park',
    name: '정읍 한식당',
    owner: '박진설',
    store: '정읍 본점',
    biz: '외식업',
    region: '정읍',
    score: 72,
    delta: 6,
    rm: '김상담',
    arche: 'cost',
    status: 'preparing'
  }, {
    id: 'min',
    name: '민들레칼국수',
    owner: '강민들',
    store: '군산 수송점',
    biz: '외식업',
    region: '군산',
    score: 70,
    delta: 8,
    rm: '박과장',
    arche: 'seasonal',
    status: 'new'
  }, {
    id: 'doori',
    name: '두리김밥',
    owner: '서두리',
    store: '김제 요촌점',
    biz: '외식업',
    region: '김제',
    score: 67,
    delta: 4,
    rm: '이주임',
    arche: 'card',
    status: 'confirmed'
  }, {
    id: 'seo',
    name: '서가커피',
    owner: '서가람',
    store: '익산 영등점',
    biz: '외식업',
    region: '익산',
    score: 63,
    delta: 5,
    rm: '이주임',
    arche: 'newstore',
    status: 'new'
  }, {
    id: 'hanbit',
    name: '한빛해장국',
    owner: '윤한빛',
    store: '전주 효자점',
    biz: '외식업',
    region: '전주',
    score: 60,
    delta: 3,
    rm: '정대리',
    arche: 'sales',
    status: 'confirmed'
  }, {
    id: 'onnuri',
    name: '온누리백반',
    owner: '배온누',
    store: '남원 도통점',
    biz: '외식업',
    region: '남원',
    score: 57,
    delta: 6,
    rm: '김상담',
    arche: 'seasonal',
    status: 'new'
  }, {
    id: 'jang',
    name: '신시가지 카페',
    owner: '장미경',
    store: '전주 신시가지',
    biz: '외식업',
    region: '전주',
    score: 55,
    delta: 2,
    rm: '김상담',
    arche: 'cost',
    status: 'preparing'
  },
  // B — 양호
  {
    id: 'woori',
    name: '우리분식',
    owner: '조우리',
    store: '익산 영등점',
    biz: '외식업',
    region: '익산',
    score: 53,
    delta: 4,
    rm: '이주임',
    arche: 'card',
    status: 'new'
  }, {
    id: 'jeonil',
    name: '전일식당',
    owner: '노전일',
    store: '군산 나운점',
    biz: '외식업',
    region: '군산',
    score: 51,
    delta: -2,
    rm: '박과장',
    arche: 'sales',
    status: 'confirmed'
  }, {
    id: 'mirae',
    name: '미래순대국',
    owner: '천미래',
    store: '완주 봉동점',
    biz: '외식업',
    region: '완주',
    score: 49,
    delta: 3,
    rm: '정대리',
    arche: 'seasonal',
    status: 'new'
  }, {
    id: 'sodam',
    name: '소담밥상',
    owner: '구소담',
    store: '전주 평화점',
    biz: '외식업',
    region: '전주',
    score: 47,
    delta: -3,
    rm: '김상담',
    arche: 'newstore',
    status: 'done'
  }, {
    id: 'haerang',
    name: '해랑쌈밥',
    owner: '추해랑',
    store: '익산 부송점',
    biz: '외식업',
    region: '익산',
    score: 45,
    delta: 2,
    rm: '이주임',
    arche: 'sales',
    status: 'confirmed'
  }, {
    id: 'pureun',
    name: '푸른초밥',
    owner: '엄푸른',
    store: '정읍 연지점',
    biz: '외식업',
    region: '정읍',
    score: 43,
    delta: 1,
    rm: '정대리',
    arche: 'stable',
    status: 'new'
  }, {
    id: 'damyang',
    name: '담양국수',
    owner: '위담양',
    store: '남원 향단점',
    biz: '외식업',
    region: '남원',
    score: 41,
    delta: -1,
    rm: '김상담',
    arche: 'cost',
    status: 'confirmed'
  }, {
    id: 'byeol',
    name: '별빛치킨',
    owner: '석별빛',
    store: '김제 신풍점',
    biz: '외식업',
    region: '김제',
    score: 40,
    delta: 2,
    rm: '박과장',
    arche: 'seasonal',
    status: 'new'
  },
  // A — 안정
  {
    id: 'kim',
    name: '효자동 분식',
    owner: '김영주',
    store: '정읍 효자점',
    biz: '외식업',
    region: '정읍',
    score: 38,
    delta: -3,
    rm: '김상담',
    arche: 'stable',
    status: 'done'
  }, {
    id: 'good',
    name: '굿모닝브런치',
    owner: '남궁선',
    store: '전주 인후점',
    biz: '외식업',
    region: '전주',
    score: 35,
    delta: -2,
    rm: '이주임',
    arche: 'stable',
    status: 'confirmed'
  }, {
    id: 'hangaram',
    name: '한가람갈비',
    owner: '유한가',
    store: '군산 미장점',
    biz: '외식업',
    region: '군산',
    score: 33,
    delta: 0,
    rm: '박과장',
    arche: 'stable',
    status: 'new'
  }, {
    id: 'samjin',
    name: '삼진어묵분식',
    owner: '도삼진',
    store: '익산 어양점',
    biz: '외식업',
    region: '익산',
    score: 30,
    delta: -1,
    rm: '정대리',
    arche: 'stable',
    status: 'confirmed'
  }, {
    id: 'maru',
    name: '마루국수',
    owner: '봉마루',
    store: '완주 이서점',
    biz: '외식업',
    region: '완주',
    score: 28,
    delta: -2,
    rm: '김상담',
    arche: 'stable',
    status: 'new'
  }, {
    id: 'nuri',
    name: '누리돈까스',
    owner: '하누리',
    store: '전주 송천점',
    biz: '외식업',
    region: '전주',
    score: 25,
    delta: -1,
    rm: '이주임',
    arche: 'stable',
    status: 'confirmed'
  }, {
    id: 'aram',
    name: '아람비빔밥',
    owner: '국아람',
    store: '남원 죽항점',
    biz: '외식업',
    region: '남원',
    score: 22,
    delta: -2,
    rm: '정대리',
    arche: 'stable',
    status: 'done'
  },
  // ── 추가 차주 (포트폴리오 확장 · 총 36) ──
  {
    id: 'soop',
    name: '숲길브런치',
    owner: '전소은',
    store: '전주 우아점',
    biz: '외식업',
    region: '전주',
    score: 77,
    delta: 8,
    rm: '정대리',
    arche: 'cashgap',
    status: 'new'
  }, {
    id: 'bada',
    name: '바다회마을',
    owner: '남바다',
    store: '군산 비응항',
    biz: '외식업',
    region: '군산',
    score: 69,
    delta: 6,
    rm: '박과장',
    arche: 'seasonal',
    status: 'new'
  }, {
    id: 'hwang',
    name: '황금족발',
    owner: '마황금',
    store: '정읍 수성점',
    biz: '외식업',
    region: '정읍',
    score: 64,
    delta: 4,
    rm: '김상담',
    arche: 'card',
    status: 'confirmed'
  }, {
    id: 'teo',
    name: '터줏골식당',
    owner: '방터주',
    store: '김제 검산점',
    biz: '외식업',
    region: '김제',
    score: 58,
    delta: 5,
    rm: '이주임',
    arche: 'sales',
    status: 'new'
  }, {
    id: 'naru',
    name: '나루칼국수',
    owner: '주나루',
    store: '완주 삼례점',
    biz: '외식업',
    region: '완주',
    score: 52,
    delta: 3,
    rm: '정대리',
    arche: 'newstore',
    status: 'new'
  }, {
    id: 'dalbit',
    name: '달빛분식',
    owner: '표달빛',
    store: '익산 마동점',
    biz: '외식업',
    region: '익산',
    score: 48,
    delta: -2,
    rm: '이주임',
    arche: 'seasonal',
    status: 'confirmed'
  }, {
    id: 'saem',
    name: '샘빛김밥',
    owner: '엄샘',
    store: '남원 왕정점',
    biz: '외식업',
    region: '남원',
    score: 44,
    delta: 2,
    rm: '김상담',
    arche: 'card',
    status: 'new'
  }, {
    id: 'pung',
    name: '풍년국밥',
    owner: '고풍년',
    store: '정읍 상동점',
    biz: '외식업',
    region: '정읍',
    score: 39,
    delta: -1,
    rm: '박과장',
    arche: 'stable',
    status: 'confirmed'
  }, {
    id: 'ondol',
    name: '온돌가마솥',
    owner: '탁온돌',
    store: '무주 읍내점',
    biz: '외식업',
    region: '무주',
    score: 34,
    delta: -2,
    rm: '정대리',
    arche: 'stable',
    status: 'new'
  }, {
    id: 'chorok',
    name: '초록비빔밥',
    owner: '민초록',
    store: '진안 군상리',
    biz: '외식업',
    region: '진안',
    score: 27,
    delta: -1,
    rm: '김상담',
    arche: 'stable',
    status: 'confirmed'
  }];

  // ---- 포트폴리오 확장 — 실제 RM 관리 규모(약 90곳)에 맞춰 안정·양호 차주 보강 ----
  (function () {
    var PRE = ['새봄', '한울', '정다운', '푸르름', '해맑은', '솔향', '너른들', '달가람', '참존', '오름', '한솔', '다온', '가온', '너울', '반디', '늘봄', '하랑', '미르', '이든', '윤슬', '초롱', '단아', '보름달', '시나브로', '아토', '라온', '가람', '이레', '온새미', '도담'];
    var KIND = [['식당', '외식업'], ['분식', '외식업'], ['국밥', '외식업'], ['칼국수', '외식업'], ['김밥', '외식업'], ['치킨', '외식업'], ['카페', '외식업'], ['돈까스', '외식업'], ['해장국', '외식업'], ['족발', '외식업'], ['갈비', '외식업'], ['초밥', '외식업'], ['순대국', '외식업'], ['브런치', '외식업']];
    var REG = ['전주', '익산', '군산', '정읍', '김제', '남원', '완주', '무주', '진안', '부안', '고창', '임실', '순창', '장수'];
    var OWN = ['김도윤', '이서연', '박지우', '최하준', '정예린', '강시우', '조수아', '윤지호', '장지안', '임하린', '한도현', '오서윤', '서주원', '신유나', '권민준', '황지민', '안채원', '송하은', '전우진', '홍서아'];
    var RM = ['김상담', '박과장', '이주임', '정대리'];
    var CARCHE = ['sales', 'cost', 'seasonal', 'card'];
    for (var i = 0; i < 54; i++) {
      var k = KIND[i % KIND.length],
        reg = REG[i * 3 % REG.length],
        band = i % 9;
      var score = band < 5 ? 22 + i * 7 % 17 : band < 8 ? 40 + i * 5 % 13 : 56 + i * 3 % 12;
      var arche = score >= 55 ? CARCHE[i % CARCHE.length] : 'stable';
      SEED.push({
        id: 'gen' + i,
        name: PRE[i * 7 % PRE.length] + k[0],
        owner: OWN[i % OWN.length],
        store: reg + ' 지점',
        biz: k[1],
        region: reg,
        score: score,
        delta: i % 5 - 2,
        rm: RM[i % RM.length],
        arche: arche,
        status: 'new'
      });
    }
  })();

  // ---- 등급 임계값 (시뮬레이션에서 D 임계값을 조정) ----
  var DEFAULTS = {
    dThresh: 75,
    cThresh: 55,
    bThresh: 40
  };
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // 등급: D(우선 케어)·C(주의)·B(양호)·A(안정)
  function gradeOf(score, dThresh, cThresh, bThresh) {
    if (dThresh == null) dThresh = DEFAULTS.dThresh;
    if (cThresh == null) cThresh = DEFAULTS.cThresh;
    if (bThresh == null) bThresh = DEFAULTS.bThresh;
    if (score >= dThresh) return 'D';
    if (score >= cThresh) return 'C';
    if (score >= bThresh) return 'B';
    return 'A';
  }
  var GRADE_META = {
    D: {
      label: '우선 케어',
      tone: 'd',
      care: '우선 케어 대상'
    },
    C: {
      label: '주의',
      tone: 'c',
      care: '선제 관리 필요'
    },
    B: {
      label: '양호',
      tone: 'b',
      care: '경과 관찰'
    },
    A: {
      label: '안정',
      tone: 'a',
      care: '정기 점검'
    }
  };

  // 3·6·12개월 위험 전망 (현재 점수 + 추세 delta로 외삽)
  function forecast(b) {
    var risky = b.arche === 'cashgap' || b.arche === 'sales' || b.arche === 'cost' ? 2 : 0;
    var protectv = b.arche === 'stable' ? -2 : 0;
    return {
      m3: Math.round(clamp(b.score + b.delta * 0.5 + risky * 0.5 + protectv, 8, 97)),
      m6: Math.round(clamp(b.score + b.delta * 1.0 + risky + protectv, 8, 98)),
      m12: Math.round(clamp(b.score + b.delta * 1.7 + risky * 1.5 + protectv * 1.5, 8, 99))
    };
  }

  // 최근 12개월 위험점수 추이 (결정론적; 현재 점수로 수렴)
  function trend12(b) {
    var end = b.score,
      slope = b.delta,
      h = hash(b.id);
    var start = clamp(end - slope * 4 - 5, 10, 92);
    var arr = [];
    for (var i = 0; i < 12; i++) {
      var t = i / 11;
      var base = start + (end - start) * Math.pow(t, 1.18);
      var wig = (h >> i % 16 & 7) - 3.5;
      arr.push(Math.round(clamp(base + wig * 0.7, 8, 96)));
    }
    arr[11] = end;
    return arr;
  }

  // 예상 위험(부실) 시점 — 점수·추세 기반의 업무 가늠선 (확정 아님)
  function riskHorizon(b) {
    var g = gradeOf(b.score);
    if (g === 'A') return '징후 없음';
    if (b.arche === 'cashgap') return '4~6주 내';
    if (g === 'D') return b.delta >= 8 ? '2~3개월 내' : '3~4개월 내';
    if (g === 'C') return b.delta >= 6 ? '5~7개월 내' : '6~9개월 내';
    return '9~12개월 내';
  }

  // ---- SHAP 위험 요인 Top5 (아키타입별 · impact 0~100, dir up=위험↑ / down=보호) ----
  var FACTORS = {
    cashgap: [['결제·상환 집중 (자금 공백)', 88, 'up'], ['카드매출 단기 급감', 74, 'up'], ['정산 입금 지연', 58, 'up'], ['업종 상권 둔화', 41, 'up'], ['거래 지속기간', 33, 'down']],
    sales: [['카드매출 추세 하락', 82, 'up'], ['저녁·주말 매출 비중 감소', 63, 'up'], ['리뷰 부정 신호', 47, 'up'], ['업종 평균 대비 매출', 39, 'up'], ['단골 재방문율', 36, 'down']],
    cost: [['고정비(임대·인건비) 비중', 79, 'up'], ['임대 갱신 임박', 61, 'up'], ['매출 대비 이익여력 축소', 52, 'up'], ['카드 한도 사용률', 38, 'up'], ['거래 지속기간', 35, 'down']],
    settle: [['정산 입금 지연 빈도', 80, 'up'], ['현금흐름 변동성', 60, 'up'], ['매출 추세 둔화', 45, 'up'], ['상환 일정 근접', 40, 'up'], ['담보·보증 여력', 30, 'down']],
    seasonal: [['계절 매출 둔화', 71, 'up'], ['비수기 진입', 55, 'up'], ['카드 한도 사용률 상승', 44, 'up'], ['고정비 비중', 37, 'up'], ['연간 매출 안정성', 34, 'down']],
    card: [['카드 한도 사용률 근접', 76, 'up'], ['단기 차입 의존도', 57, 'up'], ['매출 변동성', 43, 'up'], ['상환 이력', 31, 'down'], ['거래 지속기간', 29, 'down']],
    newstore: [['개업 초기 매출 변동성', 68, 'up'], ['상권 경쟁 밀집', 52, 'up'], ['고정비 비중', 40, 'up'], ['초기 운전자금 소진 속도', 38, 'up'], ['신규 고객 유입', 33, 'down']],
    stable: [['거래 지속기간', 64, 'down'], ['정산 입금 안정성', 55, 'down'], ['매출 추세 양호', 48, 'down'], ['상환 이력 양호', 42, 'down'], ['업종 평균 대비 매출', 22, 'up']]
  };
  function shap(b) {
    return (FACTORS[b.arche] || FACTORS.stable).map(function (f) {
      return {
        name: f[0],
        impact: f[1],
        dir: f[2]
      };
    });
  }

  // ---- 핵심 위험 사유 (카드용 1~2줄) ----
  function reasons(b) {
    var R = {
      cashgap: ['결제·상환이 특정 주에 겹쳐 단기 자금 공백 임박', '카드매출 ' + b.delta + '% 악화 · 정산 지연 동반'],
      sales: ['카드매출 추세 하락(전월 −' + Math.max(6, b.delta) + '%)', '저녁·주말 매출 비중 감소'],
      cost: ['고정비(임대·인건비) 비중 상승으로 이익여력 축소', '임대 갱신 시점 임박'],
      settle: ['정산 입금 지연이 반복되어 현금흐름 변동 확대', '상환 일정과 근접'],
      seasonal: ['계절·비수기 진입으로 매출 둔화', '카드 한도 사용률 상승'],
      card: ['카드 한도 사용률이 한도에 근접', '단기 차입 의존도 상승'],
      newstore: ['개업 초기 매출 변동성 큼', '상권 경쟁 밀집으로 안착 관찰 필요'],
      stable: ['거래·정산 흐름이 안정적으로 유지', '특이 위험 신호 없음']
    };
    return R[b.arche] || R.stable;
  }

  // ---- 근거: 매출 / 상권 / 금융행태 ----
  function evidence(b) {
    var down = b.delta >= 0;
    return {
      sales: [['월 카드매출', down ? '전월 −' + Math.max(4, b.delta) + '%' : '전월 +' + Math.abs(b.delta) + '%', '카드매출 데이터'], ['시간대 구성', b.biz === '외식업' ? '저녁 비중 감소' : '주말 비중 감소', '결제 시간대 분석'], ['객단가', b.score >= 60 ? '소폭 하락' : '유지', '결제 단가 추이']],
      market: [['상권 매출지수', b.region + ' ' + (b.score >= 60 ? '둔화' : '보합'), '상권정보 데이터'], ['동종업종 비교', b.score >= 55 ? '평균 이하' : '평균 수준', b.biz + ' 평균 대비'], ['경쟁 밀집도', b.arche === 'newstore' ? '높음' : '보통', '반경 500m 동종']],
      finance: [['정산 입금', b.arche === 'settle' || b.arche === 'cashgap' ? '지연 발생' : '지연 없음', '입금·정산 패턴'], ['카드 한도 사용률', b.arche === 'card' ? '82%' : b.score >= 60 ? '64%' : '41%', '카드 사용 패턴'], ['상환 이력', b.score >= 78 ? '최근 1건 지연' : '지연 없음', '상환 이력']]
    };
  }

  // ---- AI 해석 요약 (케어 톤) ----
  function aiSummary(b) {
    var g = gradeOf(b.score);
    if (g === 'A') return b.owner + ' 사장님은 거래·정산 흐름이 안정적입니다. 정기 안부 연락으로 관계를 이어가면 충분합니다.';
    var head = {
      cashgap: '결제와 상환이 특정 주에 몰려 단기 자금 공백이 예상됩니다. 일시적 흐름 문제로 보이며, 운영자금·상환일 조정으로 충분히 넘길 수 있는 구간입니다.',
      sales: '매출 추세가 완만히 내려오고 있습니다. 매출 회복 관점의 관리와 함께 부담을 덜 수 있는 금융지원을 같이 검토하면 좋겠습니다.',
      cost: '거래는 견조하나 고정비 부담이 커지며 이익여력이 좁아졌습니다. 비용 구조 점검과 만기연장·정책자금으로 숨통을 틔울 여지가 있습니다.',
      settle: '정산 지연이 반복되며 현금흐름 변동이 커졌습니다. 입금 흐름을 함께 점검하고 상환 일정을 조정하는 선제 관리가 필요합니다.',
      seasonal: '계절적 비수기에 진입했습니다. 일시적 둔화일 가능성이 높아, 이자비용 지원과 운영자금으로 비수기를 넘기도록 돕는 것이 좋습니다.',
      card: '카드 한도 사용률이 높아 단기 차입 의존이 커지고 있습니다. 한도·상환 구조를 함께 정리하면 부담을 낮출 수 있습니다.',
      newstore: '개업 초기로 매출 변동성이 큽니다. 초기 운전자금과 매출 안착 관리를 통해 흐름을 잡아가는 단계입니다.'
    };
    return (head[b.arche] || head.cost) + ' 점수보다 맥락을 함께 보는 것이 중요합니다.';
  }

  // ---- 맞춤 금융지원 제안 (대출·정부지원·만기연장·재기지원) ----
  // 은행 운영 이유 = 관계·수익 / 고객 = 부담 완화. 핵심 기능.
  var PRODUCT = {
    sangsaeng: {
      type: 'loan',
      title: 'JB소상공인 상생대출',
      tag: '운영자금',
      org: '전북은행',
      limit: '최대 5,000만원',
      rate: '연 3.9%~',
      term: '12~60개월',
      terms: ['보증서 담보 가능', '중도상환수수료 면제', '매출연동 한도 산정'],
      note: '저금리 운영자금으로 매출 둔화 구간을 넘기는 주력 상품'
    },
    bridge: {
      type: 'loan',
      title: 'JB윈윈 브릿지론',
      tag: '단기 자금',
      org: '전북은행',
      limit: '최대 2,000만원',
      rate: '연 4.5%~',
      term: '3~12개월',
      terms: ['결제 집중 주 대응', '만기 일시상환', '자동 한도 심사'],
      note: '단기 자금 공백을 메우는 브릿지 자금'
    },
    extend: {
      type: 'extend',
      title: '기존 대출 만기연장 · 거치 전환',
      tag: '만기연장',
      org: '전북은행',
      limit: '기존 잔액 유지',
      rate: '기존 금리 유지',
      term: '6~12개월 거치',
      terms: ['원금 거치로 월 부담 축소', '연체 전 선제 연장', '약정서 재작성'],
      note: '상환 부담을 낮춰 관계를 이어가는 선제 조치'
    },
    policy: {
      type: 'gov',
      title: '소상공인 경영안정자금',
      tag: '정책자금',
      org: '중소벤처기업부 · 소진공',
      limit: '최대 7,000만원',
      rate: '연 2.0%대(정책)',
      term: '5년(2년 거치)',
      terms: ['소진공 직접대출/대리대출', '업종·매출 요건 확인', '정책 우대금리'],
      note: '정부 정책자금으로 고객 이자 부담을 크게 완화'
    },
    interest: {
      type: 'gov',
      title: '전북 소상공인 이자비용 지원',
      tag: '지자체',
      org: '전라북도',
      limit: '연 최대 200만원',
      rate: '이자 차액 지원',
      term: '1년 단위',
      terms: ['도내 사업자 대상', '대출 실행 후 신청', '이자 일부 환급'],
      note: '비수기·고정비 부담 구간의 월 상환 체감 부담 완화'
    },
    guarantee: {
      type: 'gov',
      title: '지역신용보증재단 보증 연계',
      tag: '보증 연계',
      org: '전북신용보증재단',
      limit: '보증한도 90%',
      rate: '보증료 연 0.8%',
      term: '대출 기간 연동',
      terms: ['담보 부족분 보증', '한도 여력 확보', '재단 심사 병행'],
      note: '담보 여력이 부족할 때 한도를 틔워주는 보증'
    },
    restart: {
      type: 'restart',
      title: '새출발기금 채무조정 연계',
      tag: '재기지원',
      org: '캠코 · 금융위',
      limit: '원금 조정 검토',
      rate: '저리 장기분할',
      term: '최장 10년',
      terms: ['연체·부실 우려 대상', '원금·이자 조정', '신용회복 병행'],
      note: '악화가 지속될 때 재기를 돕는 채무조정 연계'
    },
    consult: {
      type: 'restart',
      title: '소상공인 재기지원 컨설팅',
      tag: '재기지원',
      org: '소진공',
      limit: '무료 컨설팅',
      rate: '—',
      term: '4~8주 과정',
      terms: ['경영 진단·재기 설계', '재창업 패키지 연계', '전문가 1:1'],
      note: '경영 정상화·재기 설계를 함께하는 비금융 지원'
    }
  };
  function financeRecs(b) {
    var g = gradeOf(b.score),
      out = [],
      add = function (k, reason, lead) {
        var p = PRODUCT[k];
        out.push({
          key: k,
          type: p.type,
          title: p.title,
          tag: p.tag,
          reason: reason,
          lead: !!lead
        });
      };
    if (g === 'A') {
      add('policy', b.biz + '·' + b.region + ' 기준 신청 가능한 정책자금 안내');
      return out;
    }
    switch (b.arche) {
      case 'cashgap':
        add('bridge', '자금 공백 ' + riskHorizon(b) + ' 예상 · 단기 브릿지로 메움', true);
        add('extend', '상환일을 결제 집중 주 이후로 이동 검토');
        add('policy', '경영안정자금으로 운영자금 추가 확보');
        break;
      case 'sales':
        add('sangsaeng', '매출 둔화 구간 운영자금 · 저금리 상생대출', true);
        add('interest', '이자비용 지원으로 월 상환 부담 완화');
        break;
      case 'cost':
        add('extend', '고정비 부담 구간 · 만기연장으로 월 부담 축소', true);
        add('policy', '경영안정자금으로 비용 구조 숨통 확보');
        break;
      case 'settle':
        add('bridge', '정산 지연에 따른 단기 자금 공백 대응', true);
        add('guarantee', '보증 연계로 한도 여력 확보');
        break;
      case 'seasonal':
        add('interest', '비수기 진입 · 이자비용 지원으로 부담 완화', true);
        add('sangsaeng', '비수기 운영자금 상생대출');
        break;
      case 'card':
        add('extend', '한도·상환 구조 재정비 · 만기연장 검토', true);
        add('guarantee', '보증 연계로 단기 차입 의존 완화');
        break;
      case 'newstore':
        add('sangsaeng', '개업 초기 운전자금 상생대출', true);
        add('policy', '창업 초기 정책자금 매칭');
        break;
      default:
        add('policy', b.biz + '·' + b.region + ' 정책자금 매칭', true);
    }
    if (g === 'D' && b.score >= 82) add('restart', '악화 지속 시 채무조정·재기지원 연계 검토');
    return out;
  }

  // ---- AI 추천 케어 액션 (관계·관리 행동 — 금융상품과 별개) ----
  function careActions(b) {
    var g = gradeOf(b.score),
      hz = riskHorizon(b),
      out = [];
    out.push({
      key: 'schedule',
      title: '상담 일정 제안',
      desc: (b.arche === 'cashgap' ? '결제 집중 주 이전' : '이번 주 내') + ' 전화 또는 방문 상담을 제안합니다.',
      basis: hz + ' 위험 예상 · 선제 접촉 권장',
      on: true
    });
    if (b.arche === 'cashgap' || b.arche === 'settle') out.push({
      key: 'reschedule',
      title: '상환 일정 조정 검토',
      desc: '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봅니다.',
      basis: '결제·상환 집중 구간 근접',
      on: true
    });
    if (b.arche === 'sales' || b.arche === 'seasonal' || b.arche === 'cost' || b.arche === 'newstore') out.push({
      key: 'recover',
      title: '매출 회복 관리 포인트 정리',
      desc: '시간대·메뉴·재방문 등 매출 회복 여지를 함께 정리해 전달합니다.',
      basis: '매출 추세 둔화 · 회복 여지 점검',
      on: true
    });
    if (b.arche === 'cost') out.push({
      key: 'cost',
      title: '비용 구조 점검',
      desc: '고정비(임대·인건비) 비중과 이익여력을 같이 점검합니다.',
      basis: '고정비 비중 상승 · 임대 갱신 임박',
      on: true
    });
    if (b.arche === 'card') out.push({
      key: 'card',
      title: '카드 한도·상환 관리',
      desc: '한도 근접 상태를 확인하고 상환·한도 구조 조정을 검토합니다.',
      basis: '카드 한도 사용률 높음',
      on: true
    });
    if (g === 'D' && b.score >= 82) out.push({
      key: 'escalate',
      title: '대면 상담 · 채무조정 에스컬레이션',
      desc: '악화가 지속되면 대면 상담 후 채무조정·재기지원으로 연계합니다.',
      basis: 'D 고위험 · 악화 지속',
      on: false
    });
    return out;
  }

  // ---- 검증 체크리스트 (HITL — 승인 전 확인) ----
  function verifyChecklist(b) {
    return [{
      key: 'consent',
      text: '고객 동의 범위(' + (b.arche === 'cost' || b.arche === 'newstore' ? '운영·매출·상권' : '운영·매출') + ' 분석) 내에서 활용했습니다.'
    }, {
      key: 'manual',
      text: '추천은 보조 자료이며, 연락·제안은 담당자가 직접 진행합니다.'
    }, {
      key: 'eligible',
      text: '추천 대출·정부지원의 자격 요건을 상담에서 확인하겠습니다.'
    }, {
      key: 'nostigma',
      text: '위험 점수는 자동 판정이 아닌 케어 우선순위 지표임을 인지했습니다.'
    }];
  }

  // ---- 상담 문구 초안 (고객 대상, 케어 톤) ----
  function draftMessage(b) {
    var body = {
      cashgap: '다음 달 결제가 한 주에 몰리는 것 같아 자금 흐름을 함께 살펴보면 좋겠습니다. 상환일 조정이나 단기 운영자금으로 부담을 덜 수 있는 방법을 준비해 두었어요.',
      sales: '최근 매출 흐름을 함께 보고, 부담을 덜 수 있는 운영자금과 이자비용 지원을 안내드리려 합니다. 매출 회복에 도움이 될 부분도 같이 정리했어요.',
      cost: '임대 갱신 시점이 가까워 비용 구조를 함께 점검해보면 좋겠습니다. 만기연장이나 정책자금으로 월 부담을 낮출 방법을 준비했어요.',
      settle: '정산 입금이 조금씩 미뤄지는 것 같아 자금 흐름을 함께 확인하려 합니다. 상환 일정 조정과 보증 연계로 여력을 만들 방법을 봐두었어요.',
      seasonal: '비수기에 접어들며 부담이 커질 수 있어, 이자비용 지원과 운영자금을 미리 안내드리려 합니다. 편하신 시간에 짧게 통화하면 좋겠어요.',
      card: '카드 한도 사용이 늘어난 것 같아 상환·한도 구조를 함께 정리하려 합니다. 부담을 낮출 수 있는 방법을 준비해 두었어요.',
      newstore: '개업 초기라 매출 변동이 있을 수 있어, 초기 운영자금과 정책자금을 안내드리려 합니다. 운영 흐름이 자리 잡도록 함께 살펴볼게요.',
      stable: '늘 성실히 거래해 주셔서 감사합니다. 도움이 될 만한 지원이 있어 정기 점검 차 안내드리려 합니다.'
    };
    return b.owner + ' 사장님, 안녕하세요. 전북은행 ' + b.rm + '입니다. ' + (body[b.arche] || body.cost) + ' 편하신 시간에 연락 주시면 자세히 안내드리겠습니다.';
  }

  // 카드에 노출할 1차 추천 케어 액션
  function primaryAction(b) {
    var g = gradeOf(b.score);
    if (g === 'A') return {
      key: 'monitor',
      label: '정기 점검'
    };
    if (g === 'D' && b.score >= 82) return {
      key: 'restart',
      label: '재기지원 검토'
    };
    if (b.arche === 'cost' || b.arche === 'card') return {
      key: 'extend',
      label: '만기연장 검토'
    };
    if (b.arche === 'cashgap' || b.arche === 'sales' || b.arche === 'newstore') return {
      key: 'loan',
      label: '맞춤 금융지원'
    };
    if (b.arche === 'seasonal') return {
      key: 'gov',
      label: '정부지원 안내'
    };
    return {
      key: 'prep',
      label: '상담 준비'
    };
  }
  var STATUS_META = {
    new: {
      label: '미확인',
      tone: 'new'
    },
    confirmed: {
      label: '확인 완료',
      tone: 'confirmed'
    },
    preparing: {
      label: '상담 준비중',
      tone: 'preparing'
    },
    done: {
      label: '상담 완료',
      tone: 'done'
    },
    reopen: {
      label: '재개입 필요',
      tone: 'reopen'
    }
  };
  function enrich(b, dThresh) {
    var grade = gradeOf(b.score, dThresh);
    return Object.assign({}, b, {
      grade: grade,
      gradeMeta: GRADE_META[grade],
      forecast: forecast(b),
      trend: trend12(b),
      horizon: riskHorizon(b),
      shap: shap(b),
      reasons: reasons(b),
      evidence: evidence(b),
      ai: aiSummary(b),
      finance: financeRecs(b),
      careActions: careActions(b),
      checklist: verifyChecklist(b),
      draft: draftMessage(b),
      action: primaryAction(b),
      statusMeta: STATUS_META[b.status]
    });
  }

  // 화면 간 공유되는 '현재 케이스' (케어 홈 → 상담 준비 연결)
  var caseState = {
    id: 'haeng'
  };

  // ---- 고객앱에서 들어온 상담 신청 (앱 ↔ 관제실 연결) ----
  var APP_REQUESTS = {
    haeng: {
      at: '오늘 08:12',
      topic: '상환 유예 문의',
      msg: '원금 상환 유예와 연체 이자 관련해서 문의드려요.'
    },
    baram: {
      at: '오늘 07:50',
      topic: '만기 연장 문의',
      msg: '이번 달 만기 도래 건 연장이 가능한지 확인하고 싶습니다.'
    },
    seo: {
      at: '오늘 09:03',
      topic: '중도상환 수수료 문의',
      msg: '중도상환 시 수수료가 어떻게 되는지 문의드립니다.'
    },
    narae: {
      at: '오늘 10:22',
      topic: '한도 상향 문의',
      msg: '운영자금 한도 상향 신청 절차를 안내받고 싶습니다.'
    },
    min: {
      at: '어제 18:40',
      topic: '대환 대출 문의',
      msg: '지금 대출을 다른 상품으로 갈아탈 수 있을까요?'
    },
    sol: {
      at: '어제 16:05',
      topic: '정부지원 자금 문의',
      msg: '소상공인 정책자금 신청 대상이 되는지 문의드립니다.'
    },
    park: {
      at: '어제 14:30',
      topic: '상환일 변경 문의',
      msg: '매출 정산 주기에 맞춰 상환일 조정이 가능한지 문의드립니다.'
    }
  };

  // ---- 상담 준비 완료 기록 store (localStorage 지속) ----
  var PREP_KEY = 'miri_prep_records_v7';
  function loadPrep() {
    try {
      return JSON.parse(localStorage.getItem(PREP_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }
  function savePrep(arr) {
    try {
      localStorage.setItem(PREP_KEY, JSON.stringify(arr));
    } catch (e) {}
  }
  function seedPrep() {
    var now = Date.now();
    return [{
      id: 'rec_seed_park',
      caseId: 'park',
      name: '정읍 한식당',
      owner: '박진설',
      region: '정읍',
      biz: '외식업',
      rm: '김상담',
      grade: 'C',
      score: 72,
      actions: ['상담 일정 제안', '매출 회복 관리 포인트 정리', '비용 구조 점검'],
      finance: [{
        title: '기존 대출 만기연장 · 거치 전환',
        type: 'extend',
        org: '전북은행',
        limit: '기존 잔액 유지',
        rate: '기존 금리 유지',
        term: '6~12개월 거치',
        reason: '고정비 부담 구간 · 만기연장으로 월 상환 부담 축소',
        lead: true
      }, {
        title: '소상공인 경영안정자금',
        type: 'gov',
        org: '중소벤처기업부 · 소진공',
        limit: '최대 7,000만원',
        rate: '연 2.0%대(정책)',
        term: '5년(2년 거치)',
        reason: '정책자금으로 이자 부담 완화 · 비용 구조 숨통',
        lead: false
      }],
      script: '① 인사 · 흐름 공유 — "박진설 사장님, 최근 가게 흐름을 함께 살펴봤습니다."\n② 상황 짚기 — 고정비(임대·인건비) 비중 상승으로 이익여력 축소\n③-1 케어 — 비용 구조 점검: 고정비 비중과 이익여력을 같이 점검합니다.\n④ 금융지원 안내 — 만기연장 · 경영안정자금\n⑤ 마무리 — 후속 연락 일정 합의 · 필요 서류 안내',
      draft: '박진설 사장님, 안녕하세요. 전북은행 김상담입니다. 임대 갱신 시점이 가까워 비용 구조를 함께 점검해보면 좋겠습니다. 만기연장이나 정책자금으로 월 부담을 낮출 방법을 준비했어요.',
      memo: '',
      status: 'ready',
      completedAt: now - 1000 * 60 * 26
    }, {
      id: 'rec_seed_baram',
      caseId: 'baram',
      name: '바람커피',
      owner: '신우람',
      region: '익산',
      biz: '외식업',
      rm: '이주임',
      grade: 'D',
      score: 82,
      horizon: '2~3개월 내',
      reasons: ['카드매출 추세 하락(전월 −9%)', '저녁·주말 매출 비중 감소'],
      actions: ['상담 일정 제안', '매출 회복 관리 포인트 정리'],
      finance: [{
        title: 'JB소상공인 상생대출',
        type: 'loan',
        org: '전북은행',
        limit: '최대 5,000만원',
        rate: '연 3.9%~',
        term: '12~60개월',
        reason: '매출 둔화 구간 운영자금 · 저금리 상생대출',
        lead: true
      }, {
        title: '전북 소상공인 이자비용 지원',
        type: 'gov',
        org: '전라북도',
        limit: '연 최대 200만원',
        rate: '이자 차액 지원',
        term: '1년 단위',
        reason: '이자비용 지원으로 월 상환 부담 완화',
        lead: false
      }],
      script: '① 인사 · 흐름 공유 — "신우람 사장님, 최근 매출 흐름을 함께 살펴봤습니다."\n② 상황 짚기 — 카드매출 추세 하락 · 저녁·주말 비중 감소\n③ 금융지원 제안 — 상생대출 · 이자비용 지원\n④ 마무리 — 후속 연락 일정 합의',
      draft: '신우람 사장님, 안녕하세요. 전북은행 이주임입니다. 최근 매출 흐름을 함께 보고, 부담을 덜 수 있는 운영자금과 이자비용 지원을 안내드리려 합니다.',
      memo: '',
      status: 'ready',
      completedAt: now - 1000 * 60 * 92
    }, {
      id: 'rec_seed_doori',
      caseId: 'doori',
      name: '두리김밥',
      owner: '서두리',
      region: '김제',
      biz: '외식업',
      rm: '이주임',
      grade: 'C',
      score: 67,
      horizon: '6~9개월 내',
      reasons: ['카드 한도 사용률이 한도에 근접', '단기 차입 의존도 상승'],
      actions: ['카드 한도·상환 관리', '상담 일정 제안'],
      finance: [{
        title: '기존 대출 만기연장 · 거치 전환',
        type: 'extend',
        org: '전북은행',
        limit: '기존 잔액 유지',
        rate: '기존 금리 유지',
        term: '6~12개월 거치',
        reason: '한도·상환 구조 재정비 · 만기연장 검토',
        lead: true
      }],
      script: '① 인사 · 흐름 공유\n② 상황 짚기 — 카드 한도 사용률 근접\n③ 금융지원 제안 — 만기연장\n④ 마무리',
      draft: '서두리 사장님, 안녕하세요. 전북은행 이주임입니다. 카드 한도 사용이 늘어난 것 같아 상환·한도 구조를 함께 정리하려 합니다.',
      memo: '6/9 14:10 통화. 만기연장 안내드리니 긍정적. 거치 전환으로 월 상환 부담 줄이는 쪽 선호하심.\n- 카드 한도는 다음 정산일(6/15) 이후 다시 확인하기로\n- 필요 서류(사업자등록증·최근 3개월 매출) 문자로 안내함\n- 6/16 재통화 약속',
      status: 'done',
      completedAt: now - 1000 * 60 * 60 * 5
    }];
  }
  function getPrep() {
    var arr = loadPrep();
    if (arr === null) {
      arr = seedPrep();
      savePrep(arr);
    }
    return arr;
  }
  window.MIRICareData = {
    SEED: SEED,
    DEFAULTS: DEFAULTS,
    GRADE_META: GRADE_META,
    STATUS_META: STATUS_META,
    PRODUCT: PRODUCT,
    gradeOf: gradeOf,
    enrich: enrich,
    list: function (dThresh) {
      return SEED.map(function (b) {
        return enrich(b, dThresh);
      });
    },
    byId: function (id, dThresh) {
      var b = SEED.find(function (x) {
        return x.id === id;
      });
      return b ? enrich(b, dThresh) : null;
    },
    setCase: function (id) {
      caseState.id = id;
    },
    getCase: function () {
      return caseState.id;
    },
    getAppRequests: function () {
      return APP_REQUESTS;
    },
    // 상담 준비 기록
    getPrepRecords: function () {
      return getPrep();
    },
    getPrepRecord: function (id) {
      return getPrep().filter(function (r) {
        return r.id === id;
      })[0] || null;
    },
    addPrepRecord: function (rec) {
      var arr = getPrep();
      arr.unshift(rec);
      savePrep(arr);
      return rec;
    },
    updatePrepRecord: function (id, patch) {
      var arr = getPrep().map(function (r) {
        return r.id === id ? Object.assign({}, r, patch) : r;
      });
      savePrep(arr);
    }
  };
})();
})(); } catch (e) { __ds_ns.__errors.push({ path: "care-data.js", error: String((e && e.message) || e) }); }

// components/core/Button.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * MIRI Button — the single most important action on a screen.
 * One primary per screen. Customer flows never use a "danger" button;
 * risk paths route to "상담으로 확인" via primary/secondary instead.
 *
 * State matrix: default · hover (filter brightness) · pressed (scale 0.985) ·
 * focus-visible (2px ring via .miri-focusable) · disabled · loading (spinner +
 * aria-busy, non-interactive). Icon-only is discouraged — pass an `aria-label`
 * via ...rest if you must, but prefer a visible text label.
 */
function Button({
  children,
  variant = 'primary',
  size = 'lg',
  fullWidth = false,
  disabled = false,
  loading = false,
  iconLeft = null,
  iconRight = null,
  onClick,
  style,
  ...rest
}) {
  const inactive = disabled || loading;
  const sizes = {
    lg: {
      height: 'var(--layout-cta-height)',
      padding: '0 20px',
      radius: 'var(--radius-lg)',
      font: '16px',
      weight: 600
    },
    md: {
      height: 'var(--layout-btn-desktop)',
      padding: '0 16px',
      radius: 'var(--radius-md)',
      font: '14px',
      weight: 600
    },
    sm: {
      height: '32px',
      padding: '0 12px',
      radius: 'var(--radius-sm)',
      font: '13px',
      weight: 600
    }
  };
  const s = sizes[size] || sizes.lg;
  const variants = {
    primary: {
      background: 'var(--miri-primary)',
      color: '#fff',
      border: '1px solid transparent',
      boxShadow: 'var(--shadow-action)'
    },
    strong: {
      background: 'var(--miri-primary-strong)',
      color: '#fff',
      border: '1px solid transparent',
      boxShadow: 'none'
    },
    secondary: {
      background: 'var(--miri-surface)',
      color: 'var(--miri-ink)',
      border: '1px solid var(--miri-hairline-strong)',
      boxShadow: 'none'
    },
    ghost: {
      background: 'transparent',
      color: 'var(--miri-primary-action)',
      border: '1px solid transparent',
      boxShadow: 'none'
    },
    dashboard: {
      background: 'var(--miri-primary-strong)',
      color: '#fff',
      border: '1px solid transparent',
      boxShadow: 'none'
    }
  };
  const v = variants[variant] || variants.primary;
  return /*#__PURE__*/React.createElement("button", _extends({
    type: "button",
    className: "miri-focusable",
    onClick: inactive ? undefined : onClick,
    disabled: disabled,
    "aria-busy": loading || undefined,
    "aria-disabled": inactive || undefined,
    style: {
      fontFamily: 'var(--font-ui)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      width: fullWidth ? '100%' : 'auto',
      height: s.height,
      padding: s.padding,
      borderRadius: s.radius,
      fontSize: s.font,
      fontWeight: s.weight,
      letterSpacing: '-0.01em',
      cursor: inactive ? loading ? 'progress' : 'not-allowed' : 'pointer',
      opacity: disabled ? 0.45 : 1,
      transition: 'background 140ms ease, filter 140ms ease, transform 80ms ease',
      whiteSpace: 'nowrap',
      ...v,
      ...style
    },
    onMouseDown: e => {
      if (!inactive) e.currentTarget.style.transform = 'scale(0.985)';
    },
    onMouseUp: e => {
      e.currentTarget.style.transform = 'scale(1)';
    },
    onMouseEnter: e => {
      if (!inactive) e.currentTarget.style.filter = 'brightness(0.95)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.transform = 'scale(1)';
      e.currentTarget.style.filter = 'none';
    }
  }, rest), loading && /*#__PURE__*/React.createElement("span", {
    className: "miri-spin",
    "aria-hidden": "true"
  }), !loading && iconLeft, children, !loading && iconRight);
}
Object.assign(__ds_scope, { Button });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Button.jsx", error: String((e && e.message) || e) }); }

// components/core/EvidenceChip.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * MIRI EvidenceChip — attaches to every judgement card as quiet trust metadata.
 * Surfaces source / consent scope / evidence / last-update / staff-approval —
 * NOT an AI showcase. Label-led, no bright glyph, no sparkle: it reads like a
 * calm footnote inside a bank service, not a tech badge.
 */
function EvidenceChip({
  kind = 'source',
  children,
  style,
  ...rest
}) {
  const labels = {
    source: '출처',
    consent: '동의 범위',
    evidence: '근거',
    updated: '최근 업데이트',
    approval: '직원 승인',
    review: '직원 검토',
    ai: '직원 검토' // back-compat: de-emphasised, no longer an "AI 설명" badge
  };
  const label = labels[kind] || labels.source;
  return /*#__PURE__*/React.createElement("span", _extends({
    style: {
      fontFamily: 'var(--font-ui)',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '7px',
      background: 'transparent',
      color: 'var(--miri-muted)',
      padding: '5px 11px',
      borderRadius: 'var(--radius-pill)',
      border: '1px solid var(--miri-hairline-strong)',
      fontSize: '12px',
      lineHeight: 1.5,
      fontWeight: 400,
      whiteSpace: 'nowrap',
      ...style
    }
  }, rest), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: '4px',
      height: '4px',
      borderRadius: '999px',
      background: 'var(--miri-hairline-strong)',
      flex: 'none'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      color: 'var(--miri-ink-soft)'
    }
  }, label), /*#__PURE__*/React.createElement("span", null, children));
}
Object.assign(__ds_scope, { EvidenceChip });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/EvidenceChip.jsx", error: String((e && e.message) || e) }); }

// components/core/SignalBadge.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * MIRI SignalBadge — a state badge that ALWAYS carries a text label.
 * Outlined style: solid surface, a 1.5px border in the pure signal color, dot
 * in the pure color, and a darker readable label. No tinted/translucent fill.
 * Color never communicates state alone. Customer-facing copy softens "risk".
 */
function SignalBadge({
  state = 'safe',
  audience = 'customer',
  label,
  size = 'md',
  style,
  ...rest
}) {
  const copy = {
    safe: {
      customer: '좋아요',
      staff: '정상'
    },
    watch: {
      customer: '살펴볼 점',
      staff: '관찰'
    },
    caution: {
      customer: '이번 주 확인',
      staff: '주의'
    },
    risk: {
      customer: '도움 필요 신호',
      staff: '우선 개입'
    }
  };
  const tones = {
    safe: {
      line: 'var(--miri-safe)',
      text: 'var(--miri-safe-text)',
      ring: 'rgba(24,160,88,0.16)'
    },
    watch: {
      line: 'var(--miri-watch)',
      text: 'var(--miri-watch-text)',
      ring: 'rgba(236,164,0,0.18)'
    },
    caution: {
      line: 'var(--miri-caution)',
      text: 'var(--miri-caution-text)',
      ring: 'rgba(244,115,30,0.16)'
    },
    risk: {
      line: 'var(--miri-risk)',
      text: 'var(--miri-risk-text)',
      ring: 'rgba(217,48,37,0.16)'
    }
  };
  const t0 = tones[state] || tones.safe;
  // Customer screens never show a red alarm: the most-severe state is reframed
  // as a calm, official bank-blue "let's talk" invitation, not a 위험/경고.
  const t = audience === 'customer' && state === 'risk' ? {
    line: 'var(--miri-consult)',
    text: 'var(--miri-consult-text)',
    ring: 'rgba(0,94,176,0.16)'
  } : t0;
  const text = label || (copy[state] ? copy[state][audience] : state);
  const fz = size === 'sm' ? '11px' : '12px';

  // Staff (control-room) register: a clean dot + label status indicator,
  // no container — reads tidy in dense tables instead of a floating outline.
  if (audience === 'staff') {
    return /*#__PURE__*/React.createElement("span", _extends({
      style: {
        fontFamily: 'var(--font-ui)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        color: 'var(--miri-ink)',
        fontSize: fz,
        fontWeight: 600,
        letterSpacing: '0.005em',
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
        ...style
      }
    }, rest), /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      style: {
        width: '8px',
        height: '8px',
        borderRadius: '999px',
        background: t.line,
        flex: 'none'
      }
    }), text);
  }

  // Customer (store-coach) register: gentle outlined pill, no tinted fill.
  const pad = size === 'sm' ? '3px 9px' : '4px 11px';
  return /*#__PURE__*/React.createElement("span", _extends({
    style: {
      fontFamily: 'var(--font-ui)',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      background: 'var(--miri-surface)',
      color: t.text,
      padding: pad,
      borderRadius: 'var(--radius-pill)',
      border: `1.5px solid ${t.line}`,
      fontSize: fz,
      fontWeight: 600,
      letterSpacing: '0.01em',
      lineHeight: 1.4,
      whiteSpace: 'nowrap',
      ...style
    }
  }, rest), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: '6px',
      height: '6px',
      borderRadius: '999px',
      background: t.line,
      flex: 'none'
    }
  }), text);
}
Object.assign(__ds_scope, { SignalBadge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/SignalBadge.jsx", error: String((e && e.message) || e) }); }

// components/customer/BottomSheet.jsx
try { (() => {
/**
 * MIRI BottomSheet — the customer-app counterpart to the staff Modal. Mobile
 * surfaces that keep context (신호 자세히 · 동의 범위 · 상담 신청 확인) slide up
 * from the bottom instead of pushing a new page. Bank-calm: white surface, soft
 * top radius, a drag handle, a quiet scrim — no glass, no heavy shadow.
 *
 * Drag the handle down to dismiss; scrim-tap and Esc also close; focus moves in
 * and body scroll locks on open. role="dialog" + aria-modal + aria-labelledby.
 * Put the primary action in `footer` (one primary per sheet).
 */
function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  closeOnScrim = true,
  style
}) {
  const sheetRef = React.useRef(null);
  const startY = React.useRef(null);
  const [drag, setDrag] = React.useState(0);
  const labelId = React.useId();
  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = e => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => {
      if (sheetRef.current) sheetRef.current.focus();
    }, 0);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      clearTimeout(t);
    };
  }, [open, onClose]);
  if (!open) return null;
  const onDown = e => {
    startY.current = e.clientY;
    if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = e => {
    if (startY.current == null) return;
    setDrag(Math.max(0, e.clientY - startY.current));
  };
  const onUp = () => {
    if (startY.current == null) return;
    if (drag > 90 && onClose) onClose();
    setDrag(0);
    startY.current = null;
  };
  return /*#__PURE__*/React.createElement("div", {
    onMouseDown: e => {
      if (closeOnScrim && e.target === e.currentTarget && onClose) onClose();
    },
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 1000,
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'center',
      background: 'rgba(17,24,39,0.34)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: sheetRef,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": title ? labelId : undefined,
    tabIndex: -1,
    style: {
      fontFamily: 'var(--font-ui)',
      width: '100%',
      maxWidth: '480px',
      maxHeight: '88vh',
      background: 'var(--miri-surface)',
      borderRadius: '18px 18px 0 0',
      boxShadow: '0 -6px 24px rgba(17,24,39,0.14)',
      outline: 'none',
      display: 'flex',
      flexDirection: 'column',
      transform: `translateY(${drag}px)`,
      transition: drag ? 'none' : 'transform .2s ease',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    onPointerDown: onDown,
    onPointerMove: onMove,
    onPointerUp: onUp,
    style: {
      flex: 'none',
      padding: '10px 0 4px',
      cursor: 'grab',
      touchAction: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    "aria-hidden": "true",
    style: {
      width: '38px',
      height: '4px',
      borderRadius: '999px',
      background: 'var(--miri-hairline-strong)',
      margin: '0 auto'
    }
  })), (title || onClose) && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      display: 'flex',
      alignItems: 'flex-start',
      gap: '10px',
      padding: '4px 18px 12px',
      borderBottom: '1px solid var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0,
      flex: 1
    }
  }, title && /*#__PURE__*/React.createElement("div", {
    id: labelId,
    style: {
      fontSize: '16px',
      fontWeight: 700,
      letterSpacing: '-0.01em',
      color: 'var(--miri-ink)'
    }
  }, title), description && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '13px',
      lineHeight: 1.5,
      color: 'var(--miri-muted)',
      marginTop: '3px',
      textWrap: 'pretty'
    }
  }, description)), onClose && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "miri-focusable",
    "aria-label": "\uB2EB\uAE30",
    onClick: onClose,
    style: {
      flex: 'none',
      width: '30px',
      height: '30px',
      display: 'grid',
      placeItems: 'center',
      borderRadius: '999px',
      border: 0,
      background: 'transparent',
      color: 'var(--miri-muted)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "18",
    height: "18",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.9",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M6 6l12 12M18 6 6 18"
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '1 1 auto',
      minHeight: 0,
      overflowY: 'auto',
      padding: '14px 18px 18px',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px'
    }
  }, children), footer && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      padding: '12px 18px',
      borderTop: '1px solid var(--miri-hairline)',
      background: 'var(--miri-surface)'
    }
  }, footer)));
}
Object.assign(__ds_scope, { BottomSheet });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/customer/BottomSheet.jsx", error: String((e && e.message) || e) }); }

// components/customer/SignalCard.jsx
try { (() => {
/**
 * MIRI SignalCard — the fixed customer recommendation structure:
 * 1) state badge  2) one-line judgement  3) 2–3 plain reasons
 * 4) source/consent chips  5) next-action CTA.
 * Soft white surface, 12px radius, hairline, no shadow.
 *
 * State matrix:
 *  - variant: "default" | "compact" (tighter padding + smaller title for tiles)
 *  - empty: no signal yet — calm placeholder, no alarm
 *  - stale: data is behind — quiet "업데이트 지연" note, never hidden
 *  - consentMissing: needs consent — replaces evidence with a soft consent ask
 *  - approvalPending: HITL note — "직원 확인 후 안내" so nothing feels auto-decided
 */
function SignalCard({
  state = 'safe',
  title,
  reasons = [],
  evidence = [],
  ctaLabel,
  onCta,
  secondaryLabel,
  onSecondary,
  variant = 'default',
  empty = false,
  emptyText = '아직 살펴볼 신호가 없어요',
  emptySub = '새로운 변화가 보이면 미리가 먼저 알려드릴게요.',
  stale = false,
  staleNote,
  consentMissing = false,
  consentText = '이 신호를 보려면 매출·정산 분석 동의가 필요해요.',
  approvalPending = false,
  style
}) {
  const compact = variant === 'compact';
  const pad = compact ? '16px' : '20px';
  const gap = compact ? '10px' : '14px';
  const shell = {
    fontFamily: 'var(--font-ui)',
    background: 'var(--miri-surface)',
    border: '1px solid var(--miri-hairline)',
    borderRadius: 'var(--radius-xl)',
    boxShadow: 'var(--shadow-card)',
    padding: pad,
    display: 'flex',
    flexDirection: 'column',
    gap,
    ...style
  };

  // ---- Empty state: no judgement to show ----
  if (empty) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        ...shell,
        alignItems: 'flex-start',
        gap: '6px'
      }
    }, /*#__PURE__*/React.createElement(__ds_scope.SignalBadge, {
      state: "safe",
      audience: "customer",
      label: "\uD655\uC778 \uC644\uB8CC",
      style: {
        alignSelf: 'flex-start'
      }
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: compact ? '15px' : '17px',
        fontWeight: 700,
        color: 'var(--miri-ink)',
        marginTop: '6px',
        textWrap: 'pretty'
      }
    }, emptyText), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: '13px',
        lineHeight: '20px',
        color: 'var(--miri-muted)',
        textWrap: 'pretty'
      }
    }, emptySub));
  }
  return /*#__PURE__*/React.createElement("div", {
    style: shell
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.SignalBadge, {
    state: state,
    audience: "customer"
  }), stale && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '5px',
      fontSize: '11px',
      color: 'var(--miri-muted)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, "\u21BB"), "\uC5C5\uB370\uC774\uD2B8 \uC9C0\uC5F0", staleNote ? ` · ${staleNote} 기준` : '')), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: compact ? 'var(--type-h2-size)' : 'var(--type-h2-size)',
      lineHeight: 'var(--type-h2-line)',
      fontWeight: 700,
      letterSpacing: 'var(--type-h2-tracking)',
      color: 'var(--miri-ink)',
      textWrap: 'pretty'
    }
  }, title), consentMissing ? /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '13px',
      lineHeight: '20px',
      color: 'var(--miri-ink-soft)',
      background: 'var(--miri-surface)',
      border: '1px solid var(--miri-hairline-strong)',
      borderRadius: 'var(--radius-md)',
      padding: '12px 14px',
      textWrap: 'pretty'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      marginRight: '6px'
    }
  }, "\u2713"), consentText) : /*#__PURE__*/React.createElement(React.Fragment, null, reasons.length > 0 && /*#__PURE__*/React.createElement("ul", {
    style: {
      margin: 0,
      padding: 0,
      listStyle: 'none',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px'
    }
  }, reasons.map((r, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    style: {
      display: 'flex',
      gap: '8px',
      fontSize: '14px',
      lineHeight: '21px',
      color: 'var(--miri-ink-soft)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      color: 'var(--miri-primary-action)',
      marginTop: '1px'
    }
  }, "\xB7"), /*#__PURE__*/React.createElement("span", {
    style: {
      textWrap: 'pretty'
    }
  }, r)))), evidence.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '6px'
    }
  }, evidence.map((e, i) => /*#__PURE__*/React.createElement(__ds_scope.EvidenceChip, {
    key: i,
    kind: e.kind
  }, e.text)))), approvalPending && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '7px',
      fontSize: '12px',
      color: 'var(--miri-muted)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: '5px',
      height: '5px',
      borderRadius: '999px',
      background: 'var(--miri-hairline-strong)',
      flex: 'none'
    }
  }), "\uC2E0\uCCAD \uC804 \uC804\uBD81\uC740\uD589 \uC9C1\uC6D0\uC774 \uD568\uAED8 \uD655\uC778\uD574 \uB4DC\uB824\uC694."), (ctaLabel || secondaryLabel || consentMissing) && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: '8px',
      marginTop: '2px'
    }
  }, consentMissing ? /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "primary",
    fullWidth: true,
    onClick: onCta
  }, ctaLabel || '동의하고 보기') : /*#__PURE__*/React.createElement(React.Fragment, null, ctaLabel && /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "primary",
    fullWidth: !secondaryLabel,
    onClick: onCta
  }, ctaLabel), secondaryLabel && /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "secondary",
    onClick: onSecondary
  }, secondaryLabel))));
}
Object.assign(__ds_scope, { SignalCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/customer/SignalCard.jsx", error: String((e && e.message) || e) }); }

// components/forms/DataTable.jsx
try { (() => {
/**
 * MIRI DataTable — the staff-console table for managing, browsing, comparing
 * evidence, and history. Distinct from QueueRow (the triage queue): the table
 * is for scanning & sorting many records, but it SHARES the rules — selection =
 * left rail + tint (no pill), visible focus, dot+label status cells.
 *
 * columns: [{ key, label, align?, sortable?, width?, render?(row) }]
 * State matrix via `state`: 'default' | 'loading' | 'empty' | 'error' | 'stale'.
 *  - loading → skeleton rows
 *  - empty   → centred message
 *  - error   → message + retry
 *  - stale   → a thin "업데이트 지연" banner above live rows
 * Selection (selectable): checkbox column + header select-all (indeterminate).
 * Sorting: sortable headers are buttons with an arrow; click → onSort(key).
 */
function DataTable({
  columns = [],
  rows = [],
  getRowId = (r, i) => r.id != null ? r.id : i,
  sort,
  onSort,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  onRowClick,
  state = 'default',
  emptyText = '표시할 항목이 없어요',
  errorText = '데이터를 불러오지 못했어요',
  onRetry,
  staleNote,
  skeletonRows = 5,
  stickyHeader = false,
  style
}) {
  const colCount = columns.length + (selectable ? 1 : 0);
  const selSet = new Set(selectedIds);
  const allIds = rows.map(getRowId);
  const allSel = allIds.length > 0 && allIds.every(id => selSet.has(id));
  const someSel = allIds.some(id => selSet.has(id));
  const headRef = React.useRef(null);
  React.useEffect(() => {
    if (headRef.current) headRef.current.indeterminate = someSel && !allSel;
  }, [someSel, allSel]);
  const toggleAll = () => {
    if (!onSelectionChange) return;
    onSelectionChange(allSel ? [] : allIds);
  };
  const toggleOne = id => {
    if (!onSelectionChange) return;
    const n = new Set(selSet);
    n.has(id) ? n.delete(id) : n.add(id);
    onSelectionChange([...n]);
  };
  const align = a => a === 'right' ? 'right' : a === 'center' ? 'center' : 'left';
  const thBase = {
    padding: '11px 14px',
    fontSize: '11.5px',
    fontWeight: 700,
    letterSpacing: '0.02em',
    color: 'var(--miri-muted)',
    background: 'var(--miri-surface-cool)',
    borderBottom: '1px solid var(--miri-hairline)',
    whiteSpace: 'nowrap',
    position: stickyHeader ? 'sticky' : 'static',
    top: 0,
    zIndex: 1
  };
  const tdBase = {
    padding: '13px 14px',
    fontSize: '14px',
    color: 'var(--miri-ink)',
    borderBottom: '1px solid var(--miri-hairline)',
    verticalAlign: 'middle'
  };
  const renderHeadCell = col => {
    const arrow = sort && sort.key === col.key ? sort.dir === 'asc' ? '▲' : '▼' : '↕';
    const active = sort && sort.key === col.key;
    return /*#__PURE__*/React.createElement("th", {
      key: col.key,
      scope: "col",
      style: {
        ...thBase,
        textAlign: align(col.align),
        width: col.width
      },
      "aria-sort": active ? sort.dir === 'asc' ? 'ascending' : 'descending' : col.sortable ? 'none' : undefined
    }, col.sortable ? /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "miri-focusable",
      onClick: () => onSort && onSort(col.key),
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        border: 0,
        background: 'transparent',
        font: 'inherit',
        fontSize: '11.5px',
        fontWeight: 700,
        letterSpacing: '0.02em',
        color: active ? 'var(--miri-ink)' : 'var(--miri-muted)',
        cursor: 'pointer',
        padding: 0,
        flexDirection: col.align === 'right' ? 'row-reverse' : 'row'
      }
    }, col.label, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      style: {
        fontSize: '9px',
        opacity: active ? 1 : 0.5
      }
    }, arrow)) : col.label);
  };
  const messageRow = content => /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    colSpan: colCount,
    style: {
      padding: '44px 16px',
      textAlign: 'center',
      borderBottom: 0
    }
  }, content));
  let body;
  if (state === 'loading') {
    body = Array.from({
      length: skeletonRows
    }).map((_, r) => /*#__PURE__*/React.createElement("tr", {
      key: r
    }, selectable && /*#__PURE__*/React.createElement("td", {
      style: tdBase
    }, /*#__PURE__*/React.createElement("span", {
      style: skel(14, 14)
    })), columns.map((c, i) => /*#__PURE__*/React.createElement("td", {
      key: c.key,
      style: {
        ...tdBase,
        textAlign: align(c.align)
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: skel(i === 0 ? 70 : 48, 12)
    })))));
  } else if (state === 'error') {
    body = messageRow(/*#__PURE__*/React.createElement("div", {
      style: {
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '10px'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        fontSize: '13.5px',
        fontWeight: 600,
        color: 'var(--miri-ink)'
      }
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      style: {
        width: '7px',
        height: '7px',
        borderRadius: '999px',
        background: 'var(--miri-risk)'
      }
    }), errorText), onRetry && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "miri-focusable",
      onClick: onRetry,
      style: {
        height: '32px',
        padding: '0 14px',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--miri-hairline-strong)',
        background: 'var(--miri-surface)',
        font: 'inherit',
        fontSize: '13px',
        fontWeight: 600,
        color: 'var(--miri-ink)',
        cursor: 'pointer'
      }
    }, "\uB2E4\uC2DC \uC2DC\uB3C4")));
  } else if (rows.length === 0 || state === 'empty') {
    body = messageRow(/*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: '13.5px',
        color: 'var(--miri-muted)'
      }
    }, emptyText));
  } else {
    body = rows.map((row, i) => {
      const id = getRowId(row, i);
      const selected = selSet.has(id);
      const interactive = !!onRowClick;
      return /*#__PURE__*/React.createElement("tr", {
        key: id,
        className: interactive ? 'miri-focusable miri-focusable--inset' : undefined,
        role: interactive ? 'button' : undefined,
        tabIndex: interactive ? 0 : undefined,
        "aria-selected": selectable ? selected : undefined,
        onClick: interactive ? () => onRowClick(row) : undefined,
        onKeyDown: interactive ? e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onRowClick(row);
          }
        } : undefined,
        onMouseEnter: e => {
          if (interactive && !selected) e.currentTarget.style.background = 'var(--miri-surface-cool)';
        },
        onMouseLeave: e => {
          if (!selected) e.currentTarget.style.background = 'transparent';
        },
        style: {
          background: 'transparent',
          boxShadow: selected ? 'inset 3px 0 0 var(--miri-primary), inset 0 0 0 1px var(--miri-primary)' : 'none',
          cursor: interactive ? 'pointer' : 'default',
          transition: 'background 120ms ease'
        }
      }, selectable && /*#__PURE__*/React.createElement("td", {
        style: {
          ...tdBase,
          width: '40px'
        },
        onClick: e => e.stopPropagation()
      }, /*#__PURE__*/React.createElement("input", {
        type: "checkbox",
        "aria-label": "\uD589 \uC120\uD0DD",
        checked: selected,
        onChange: () => toggleOne(id),
        style: {
          width: '15px',
          height: '15px',
          accentColor: 'var(--miri-primary)',
          cursor: 'pointer'
        }
      })), columns.map(c => /*#__PURE__*/React.createElement("td", {
        key: c.key,
        style: {
          ...tdBase,
          textAlign: align(c.align),
          fontVariantNumeric: c.align === 'right' ? 'tabular-nums' : 'normal'
        }
      }, c.render ? c.render(row) : row[c.key])));
    });
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-ui)',
      border: '1px solid var(--miri-hairline)',
      borderRadius: 'var(--radius-md)',
      overflow: 'hidden',
      background: 'var(--miri-surface)',
      ...style
    }
  }, state === 'stale' && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '7px',
      padding: '8px 14px',
      fontSize: '12px',
      color: 'var(--miri-watch-text)',
      background: 'var(--miri-surface)',
      borderBottom: '1px solid var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, "\u21BB"), "\uC5C5\uB370\uC774\uD2B8 \uC9C0\uC5F0", staleNote ? ' · ' + staleNote : ''), /*#__PURE__*/React.createElement("div", {
    style: {
      overflowX: 'auto',
      overflowY: stickyHeader ? 'auto' : 'visible',
      maxHeight: stickyHeader ? '100%' : undefined
    }
  }, /*#__PURE__*/React.createElement("table", {
    style: {
      width: '100%',
      borderCollapse: 'collapse',
      minWidth: 'max-content'
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, selectable && /*#__PURE__*/React.createElement("th", {
    scope: "col",
    style: {
      ...thBase,
      width: '40px'
    }
  }, /*#__PURE__*/React.createElement("input", {
    ref: headRef,
    type: "checkbox",
    "aria-label": "\uC804\uCCB4 \uC120\uD0DD",
    checked: allSel,
    onChange: toggleAll,
    style: {
      width: '15px',
      height: '15px',
      accentColor: 'var(--miri-primary)',
      cursor: 'pointer'
    }
  })), columns.map(renderHeadCell))), /*#__PURE__*/React.createElement("tbody", null, body))));
}
function skel(w, h) {
  return {
    display: 'inline-block',
    width: w + 'px',
    height: h + 'px',
    borderRadius: '4px',
    background: 'linear-gradient(90deg, var(--miri-surface-cool), #e9ebee, var(--miri-surface-cool))',
    backgroundSize: '200% 100%',
    animation: 'miri-skel 1.2s ease-in-out infinite'
  };
}
Object.assign(__ds_scope, { DataTable });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/DataTable.jsx", error: String((e && e.message) || e) }); }

// components/forms/FormField.jsx
try { (() => {
/**
 * MIRI FormField — the labelled wrapper every staff-console input sits in.
 * Owns the label (+ required mark), optional hint (right-aligned), and the
 * helper/error line. Auto-wires accessibility onto its single child input:
 * id (from htmlFor or a generated one), aria-invalid, aria-describedby, and
 * disabled — so the input + its message are correctly associated for SR users.
 * Error uses a dot + text (never color alone), per the control-room rule.
 */
function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  helper,
  error,
  disabled = false,
  children,
  style
}) {
  const autoId = React.useId();
  const id = htmlFor || autoId;
  const msgId = id + '-msg';
  const hasMsg = !!(error || helper);
  const child = React.isValidElement(children) ? React.cloneElement(children, {
    id: children.props.id || id,
    disabled: children.props.disabled ?? disabled,
    invalid: children.props.invalid ?? !!error,
    'aria-describedby': hasMsg ? msgId : children.props['aria-describedby']
  }) : children;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-ui)',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      minWidth: 0,
      ...style
    }
  }, label && /*#__PURE__*/React.createElement("label", {
    htmlFor: id,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '4px',
      fontSize: '13px',
      fontWeight: 600,
      color: disabled ? 'var(--miri-muted)' : 'var(--miri-ink)'
    }
  }, /*#__PURE__*/React.createElement("span", null, label), required && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      color: 'var(--miri-risk-text)',
      fontWeight: 700
    }
  }, "*"), hint && /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      fontSize: '12px',
      fontWeight: 400,
      color: 'var(--miri-muted)'
    }
  }, hint)), child, error ? /*#__PURE__*/React.createElement("span", {
    id: msgId,
    role: "alert",
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      fontSize: '12px',
      lineHeight: 1.5,
      color: 'var(--miri-risk-text)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: '5px',
      height: '5px',
      borderRadius: '999px',
      background: 'var(--miri-risk)',
      flex: 'none'
    }
  }), error) : helper ? /*#__PURE__*/React.createElement("span", {
    id: msgId,
    style: {
      fontSize: '12px',
      lineHeight: 1.5,
      color: 'var(--miri-muted)'
    }
  }, helper) : null);
}
Object.assign(__ds_scope, { FormField });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/FormField.jsx", error: String((e && e.message) || e) }); }

// components/forms/Modal.jsx
try { (() => {
/**
 * MIRI Modal — the staff-console dialog (approval / review / edit). Bank-flat:
 * white card, low radius, a single soft float shadow — no glass, no blur. The
 * scrim dims context without hiding it. Esc closes, scrim-click closes
 * (optional), focus moves into the dialog on open and the body scroll locks.
 * role="dialog" + aria-modal + aria-labelledby for screen readers.
 *
 * Approval pattern: render the EVIDENCE and a comment field together in the
 * body, and the approve/hold actions in `footer` — never an action without its
 * reason on screen.
 */
function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnScrim = true,
  style
}) {
  const ref = React.useRef(null);
  const labelId = React.useId();
  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = e => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  // Move focus into the dialog ONLY when it opens — not on every re-render.
  // (Depending on onClose here would re-steal focus on each keystroke when the
  // parent passes a fresh onClose, breaking typing in fields inside the modal.)
  React.useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => {
      if (ref.current) ref.current.focus();
    }, 0);
    return () => clearTimeout(t);
  }, [open]);
  if (!open) return null;
  const maxW = size === 'sm' ? 380 : size === 'lg' ? 720 : 520;
  return /*#__PURE__*/React.createElement("div", {
    onMouseDown: e => {
      if (closeOnScrim && e.target === e.currentTarget && onClose) onClose();
    },
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 1000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      background: 'rgba(17,24,39,0.42)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: ref,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": title ? labelId : undefined,
    tabIndex: -1,
    style: {
      fontFamily: 'var(--font-ui)',
      width: '100%',
      maxWidth: maxW + 'px',
      maxHeight: 'calc(100vh - 48px)',
      background: 'var(--miri-surface)',
      border: '1px solid var(--miri-hairline)',
      borderRadius: 'var(--radius-md)',
      boxShadow: 'var(--shadow-float)',
      outline: 'none',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      ...style
    }
  }, (title || onClose) && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      display: 'flex',
      alignItems: 'flex-start',
      gap: '12px',
      padding: '18px 20px',
      borderBottom: '1px solid var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0,
      flex: 1
    }
  }, title && /*#__PURE__*/React.createElement("div", {
    id: labelId,
    style: {
      fontSize: '16px',
      fontWeight: 700,
      letterSpacing: '-0.01em',
      color: 'var(--miri-ink)'
    }
  }, title), description && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '13px',
      color: 'var(--miri-muted)',
      marginTop: '4px',
      textWrap: 'pretty'
    }
  }, description)), onClose && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "miri-focusable",
    "aria-label": "\uB2EB\uAE30",
    onClick: onClose,
    style: {
      flex: 'none',
      width: '30px',
      height: '30px',
      display: 'grid',
      placeItems: 'center',
      borderRadius: 'var(--radius-sm)',
      border: 0,
      background: 'transparent',
      color: 'var(--miri-muted)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "18",
    height: "18",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.9",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M6 6l12 12M18 6 6 18"
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '1 1 auto',
      minHeight: 0,
      padding: '18px 20px',
      overflowY: 'auto'
    }
  }, children), footer && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      display: 'flex',
      justifyContent: 'flex-end',
      gap: '8px',
      padding: '14px 20px',
      borderTop: '1px solid var(--miri-hairline)',
      background: 'var(--miri-surface)'
    }
  }, footer)));
}
Object.assign(__ds_scope, { Modal });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Modal.jsx", error: String((e && e.message) || e) }); }

// components/forms/SearchInput.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * MIRI SearchInput — a filter/search field for staff lists & tables. Leading
 * search glyph, a clear (✕) button when there's text, Enter to submit, Esc to
 * clear. Same calm focus ring as TextInput. Keyboard-complete.
 */
function SearchInput({
  value,
  onChange,
  onSubmit,
  onClear,
  placeholder = '검색',
  disabled = false,
  size = 'md',
  id,
  style,
  ...rest
}) {
  const [focus, setFocus] = React.useState(false);
  const h = size === 'sm' ? 34 : 40;
  const border = focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)';
  const hasText = value != null && value !== '';
  const onKeyDown = e => {
    if (e.key === 'Enter' && onSubmit) onSubmit(value);else if (e.key === 'Escape' && hasText) {
      e.preventDefault();
      if (onClear) onClear();
    }
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: 'absolute',
      left: '11px',
      display: 'inline-flex',
      color: 'var(--miri-muted)',
      pointerEvents: 'none'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "16",
    height: "16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.9",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "7"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m20 20-3.2-3.2"
  }))), /*#__PURE__*/React.createElement("input", _extends({
    id: id,
    type: "search",
    role: "searchbox",
    value: value,
    onChange: onChange,
    onKeyDown: onKeyDown,
    placeholder: placeholder,
    disabled: disabled,
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
    style: {
      fontFamily: 'var(--font-ui)',
      width: '100%',
      height: h + 'px',
      padding: '0 ' + (hasText ? '34px' : '12px') + ' 0 34px',
      fontSize: '14px',
      color: 'var(--miri-ink)',
      background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
      border: '1px solid ' + border,
      borderRadius: 'var(--radius-md)',
      outline: 'none',
      boxShadow: focus ? '0 0 0 3px rgba(23,105,224,.14)' : 'none',
      transition: 'border-color 120ms ease, box-shadow 120ms ease',
      ...style
    }
  }, rest)), hasText && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "miri-focusable",
    "aria-label": "\uAC80\uC0C9\uC5B4 \uC9C0\uC6B0\uAE30",
    onClick: () => {
      if (onClear) onClear();
    },
    style: {
      position: 'absolute',
      right: '8px',
      width: '22px',
      height: '22px',
      display: 'grid',
      placeItems: 'center',
      borderRadius: '999px',
      border: 0,
      background: 'transparent',
      color: 'var(--miri-muted)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "14",
    height: "14",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M6 6l12 12M18 6 6 18"
  }))));
}
Object.assign(__ds_scope, { SearchInput });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/SearchInput.jsx", error: String((e && e.message) || e) }); }

// components/forms/Select.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * MIRI Select — a styled NATIVE <select> (full keyboard + screen-reader
 * support for free). White surface, hairline, low radius, a quiet chevron.
 * States: default · focus · invalid · disabled. Options: [{value,label}] or
 * plain strings. `placeholder` renders a disabled first option.
 */
function Select({
  value,
  onChange,
  options = [],
  placeholder,
  disabled = false,
  invalid = false,
  size = 'md',
  id,
  style,
  ...rest
}) {
  const [focus, setFocus] = React.useState(false);
  const h = size === 'sm' ? 34 : 40;
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)';
  const ring = invalid ? 'rgba(217,48,37,.14)' : 'rgba(23,105,224,.14)';
  const norm = options.map(o => typeof o === 'string' ? {
    value: o,
    label: o
  } : o);
  const empty = value == null || value === '';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement("select", _extends({
    id: id,
    value: value ?? '',
    onChange: onChange,
    disabled: disabled,
    "aria-invalid": invalid || undefined,
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
    style: {
      fontFamily: 'var(--font-ui)',
      appearance: 'none',
      WebkitAppearance: 'none',
      width: '100%',
      height: h + 'px',
      padding: '0 34px 0 12px',
      fontSize: '14px',
      color: empty ? 'var(--miri-muted)' : 'var(--miri-ink)',
      background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
      border: '1px solid ' + border,
      borderRadius: 'var(--radius-md)',
      outline: 'none',
      boxShadow: focus ? '0 0 0 3px ' + ring : 'none',
      cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'border-color 120ms ease, box-shadow 120ms ease',
      ...style
    }
  }, rest), placeholder && /*#__PURE__*/React.createElement("option", {
    value: ""
  }, placeholder), norm.map(o => /*#__PURE__*/React.createElement("option", {
    key: o.value,
    value: o.value
  }, o.label))), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: 'absolute',
      right: '12px',
      display: 'inline-flex',
      color: 'var(--miri-muted)',
      pointerEvents: 'none'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "16",
    height: "16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "m6 9 6 6 6-6"
  }))));
}
Object.assign(__ds_scope, { Select });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Select.jsx", error: String((e && e.message) || e) }); }

// components/forms/TextInput.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * MIRI TextInput — the base staff-console text field. White surface, 1px
 * hairline, low radius; a calm 2px focus ring (primary blue, or risk on
 * invalid). States: default · focus · invalid · disabled. Pass `iconLeft` for
 * a leading glyph. Wrap in <FormField> for label/helper/error + aria wiring.
 */
function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  disabled = false,
  invalid = false,
  iconLeft = null,
  rightSlot = null,
  size = 'md',
  id,
  style,
  ...rest
}) {
  const [focus, setFocus] = React.useState(false);
  const h = size === 'sm' ? 34 : 40;
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)';
  const ring = invalid ? 'rgba(217,48,37,.14)' : 'rgba(23,105,224,.14)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      width: '100%'
    }
  }, iconLeft && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: 'absolute',
      left: '11px',
      display: 'inline-flex',
      color: 'var(--miri-muted)',
      pointerEvents: 'none'
    }
  }, iconLeft), /*#__PURE__*/React.createElement("input", _extends({
    id: id,
    type: type,
    value: value,
    onChange: onChange,
    placeholder: placeholder,
    disabled: disabled,
    "aria-invalid": invalid || undefined,
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
    style: {
      fontFamily: 'var(--font-ui)',
      width: '100%',
      height: h + 'px',
      padding: '0 ' + (rightSlot ? '36px' : '12px') + ' 0 ' + (iconLeft ? '34px' : '12px'),
      fontSize: '14px',
      color: 'var(--miri-ink)',
      background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
      border: '1px solid ' + border,
      borderRadius: 'var(--radius-md)',
      outline: 'none',
      boxShadow: focus ? '0 0 0 3px ' + ring : 'none',
      cursor: disabled ? 'not-allowed' : 'text',
      transition: 'border-color 120ms ease, box-shadow 120ms ease',
      ...style
    }
  }, rest)), rightSlot && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      right: '8px',
      display: 'inline-flex',
      alignItems: 'center'
    }
  }, rightSlot));
}
Object.assign(__ds_scope, { TextInput });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/TextInput.jsx", error: String((e && e.message) || e) }); }

// components/forms/Textarea.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * MIRI Textarea — multi-line input for staff notes & approval comments
 * (the "CommentBox" pattern: pair it with FormField + an approve/hold action).
 * Optional live character count when `maxLength` or `showCount` is set; the
 * count turns to the risk tone as it nears the limit. States: default · focus ·
 * invalid · disabled.
 */
function Textarea({
  value = '',
  onChange,
  placeholder,
  rows = 3,
  maxLength,
  showCount = false,
  disabled = false,
  invalid = false,
  id,
  style,
  ...rest
}) {
  const [focus, setFocus] = React.useState(false);
  const border = invalid ? 'var(--miri-risk)' : focus ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)';
  const ring = invalid ? 'rgba(217,48,37,.14)' : 'rgba(23,105,224,.14)';
  const count = (value || '').length;
  const near = maxLength != null && count >= maxLength * 0.9;
  const withCount = showCount || maxLength != null;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement("textarea", _extends({
    id: id,
    value: value,
    onChange: onChange,
    placeholder: placeholder,
    rows: rows,
    maxLength: maxLength,
    disabled: disabled,
    "aria-invalid": invalid || undefined,
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
    style: {
      fontFamily: 'var(--font-ui)',
      width: '100%',
      padding: '10px 12px',
      paddingBottom: withCount ? '24px' : '10px',
      fontSize: '14px',
      lineHeight: '21px',
      color: 'var(--miri-ink)',
      background: disabled ? 'var(--miri-surface-cool)' : 'var(--miri-surface)',
      border: '1px solid ' + border,
      borderRadius: 'var(--radius-md)',
      outline: 'none',
      boxShadow: focus ? '0 0 0 3px ' + ring : 'none',
      resize: 'vertical',
      minHeight: '64px',
      transition: 'border-color 120ms ease, box-shadow 120ms ease',
      ...style
    }
  }, rest)), withCount && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: 'absolute',
      right: '10px',
      bottom: '8px',
      fontSize: '11px',
      fontVariantNumeric: 'tabular-nums',
      color: near ? 'var(--miri-risk-text)' : 'var(--miri-muted)'
    }
  }, count, maxLength != null ? ' / ' + maxLength : ''));
}
Object.assign(__ds_scope, { Textarea });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Textarea.jsx", error: String((e && e.message) || e) }); }

// components/staff/ApprovalStatus.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * MIRI ApprovalStatus — the human-in-the-loop (HITL) gate indicator. Makes the
 * boundary between an AI-drafted intervention and a real customer contact
 * explicit; customer contact never auto-executes before staff approval.
 *
 * Control-room rule (5b): the DEFAULT is a quiet `dot + label` — no pill, no
 * color-filled chip — so it reads tidy in dense queues. `variant="outline"`
 * adds a thin 1px SQUARED outline (radius-sm, not a pill) for the one place it
 * needs emphasis: the detail/approval panel.
 */
function ApprovalStatus({
  status = 'pending',
  variant = 'plain',
  assignee,
  style,
  ...rest
}) {
  const map = {
    draft: {
      label: '초안',
      dot: 'var(--miri-primary-action)',
      fg: 'var(--miri-ink)'
    },
    pending: {
      label: '승인 대기',
      dot: 'var(--miri-watch)',
      fg: 'var(--miri-ink)'
    },
    'needs-review': {
      label: '검토 필요',
      dot: 'var(--miri-caution)',
      fg: 'var(--miri-ink)'
    },
    approved: {
      label: '승인 완료',
      dot: 'var(--miri-safe)',
      fg: 'var(--miri-ink)'
    },
    rejected: {
      label: '반려',
      dot: 'var(--miri-risk)',
      fg: 'var(--miri-ink)'
    },
    'auto-blocked': {
      label: '자동 차단',
      dot: 'var(--miri-risk)',
      fg: 'var(--miri-ink)'
    },
    held: {
      label: '보류',
      dot: 'var(--miri-hairline-strong)',
      fg: 'var(--miri-ink-soft)'
    },
    sent: {
      label: '연락 완료',
      dot: 'var(--miri-primary)',
      fg: 'var(--miri-ink)'
    }
  };
  const s = map[status] || map.pending;
  const outlined = variant === 'outline'; // plain = bare dot+label (control-room default)

  return /*#__PURE__*/React.createElement("span", _extends({
    role: "status",
    style: {
      fontFamily: 'var(--font-ui)',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '7px',
      color: s.fg,
      fontSize: '12px',
      fontWeight: 600,
      lineHeight: 1.4,
      whiteSpace: 'nowrap',
      // outline variant: thin squared tag for the approval panel; plain: bare dot+label
      ...(outlined ? {
        background: 'var(--miri-surface)',
        padding: '4px 10px',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--miri-hairline-strong)'
      } : null),
      ...style
    }
  }, rest), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: '8px',
      height: '8px',
      borderRadius: '999px',
      background: s.dot,
      flex: 'none'
    }
  }), s.label, assignee && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--miri-muted)',
      fontWeight: 400
    }
  }, "\xB7 ", assignee));
}
Object.assign(__ds_scope, { ApprovalStatus });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/ApprovalStatus.jsx", error: String((e && e.message) || e) }); }

// components/staff/Delta.jsx
try { (() => {
/**
 * MIRI Delta — 색 들어간 ▲▼ 변화량. 위험점수처럼 "오르면 나쁜" 지표가 기본
 * (▲ = risk red, ▼ = safe green). 매출처럼 오르면 좋은 지표는 goodWhenUp.
 * 숫자는 tabular-nums, 0이면 ± 회색.
 */
function Delta({
  value = 0,
  goodWhenUp = false,
  size = 13,
  style
}) {
  const up = value > 0,
    flat = value === 0;
  const improving = flat ? null : up ? goodWhenUp : !goodWhenUp;
  const color = flat ? 'var(--miri-muted)' : improving ? 'var(--miri-safe-text)' : 'var(--miri-risk-text)';
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'baseline',
      gap: '1px',
      fontFamily: 'var(--font-ui)',
      fontSize: size + 'px',
      fontWeight: 700,
      color,
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap',
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, flat ? '±' : up ? '▲' : '▼'), Math.abs(value), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      width: 1,
      height: 1,
      overflow: 'hidden',
      clip: 'rect(0 0 0 0)'
    }
  }, flat ? '변화 없음' : (up ? '상승' : '하락') + ' ' + Math.abs(value) + (improving ? ' (개선)' : ' (악화)')));
}
Object.assign(__ds_scope, { Delta });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/Delta.jsx", error: String((e && e.message) || e) }); }

// components/staff/DonutChart.jsx
try { (() => {
/**
 * MIRI DonutChart — 등급/구성 분포 도넛. 가운데 큰 숫자 + 그 아래 작은 라벨.
 * 범례는 도넛 안에 넣지 않는다(밖에서 행으로). 지름 120–170px 권장 —
 * 너무 작으면 가운데 숫자가 답답해진다.
 */
const TONE_COLOR = {
  safe: 'var(--miri-safe)',
  watch: 'var(--miri-watch)',
  caution: 'var(--miri-caution)',
  risk: 'var(--miri-risk)'
};
function DonutChart({
  segments = [],
  centerValue,
  centerLabel,
  size = 146,
  thickness = 16,
  style
}) {
  const R = 46,
    C = 2 * Math.PI * R;
  const total = segments.reduce((s, x) => s + (x.value || 0), 0) || 1;
  let acc = 0;
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 130 130",
    style: {
      width: size + 'px',
      height: size + 'px',
      display: 'block',
      ...style
    },
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "65",
    cy: "65",
    r: R,
    fill: "none",
    stroke: "#EEF0F2",
    strokeWidth: thickness
  }), /*#__PURE__*/React.createElement("g", {
    transform: "rotate(-90 65 65)"
  }, segments.map((seg, i) => {
    if (!seg.value) return null;
    const frac = seg.value / total,
      dash = frac * C;
    const el = /*#__PURE__*/React.createElement("circle", {
      key: i,
      cx: "65",
      cy: "65",
      r: R,
      fill: "none",
      stroke: seg.color || TONE_COLOR[seg.tone] || 'var(--miri-primary)',
      strokeWidth: thickness,
      strokeDasharray: dash + ' ' + (C - dash),
      strokeDashoffset: -acc * C,
      strokeLinecap: "butt"
    });
    acc += frac;
    return el;
  })), /*#__PURE__*/React.createElement("text", {
    x: "65",
    y: centerLabel ? 63 : 65,
    textAnchor: "middle",
    dominantBaseline: centerLabel ? undefined : 'central',
    style: {
      fontFamily: 'var(--font-number)',
      fontSize: '31px',
      fontWeight: 800,
      fill: 'var(--miri-ink)',
      letterSpacing: '-0.02em'
    }
  }, centerValue != null ? centerValue : total), centerLabel && /*#__PURE__*/React.createElement("text", {
    x: "65",
    y: "84",
    textAnchor: "middle",
    style: {
      fontFamily: 'var(--font-ui)',
      fontSize: '9.5px',
      fontWeight: 600,
      fill: 'var(--miri-muted)'
    }
  }, centerLabel));
}
Object.assign(__ds_scope, { DonutChart });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/DonutChart.jsx", error: String((e && e.message) || e) }); }

// components/staff/KpiCard.jsx
try { (() => {
/**
 * MIRI KpiCard — a staff dashboard metric. Low radius, clear border, minimal
 * shadow for data density. Pairs a number with a labeled change and meta line.
 */
function KpiCard({
  label,
  value,
  unit,
  delta,
  deltaTone = 'neutral',
  meta,
  accent = false,
  style
}) {
  const tones = {
    up: 'var(--miri-safe-text)',
    down: 'var(--miri-risk-text)',
    neutral: 'var(--miri-muted)'
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-ui)',
      background: accent ? 'var(--miri-primary-strong)' : 'var(--miri-surface)',
      border: accent ? '1px solid transparent' : '1px solid var(--miri-hairline)',
      borderRadius: 'var(--radius-md)',
      boxShadow: 'var(--shadow-panel)',
      padding: '20px',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '13px',
      fontWeight: 600,
      color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)'
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: '6px'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-number)',
      fontSize: 'var(--type-kpi-size)',
      lineHeight: 'var(--type-kpi-line)',
      fontWeight: 700,
      letterSpacing: 'var(--type-kpi-tracking)',
      fontVariantNumeric: 'tabular-nums',
      color: accent ? '#fff' : 'var(--miri-ink)'
    }
  }, value), unit && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: '15px',
      fontWeight: 600,
      color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-ink-soft)'
    }
  }, unit), delta && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: '13px',
      fontWeight: 600,
      marginLeft: '2px',
      color: accent ? '#fff' : tones[deltaTone],
      fontVariantNumeric: 'tabular-nums'
    }
  }, delta)), meta && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '12px',
      color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)'
    }
  }, meta));
}
Object.assign(__ds_scope, { KpiCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/KpiCard.jsx", error: String((e && e.message) || e) }); }

// components/staff/QueueRow.jsx
try { (() => {
/**
 * MIRI QueueRow — a row in the 주목 차주 큐. Never just numbers: always a
 * one-line "why look now" reason, plus assignee, approval status, last contact.
 *
 * Accessible & selectable: rendered as role="button" with full keyboard support
 * (Tab to focus, Enter/Space to open), a visible focus ring, aria-pressed for the
 * selected state, and a composed aria-label so screen readers hear name → state →
 * reason → score in one breath. Selection shows a left rail + soft tint (no pill).
 *
 * States: default · hover (tint) · selected (rail+tint) · focus (ring) ·
 * unread (leading marker) · disabled (locked, non-interactive).
 */
function QueueRow({
  name,
  segment,
  state = 'watch',
  stateLabel,
  reason,
  score,
  scoreDelta,
  assignee,
  approval = 'pending',
  lastContact,
  selected = false,
  unread = false,
  disabled = false,
  onClick,
  style
}) {
  const deltaColor = scoreDelta == null ? 'var(--miri-muted)' : scoreDelta > 0 ? 'var(--miri-risk-text)' : 'var(--miri-safe-text)';
  const interactive = !disabled && !!onClick;
  const activate = () => {
    if (interactive) onClick();
  };
  const onKeyDown = e => {
    if (!interactive) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      onClick();
    }
  };

  // Compose a single spoken summary so SR users don't hear a wall of cells.
  const ariaLabel = [name, segment, stateLabel || state, typeof reason === 'string' ? reason : null, score != null ? `관찰 점수 ${score}` : null].filter(Boolean).join(', ');
  return /*#__PURE__*/React.createElement("div", {
    className: 'miri-row miri-focusable miri-focusable--inset' + (unread ? ' is-unread' : ''),
    role: "button",
    tabIndex: interactive ? 0 : -1,
    "aria-pressed": interactive ? selected : undefined,
    "aria-disabled": disabled || undefined,
    "aria-label": ariaLabel,
    onClick: activate,
    onKeyDown: onKeyDown,
    style: {
      fontFamily: 'var(--font-ui)',
      display: 'grid',
      gridTemplateColumns: '200px 1fr 96px 150px',
      alignItems: 'center',
      gap: '16px',
      minHeight: 'var(--layout-table-row)',
      padding: '12px 18px',
      background: 'var(--miri-surface)',
      borderBottom: '1px solid var(--miri-hairline)',
      borderLeft: selected ? '3px solid var(--miri-primary)' : '3px solid transparent',
      boxShadow: selected ? 'inset 0 0 0 1px var(--miri-primary)' : 'none',
      cursor: interactive ? 'pointer' : 'default',
      opacity: disabled ? 0.55 : 1,
      transition: 'background 120ms ease',
      ...style
    },
    onMouseEnter: e => {
      if (interactive && !selected) e.currentTarget.style.background = 'var(--miri-surface-cool)';
    },
    onMouseLeave: e => {
      if (!selected) e.currentTarget.style.background = 'var(--miri-surface)';
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    }
  }, unread && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    title: "\uC0C8 \uD56D\uBAA9",
    style: {
      width: '7px',
      height: '7px',
      borderRadius: '999px',
      background: 'var(--miri-primary)',
      flex: 'none'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: '14px',
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, name), /*#__PURE__*/React.createElement(__ds_scope.SignalBadge, {
    state: state,
    audience: "staff",
    label: stateLabel,
    size: "sm"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '12px',
      color: 'var(--miri-muted)',
      marginTop: '3px'
    }
  }, segment)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '14px',
      lineHeight: '20px',
      color: 'var(--miri-ink-soft)',
      textWrap: 'pretty'
    }
  }, reason), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-number)',
      fontSize: '20px',
      fontWeight: 700,
      color: 'var(--miri-ink)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, score), scoreDelta != null && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '12px',
      fontWeight: 600,
      color: deltaColor,
      fontVariantNumeric: 'tabular-nums'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, scoreDelta > 0 ? '▲' : '▼'), " ", Math.abs(scoreDelta))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      alignItems: 'flex-start'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.ApprovalStatus, {
    status: approval,
    assignee: assignee
  }), lastContact && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: '11px',
      color: 'var(--miri-muted)'
    }
  }, "\uCD5C\uADFC \uC811\uCD09 ", lastContact)));
}
Object.assign(__ds_scope, { QueueRow });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/QueueRow.jsx", error: String((e && e.message) || e) }); }

// components/staff/RegionMap.jsx
try { (() => {
/**
 * MIRI RegionMap — 시·군 choropleth 지도 (관제실 차트 규약).
 * · 값 없는 구역은 dim 회색, 값 있는 구역만 신호색.
 * · 지역명은 지도 안에 쓰지 않는다 — 호버 시 툴팁(이름 · 건수)으로.
 * · 구역 위에는 건수 숫자만.
 * viewBox 320×300 (≈1.07:1) — 실제 경계 데이터는 region-maps.js 참고
 * (전북·광주·전남: window.MIRI_REGION_MAPS, 통계청 2013 GeoJSON 근사).
 */
const {
  useState: useStateRM
} = React;
function defaultChoro(n) {
  return n >= 3 ? 'var(--miri-risk)' : n === 2 ? 'var(--miri-caution)' : n === 1 ? 'var(--miri-watch)' : '#EDEFF3';
}
function RegionMap({
  map,
  values = {},
  choro = defaultChoro,
  width = 320,
  height = 300,
  style
}) {
  const [hover, setHover] = useStateRM(null);
  if (!map || !map.districts) return null;
  const countOf = d => values[d.name] || 0;
  const hd = hover ? map.districts.find(d => d.name === hover) : null;
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: '0 0 ' + width + ' ' + height,
    style: {
      width: '100%',
      height: 'auto',
      display: 'block',
      fontFamily: 'var(--font-ui)',
      ...style
    },
    onMouseLeave: () => setHover(null),
    role: "img",
    "aria-label": (map.full || map.label || '') + ' 지역별 현황'
  }, map.districts.map(d => {
    const n = countOf(d),
      on = n > 0,
      isHover = hover === d.name;
    return (d.rings || [d.pts]).map((pts, ri) => /*#__PURE__*/React.createElement("polygon", {
      key: d.name + ri,
      points: pts,
      fill: on ? choro(n) : '#EDEFF3',
      stroke: isHover ? 'rgba(17,24,39,.55)' : '#fff',
      strokeWidth: isHover ? 1.6 : 1.2,
      style: {
        transition: 'fill .14s ease'
      },
      onMouseEnter: () => setHover(d.name)
    }));
  }), map.districts.map(d => {
    const n = countOf(d);
    if (!n || hover === d.name) return null;
    return /*#__PURE__*/React.createElement("text", {
      key: 'n' + d.name,
      x: d.cx,
      y: d.cy + 3.5,
      textAnchor: "middle",
      pointerEvents: "none",
      style: {
        fontSize: '10px',
        fontWeight: 700,
        fill: n >= 2 ? '#fff' : 'var(--miri-ink)',
        fontVariantNumeric: 'tabular-nums'
      }
    }, n);
  }), hd && /*#__PURE__*/React.createElement("g", {
    pointerEvents: "none"
  }, /*#__PURE__*/React.createElement("rect", {
    x: hd.cx - 32,
    y: hd.cy - 14,
    width: "64",
    height: "21",
    rx: "5",
    fill: "rgba(17,24,39,.92)"
  }), /*#__PURE__*/React.createElement("text", {
    x: hd.cx,
    y: hd.cy + 0.5,
    textAnchor: "middle",
    dominantBaseline: "middle",
    style: {
      fontSize: '11px',
      fontWeight: 700,
      fill: '#fff',
      fontVariantNumeric: 'tabular-nums'
    }
  }, hd.name, " \xB7 ", countOf(hd))));
}
Object.assign(__ds_scope, { RegionMap });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/RegionMap.jsx", error: String((e && e.message) || e) }); }

// components/staff/SignalDot.jsx
try { (() => {
/**
 * MIRI SignalDot — 신호등 원. 직원 콘솔의 밀도 높은 곳(목록·테이블 숫자 옆·
 * 카드 헤더)에서 등급/신호를 작게 표시한다. 점은 항상 라벨 또는 aria-label과
 * 함께 — 색만으로 상태를 말하지 않는다(라벨 생략 시 자동 aria-label).
 *
 * state(safe/watch/caution/risk) 또는 grade(A/B/C/D) 중 하나로 지정.
 */
const GRADE_TO_STATE = {
  A: 'safe',
  B: 'watch',
  C: 'caution',
  D: 'risk'
};
const STATE_LABEL = {
  safe: '안정',
  watch: '양호',
  caution: '주의',
  risk: '우선 케어'
};
function SignalDot({
  state,
  grade,
  label,
  dotOnly = false,
  size = 10,
  style
}) {
  const s = state || GRADE_TO_STATE[grade] || 'safe';
  const text = label !== undefined ? label : grade ? grade + ' ' + STATE_LABEL[s] : STATE_LABEL[s];
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: dotOnly ? 0 : '6px',
      fontFamily: 'var(--font-ui)',
      fontSize: '12.5px',
      color: 'var(--miri-ink-soft)',
      whiteSpace: 'nowrap',
      ...style
    },
    "aria-label": dotOnly ? text : undefined,
    title: dotOnly ? text : undefined
  }, /*#__PURE__*/React.createElement("i", {
    "aria-hidden": "true",
    style: {
      width: size + 'px',
      height: size + 'px',
      borderRadius: '999px',
      flex: 'none',
      background: 'var(--miri-' + (s === 'safe' ? 'safe' : s === 'watch' ? 'watch' : s === 'caution' ? 'caution' : 'risk') + ')'
    }
  }), !dotOnly && text);
}
Object.assign(__ds_scope, { SignalDot });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/SignalDot.jsx", error: String((e && e.message) || e) }); }

// components/staff/StepFlow.jsx
try { (() => {
/**
 * MIRI StepFlow — 작업 흐름 단계 바. 페이지 최상단 중앙에 sticky로 고정한다.
 * 상태는 두 가지뿐: 진행중(파랑, 도달한 단계) / 대기(회색, 아직).
 * 초록 '완료' 상태를 따로 두지 않는다 — 단순함이 규칙.
 */
function StepFlow({
  steps = [],
  current = 1,
  sticky = true,
  style
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: sticky ? 'sticky' : 'static',
      top: 0,
      zIndex: 30,
      display: 'flex',
      gap: '10px',
      flexWrap: 'wrap',
      justifyContent: 'center',
      padding: '14px 30px',
      background: 'var(--miri-surface)',
      borderBottom: '1px solid var(--miri-hairline)',
      fontFamily: 'var(--font-ui)',
      ...style
    }
  }, steps.map((label, i) => {
    const active = current >= i + 1;
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        fontSize: '12px',
        fontWeight: 600,
        whiteSpace: 'nowrap',
        color: active ? 'var(--miri-primary)' : 'var(--miri-muted)',
        background: 'var(--miri-surface)',
        border: '1px solid ' + (active ? 'var(--miri-primary)' : 'var(--miri-hairline)'),
        borderRadius: '999px',
        padding: '5px 13px 5px 6px'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: '19px',
        height: '19px',
        borderRadius: '999px',
        display: 'grid',
        placeItems: 'center',
        fontSize: '11px',
        fontWeight: 700,
        background: active ? 'var(--miri-primary)' : 'var(--miri-surface)',
        border: '1px solid ' + (active ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)'),
        color: active ? '#fff' : 'var(--miri-ink-soft)'
      }
    }, i + 1), label, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: '10.5px',
        fontWeight: 700,
        marginLeft: '3px',
        color: active ? 'var(--miri-primary)' : 'var(--miri-muted)'
      }
    }, active ? '진행중' : '대기'));
  }));
}
Object.assign(__ds_scope, { StepFlow });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/StepFlow.jsx", error: String((e && e.message) || e) }); }

// components/staff/TrendLine.jsx
try { (() => {
/**
 * MIRI TrendLine — 위험점수 추이 라인 차트 (관제실 차트 규약).
 * · Y축 숫자 라벨 없음 — 기준선(점선 + 짧은 라벨)만.
 * · X축은 월 단위 눈금 (마지막 점 = 이번 달).
 * · 비율 ≈ 2.2:1 (기본 340×150). 너무 납작하면 변화가 안 보인다 —
 *   height는 width의 40% 이상을 유지할 것.
 */
const TONE_COLOR = {
  safe: 'var(--miri-safe)',
  watch: 'var(--miri-watch)',
  caution: 'var(--miri-caution)',
  risk: 'var(--miri-risk)',
  primary: 'var(--miri-primary)'
};
const TONE_TEXT = {
  safe: 'var(--miri-safe-text)',
  watch: 'var(--miri-watch-text)',
  caution: 'var(--miri-caution-text)',
  risk: 'var(--miri-risk-text)'
};
function TrendLine({
  points = [],
  tone = 'caution',
  max = 100,
  thresholds = [],
  caption,
  width = 340,
  height = 150,
  style
}) {
  if (points.length < 2) return null;
  const padL = 12,
    padR = 12,
    padT = 12,
    padB = 28;
  const innerW = width - padL - padR,
    innerH = height - padT - padB;
  const x = i => padL + i / (points.length - 1) * innerW;
  const y = v => padT + (1 - v / max) * innerH;
  const line = points.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const last = points.length - 1;
  const now = new Date();
  const months = points.map((_, i) => new Date(now.getFullYear(), now.getMonth() - (points.length - 1 - i), 1).getMonth() + 1);
  const stroke = TONE_COLOR[tone] || tone;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-ui)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: '0 0 ' + width + ' ' + height,
    style: {
      width: '100%',
      height: 'auto',
      display: 'block',
      minHeight: Math.round(height * 0.85) + 'px'
    },
    preserveAspectRatio: "xMidYMid meet",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("line", {
    x1: padL,
    y1: y(0),
    x2: width - padR,
    y2: y(0),
    stroke: "var(--miri-hairline-strong)",
    strokeWidth: "1"
  }), thresholds.map((th, i) => /*#__PURE__*/React.createElement("g", {
    key: i
  }, /*#__PURE__*/React.createElement("line", {
    x1: padL,
    y1: y(th.value),
    x2: width - padR,
    y2: y(th.value),
    stroke: TONE_COLOR[th.tone] || th.color || 'var(--miri-hairline-strong)',
    strokeWidth: "1.1",
    strokeDasharray: "4 3"
  }), th.label && /*#__PURE__*/React.createElement("text", {
    x: width - padR,
    y: y(th.value) - 4,
    textAnchor: "end",
    style: {
      fontSize: '8.5px',
      fontWeight: 700,
      fill: TONE_TEXT[th.tone] || th.color || 'var(--miri-muted)'
    }
  }, th.label))), /*#__PURE__*/React.createElement("path", {
    d: line,
    fill: "none",
    stroke: stroke,
    strokeWidth: "2.5",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }), points.map((v, i) => /*#__PURE__*/React.createElement("circle", {
    key: i,
    cx: x(i),
    cy: y(v),
    r: i === last ? 4 : 2.3,
    fill: i === last ? stroke : '#fff',
    stroke: stroke,
    strokeWidth: "1.8"
  })), months.map((m, i) => /*#__PURE__*/React.createElement("text", {
    key: 'm' + i,
    x: x(i),
    y: height - 9,
    textAnchor: "middle",
    style: {
      fontSize: '8.5px',
      fill: 'var(--miri-muted)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, m))), caption && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '10.5px',
      color: 'var(--miri-muted)',
      textAlign: 'right',
      marginTop: '2px'
    }
  }, caption));
}
Object.assign(__ds_scope, { TrendLine });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/staff/TrendLine.jsx", error: String((e && e.message) || e) }); }

// intervention.app.js
try { (() => {
/* MIRI 상담 준비 — AI 금융·정부지원 추천 → 직원 선택 → AI 대본 생성 → 저장
   플로우: 맞춤 금융지원/정부지원을 AI가 추천 → 직원이 선택(클릭) → 케어 액션 선택
   → 'AI 상담 대본 생성' → 대본·안내 문구가 생성됨 → 수정/저장 →
   상담 기록에 '상담 대기'로 저장. 금융지원 제안이 이 화면의 핵심(은행 수익 기회). */
(function () {
  const {
    useState: useStateI,
    useMemo: useMemoI,
    useEffect: useEffectI
  } = React;
  const CDI = () => window.MIRICareData;
  function GbadgeI({
    grade,
    lg
  }) {
    const m = CDI().GRADE_META[grade];
    return /*#__PURE__*/React.createElement("span", {
      className: 'gbadge g-' + m.tone + (lg ? ' lg' : '')
    }, /*#__PURE__*/React.createElement("span", {
      className: "gb-l"
    }, grade), /*#__PURE__*/React.createElement("span", {
      className: "gb-t"
    }, m.label));
  }
  const TYPE_LABEL = {
    loan: '대출',
    gov: '정부지원',
    extend: '만기연장',
    restart: '재기지원'
  };

  /* 맞춤 금융지원 추천 카드 — 화면의 핵심 */
  function FinanceCard({
    rec,
    product,
    attached,
    onToggle
  }) {
    return /*#__PURE__*/React.createElement("div", {
      className: 'fincard t-' + rec.type + (rec.lead ? ' lead' : '') + (attached ? ' on' : '')
    }, /*#__PURE__*/React.createElement("div", {
      className: "fincard-head"
    }, /*#__PURE__*/React.createElement("span", {
      className: 'fincard-tag t-' + rec.type
    }, TYPE_LABEL[rec.type]), /*#__PURE__*/React.createElement("div", {
      className: "fincard-titlewrap"
    }, /*#__PURE__*/React.createElement("div", {
      className: "fincard-title"
    }, product.title, rec.lead && /*#__PURE__*/React.createElement("span", {
      className: "fincard-lead"
    }, "AI \uC6B0\uC120 \uCD94\uCC9C")), /*#__PURE__*/React.createElement("div", {
      className: "fincard-org"
    }, product.org)), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: 'fincard-toggle' + (attached ? ' on' : ''),
      onClick: onToggle,
      "aria-pressed": attached
    }, attached ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "15",
      height: "15",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.6",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M5 12l4 4 10-11"
    })), "\uC81C\uC548\uC5D0 \uD3EC\uD568") : '제안에 추가')), /*#__PURE__*/React.createElement("div", {
      className: "fincard-specs"
    }, /*#__PURE__*/React.createElement("div", {
      className: "fspec"
    }, /*#__PURE__*/React.createElement("span", {
      className: "fspec-k"
    }, "\uD55C\uB3C4"), /*#__PURE__*/React.createElement("span", {
      className: "fspec-v"
    }, product.limit)), /*#__PURE__*/React.createElement("div", {
      className: "fspec"
    }, /*#__PURE__*/React.createElement("span", {
      className: "fspec-k"
    }, "\uAE08\uB9AC"), /*#__PURE__*/React.createElement("span", {
      className: "fspec-v"
    }, product.rate)), /*#__PURE__*/React.createElement("div", {
      className: "fspec"
    }, /*#__PURE__*/React.createElement("span", {
      className: "fspec-k"
    }, "\uAE30\uAC04"), /*#__PURE__*/React.createElement("span", {
      className: "fspec-v"
    }, product.term))), /*#__PURE__*/React.createElement("div", {
      className: "fincard-why"
    }, /*#__PURE__*/React.createElement("b", null, "\uCD94\uCC9C \uADFC\uAC70"), " ", rec.reason), /*#__PURE__*/React.createElement("div", {
      className: "fincard-terms"
    }, product.terms.map((t, i) => /*#__PURE__*/React.createElement("span", {
      className: "fterm",
      key: i
    }, t))));
  }
  function ActionItem({
    a,
    on,
    onToggle
  }) {
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: 'careact' + (on ? ' on' : ''),
      onClick: onToggle,
      "aria-pressed": on
    }, /*#__PURE__*/React.createElement("span", {
      className: 'careact-check' + (on ? ' on' : '')
    }, on && /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "13",
      height: "13",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.8",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M5 12l4 4 10-11"
    }))), /*#__PURE__*/React.createElement("span", {
      className: "careact-body"
    }, /*#__PURE__*/React.createElement("span", {
      className: "careact-title"
    }, a.title), /*#__PURE__*/React.createElement("span", {
      className: "careact-desc"
    }, a.desc), /*#__PURE__*/React.createElement("span", {
      className: "careact-basis"
    }, /*#__PURE__*/React.createElement("i", null), a.basis)));
  }
  function App() {
    const [caseId, setCaseId] = useStateI(CDI().getCase());
    const b = useMemoI(() => CDI().byId(caseId), [caseId]);
    const [actOn, setActOn] = useStateI({});
    const [finOn, setFinOn] = useStateI({});
    const [draft, setDraft] = useStateI('');
    const [saved, setSaved] = useStateI(false);
    const [toast, setToast] = useStateI({
      msg: '',
      on: false
    });
    const [genState, setGenState] = useStateI('idle'); // idle | loading | done
    const [script, setScript] = useStateI('');
    useEffectI(() => {
      if (!b) return;
      const a = {};
      b.careActions.forEach(x => {
        a[x.key] = x.on;
      });
      const f = {};
      b.finance.forEach((x, i) => {
        f[x.key] = !(i === b.finance.length - 1);
      });
      setActOn(a);
      setFinOn(f);
      setDraft(b.draft);
      setSaved(false);
      setGenState('idle');
      setScript('');
    }, [caseId]);
    const showToast = msg => {
      setToast({
        msg,
        on: true
      });
      setTimeout(() => setToast(t => ({
        ...t,
        on: false
      })), 2400);
    };
    if (!b) return null;
    const actCount = Object.values(actOn).filter(Boolean).length;
    const finList = b.finance.filter(r => finOn[r.key]);
    const buildScript = () => {
      const acts = b.careActions.filter(x => actOn[x.key]);
      const fins = b.finance.filter(r => finOn[r.key]);
      const L = [];
      L.push('① 인사 · 최근 흐름 공유 — "' + b.owner + ' 사장님, 최근 가게 흐름을 함께 살펴봤습니다."');
      if (b.reasons[0]) L.push('② 상황 짚기 — ' + b.reasons[0]);
      if (fins.length) {
        L.push('③ 금융지원 제안 (핵심) —');
        fins.forEach((r, i) => {
          const p = CDI().PRODUCT[r.key];
          L.push('   ③-' + (i + 1) + ' ' + TYPE_LABEL[r.type] + ' · ' + p.title + ' — 한도 ' + p.limit + ' / ' + p.rate + ' / ' + p.term);
        });
      }
      acts.forEach((a, i) => L.push('④-' + (i + 1) + ' 케어 — ' + a.title + ': ' + a.desc));
      L.push('⑤ 마무리 — 후속 연락 일정 합의 · 필요 서류 안내');
      return L.join('\n');
    };
    const generate = () => {
      if (!finList.length && !actCount) {
        showToast('금융지원이나 케어 액션을 먼저 선택하세요');
        return;
      }
      setGenState('loading');
      setTimeout(() => {
        setScript(buildScript());
        setDraft(b.draft);
        setGenState('done');
      }, 1300);
    };
    const save = () => {
      if (genState !== 'done') {
        showToast('먼저 AI 상담 대본을 생성하세요');
        return;
      }
      const acts = b.careActions.filter(x => actOn[x.key]).map(x => x.title);
      const fins = finList.map(r => ({
        title: CDI().PRODUCT[r.key].title,
        type: r.type,
        org: CDI().PRODUCT[r.key].org,
        limit: CDI().PRODUCT[r.key].limit,
        rate: CDI().PRODUCT[r.key].rate,
        term: CDI().PRODUCT[r.key].term,
        reason: r.reason,
        lead: !!r.lead
      }));
      const rec = {
        id: 'rec_' + caseId + '_' + Date.now(),
        caseId: caseId,
        name: b.name,
        owner: b.owner,
        region: b.region,
        biz: b.biz,
        rm: b.rm,
        grade: b.grade,
        score: b.score,
        horizon: b.horizon,
        reasons: b.reasons.slice(),
        actions: acts,
        finance: fins,
        script: script,
        draft: draft,
        memo: '',
        status: 'ready',
        completedAt: Date.now()
      };
      CDI().addPrepRecord(rec);
      setSaved(true);
      CDI().setCase(caseId);
      setTimeout(() => showToast(b.name + ' · 상담 기록에 저장됐어요 (상담 대기)'), 750);
    };
    const goRecord = () => {
      var t = document.querySelector('[data-go="record"]');
      if (t) t.click();
    };
    const stepNow = saved ? 4 : genState === 'loading' ? 2 : genState === 'done' ? 3 : 1;
    const dupCount = CDI().getPrepRecords().filter(r => r.caseId === caseId).length;
    return /*#__PURE__*/React.createElement("div", {
      className: "page"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-steps"
    }, [['금융·케어 선택'], ['AI 대본 생성'], ['저장 → 상담 대기']].map((s, i) => {
      const n = i + 1;
      const state = n < stepNow ? 'done' : n === stepNow ? 'on' : 'wait';
      return /*#__PURE__*/React.createElement("div", {
        className: 'ix-step' + (state === 'on' ? ' on' : state === 'done' ? ' done' : ''),
        key: i
      }, /*#__PURE__*/React.createElement("span", {
        className: "ix-step-n"
      }, state === 'done' ? '✓' : n), s[0], /*#__PURE__*/React.createElement("span", {
        className: "ix-step-tag"
      }, state === 'done' ? '완료' : state === 'on' ? '진행중' : '대기'));
    })), /*#__PURE__*/React.createElement("div", {
      className: "pagehead ix-head"
    }, /*#__PURE__*/React.createElement("h1", null, "\uC0C1\uB2F4 \uC900\uBE44"), /*#__PURE__*/React.createElement("label", {
      className: "ix-switch"
    }, /*#__PURE__*/React.createElement("span", null, "\uACE0\uAC1D"), /*#__PURE__*/React.createElement("select", {
      value: caseId,
      onChange: e => setCaseId(e.target.value)
    }, CDI().list().slice().sort((x, y) => y.score - x.score).map(x => /*#__PURE__*/React.createElement("option", {
      key: x.id,
      value: x.id
    }, x.name, " \xB7 ", x.grade, " ", x.gradeMeta.label)))), /*#__PURE__*/React.createElement("p", null, "AI\uAC00 \uCD94\uCC9C\uD55C ", /*#__PURE__*/React.createElement("b", null, "\uB9DE\uCDA4 \uAE08\uC735\uC9C0\uC6D0\xB7\uC815\uBD80\uC9C0\uC6D0"), "\uC744 \uC120\uD0DD\uD558\uACE0, \uCF00\uC5B4 \uC561\uC158\uC744 \uACE0\uB978 \uB4A4 ", /*#__PURE__*/React.createElement("b", null, "AI \uC0C1\uB2F4 \uB300\uBCF8 \uC0DD\uC131"), "\uC744 \uB204\uB974\uBA74 \uB300\uBCF8\uC774 \uB9CC\uB4E4\uC5B4\uC9D1\uB2C8\uB2E4. \uC800\uC7A5\uD558\uBA74 \uC0C1\uB2F4 \uAE30\uB85D\uC5D0 \u2018\uC0C1\uB2F4 \uB300\uAE30\u2019\uB85C \uB4E4\uC5B4\uAC00\uC694.")), /*#__PURE__*/React.createElement("div", {
      className: "card ix-topbar"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-topbar-id"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-topbar-name"
    }, b.name, " ", /*#__PURE__*/React.createElement("span", {
      className: 'sigdot dot-only t-' + b.gradeMeta.tone
    }, /*#__PURE__*/React.createElement("i", null)), /*#__PURE__*/React.createElement(GbadgeI, {
      grade: b.grade
    })), /*#__PURE__*/React.createElement("div", {
      className: "ix-topbar-sub"
    }, b.owner, " \uC0AC\uC7A5\uB2D8 \xB7 ", b.region, " \xB7 ", b.biz, " \xB7 \uB2F4\uB2F9 ", b.rm)), /*#__PURE__*/React.createElement("div", {
      className: "ix-topbar-score"
    }, /*#__PURE__*/React.createElement("span", {
      className: "ix-topbar-num"
    }, b.score), /*#__PURE__*/React.createElement("span", {
      className: 'delta ' + (b.delta > 0 ? 'up' : b.delta < 0 ? 'down' : 'flat')
    }, b.delta > 0 ? '▲' : b.delta < 0 ? '▼' : '±', Math.abs(b.delta))), /*#__PURE__*/React.createElement("div", {
      className: "ix-topbar-hz"
    }, /*#__PURE__*/React.createElement("span", null, b.gradeMeta.care), /*#__PURE__*/React.createElement("b", null, "\uC608\uC0C1 \uC704\uD5D8 ", b.horizon)), /*#__PURE__*/React.createElement("ul", {
      className: "ix-topbar-reasons"
    }, b.reasons.map((r, i) => /*#__PURE__*/React.createElement("li", {
      key: i
    }, r)))), dupCount > 0 && !saved && /*#__PURE__*/React.createElement("div", {
      className: "ix-dup"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "18",
      height: "18",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M12 9v4M12 17h.01"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10.3 3.6 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z"
    })), /*#__PURE__*/React.createElement("div", {
      className: "ix-dup-t"
    }, /*#__PURE__*/React.createElement("b", null, "\uC774\uBBF8 \uC774 \uACE0\uAC1D\uC758 \uC0C1\uB2F4 \uC900\uBE44 \uAE30\uB85D\uC774 ", dupCount, "\uAC74 \uC788\uC5B4\uC694."), " \uC0C8\uB85C \uC800\uC7A5\uD558\uBA74 \uAE30\uB85D\uC774 \uD558\uB098 \uB354 \uCD94\uAC00\uB429\uB2C8\uB2E4."), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "ix-dup-btn",
      onClick: goRecord
    }, "\uC0C1\uB2F4 \uAE30\uB85D \uBCF4\uAE30 \u2192")), /*#__PURE__*/React.createElement("div", {
      className: "ix-main ix-main-full"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card ix-card ix-fin"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-h"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-t"
    }, /*#__PURE__*/React.createElement("span", {
      className: "ix-sec-step"
    }, "1"), "\uB9DE\uCDA4 \uAE08\uC735\uC9C0\uC6D0 \xB7 \uC815\uBD80\uC9C0\uC6D0 \uC81C\uC548 ", /*#__PURE__*/React.createElement("span", {
      className: "ix-rec-mk core"
    }, "\uD575\uC2EC \xB7 AI \uCD94\uCC9C")), /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-s"
    }, "\uACE0\uAC1D \uBD80\uB2F4\uC740 \uB0AE\uCD94\uACE0 \uC740\uD589\uC740 \uAC70\uB798\uB97C \uC787\uB294 \uC81C\uC548 \xB7 ", /*#__PURE__*/React.createElement("b", null, finList.length, "\uAC74"), " \uD3EC\uD568")), /*#__PURE__*/React.createElement("div", {
      className: "fincard-list"
    }, b.finance.map(rec => /*#__PURE__*/React.createElement(FinanceCard, {
      key: rec.key,
      rec: rec,
      product: CDI().PRODUCT[rec.key],
      attached: !!finOn[rec.key],
      onToggle: () => setFinOn(s => ({
        ...s,
        [rec.key]: !s[rec.key]
      }))
    }))), /*#__PURE__*/React.createElement("div", {
      className: "ix-fin-foot"
    }, /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("span", null, "\uB300\uCD9C\xB7\uC815\uBD80\uC9C0\uC6D0\xB7\uB9CC\uAE30\uC5F0\uC7A5\xB7\uC7AC\uAE30\uC9C0\uC6D0\uC744 \uBB36\uC5B4 \uC81C\uC548\uD558\uBA74, \uACE0\uAC1D\uC740 \uBD80\uB2F4\uC744 \uB35C\uACE0 \uC740\uD589\uC740 \uAD00\uACC4\uC640 \uAC70\uB798\uB97C \uC774\uC5B4\uAC11\uB2C8\uB2E4."))), /*#__PURE__*/React.createElement("div", {
      className: "card ix-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-h"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-t"
    }, /*#__PURE__*/React.createElement("span", {
      className: "ix-sec-step"
    }, "1"), "\uD568\uAED8 \uC9C4\uD589\uD560 \uCF00\uC5B4 \uC561\uC158 ", /*#__PURE__*/React.createElement("span", {
      className: "ix-rec-mk"
    }, "AI \uCD94\uCC9C")), /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-s"
    }, "\uC0C1\uB2F4\uC5D0\uC11C \uAC19\uC774 \uB2E4\uB8F0 \uAD00\uB9AC \uD589\uB3D9 \xB7 ", actCount, "\uAC74 \uC120\uD0DD")), /*#__PURE__*/React.createElement("div", {
      className: "careact-list"
    }, b.careActions.map(a => /*#__PURE__*/React.createElement(ActionItem, {
      key: a.key,
      a: a,
      on: !!actOn[a.key],
      onToggle: () => setActOn(s => ({
        ...s,
        [a.key]: !s[a.key]
      }))
    })))), /*#__PURE__*/React.createElement("div", {
      className: "card ix-card",
      "data-tour": "ix-ai"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-h"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-t"
    }, /*#__PURE__*/React.createElement("span", {
      className: "ix-sec-step"
    }, "2"), "AI \uC0C1\uB2F4 \uB300\uBCF8 \xB7 \uBB38\uAD6C"), /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-s"
    }, "\uC120\uD0DD\uD55C \uAE08\uC735\uC9C0\uC6D0\xB7\uCF00\uC5B4\uB97C \uBC18\uC601 \xB7 \uC218\uC815 \uAC00\uB2A5")), genState !== 'done' ? /*#__PURE__*/React.createElement("div", {
      className: "ix-gen"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "ix-gen-btn",
      onClick: generate,
      disabled: genState === 'loading'
    }, genState === 'loading' ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      className: "ix-spin",
      "aria-hidden": "true"
    }), "\uC0C1\uB2F4 \uB300\uBCF8 \uC0DD\uC131 \uC911\u2026") : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "16",
      height: "16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"
    })), "AI \uC0C1\uB2F4 \uB300\uBCF8 \uC0DD\uC131")), /*#__PURE__*/React.createElement("div", {
      className: "ix-gen-hint"
    }, "\uAE08\uC735\uC9C0\uC6D0 ", /*#__PURE__*/React.createElement("b", null, finList.length), "\uAC74 \xB7 \uCF00\uC5B4 \uC561\uC158 ", /*#__PURE__*/React.createElement("b", null, actCount), "\uAC74\uC744 \uBC18\uC601\uD569\uB2C8\uB2E4")) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "ix-field-l"
    }, "\uC0C1\uB2F4 \uC9C4\uD589 \uB300\uBCF8 ", /*#__PURE__*/React.createElement("span", {
      className: "ix-field-hint"
    }, "\uC9C1\uC811 \uC218\uC815\uD560 \uC218 \uC788\uC5B4\uC694")), /*#__PURE__*/React.createElement("textarea", {
      className: "ix-script ix-script-ta",
      rows: Math.min(16, script.split('\n').length + 1),
      value: script,
      onChange: e => setScript(e.target.value)
    }), /*#__PURE__*/React.createElement("div", {
      className: "ix-field-l"
    }, "\uACE0\uAC1D \uC548\uB0B4 \uBB38\uAD6C ", /*#__PURE__*/React.createElement("span", {
      className: "ix-field-hint"
    }, "\uC9C1\uC811 \uC218\uC815\uD560 \uC218 \uC788\uC5B4\uC694"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "ix-regen",
      onClick: generate
    }, "\uB2E4\uC2DC \uC0DD\uC131")), /*#__PURE__*/React.createElement("textarea", {
      className: "ix-draft",
      rows: 4,
      value: draft,
      onChange: e => setDraft(e.target.value)
    }), /*#__PURE__*/React.createElement("div", {
      className: "ix-draft-note"
    }, "\uBA54\uBAA8\uB294 \uC0C1\uB2F4\uC744 \uC9C4\uD589\uD558\uBA70 \u2018\uC0C1\uB2F4 \uAE30\uB85D\u2019\uC5D0\uC11C \uC791\uC131\uD569\uB2C8\uB2E4. \uC790\uB3D9 \uBC1C\uC1A1\uC740 \uC5C6\uC2B5\uB2C8\uB2E4."))), genState === 'done' && /*#__PURE__*/React.createElement("div", {
      className: "card ix-card ix-save ix-script-enter"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-h"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-t"
    }, /*#__PURE__*/React.createElement("span", {
      className: "ix-sec-step"
    }, "3"), "\uC800\uC7A5 \u2192 \uC0C1\uB2F4 \uB300\uAE30"), /*#__PURE__*/React.createElement("div", {
      className: "ix-sec-s"
    }, "\uC0C1\uB2F4 \uAE30\uB85D\uC5D0 \uC800\uC7A5\uB3FC \uC0C1\uB2F4\uC744 \uC9C4\uD589\uD560 \uC218 \uC788\uC5B4\uC694")), /*#__PURE__*/React.createElement("div", {
      className: "ix-pack-grid"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-pack-row prime"
    }, /*#__PURE__*/React.createElement("span", null, "\uAE08\uC735\xB7\uC815\uBD80\uC9C0\uC6D0"), /*#__PURE__*/React.createElement("b", null, finList.length, "\uAC74")), /*#__PURE__*/React.createElement("div", {
      className: "ix-pack-row"
    }, /*#__PURE__*/React.createElement("span", null, "\uCF00\uC5B4 \uC561\uC158"), /*#__PURE__*/React.createElement("b", null, actCount, "\uAC74")), /*#__PURE__*/React.createElement("div", {
      className: "ix-pack-row"
    }, /*#__PURE__*/React.createElement("span", null, "AI \uB300\uBCF8"), /*#__PURE__*/React.createElement("b", null, "\uC0DD\uC131\uB428"))), finList.length > 0 && /*#__PURE__*/React.createElement("div", {
      className: "ix-pack-chips"
    }, finList.map(r => /*#__PURE__*/React.createElement("span", {
      key: r.key,
      className: 'ix-pack-chip t-' + r.type
    }, CDI().PRODUCT[r.key].title))), saved ? /*#__PURE__*/React.createElement("div", {
      className: "ix-save-foot"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ix-approved"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "16",
      height: "16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.4",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M5 12l4 4 10-11"
    })), "\uC0C1\uB2F4 \uAE30\uB85D\uC5D0 \uC800\uC7A5\uB428 \xB7 \uC0C1\uB2F4 \uB300\uAE30"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "ix-btn primary",
      onClick: goRecord
    }, "\uC0C1\uB2F4 \uAE30\uB85D\uC5D0\uC11C \uBCF4\uAE30 \u2192")) : /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "ix-btn primary",
      onClick: save
    }, "\uC0C1\uB2F4 \uAE30\uB85D\uC5D0 \uC800\uC7A5 \xB7 \uC0C1\uB2F4 \uB300\uAE30"))), /*#__PURE__*/React.createElement("div", {
      className: 'toast' + (toast.on ? ' on' : ''),
      role: "status",
      "aria-live": "polite"
    }, toast.msg));
  }
  (function () {
    let root = null;
    function doMount(el) {
      if (!el) return;
      if (!root) root = ReactDOM.createRoot(el);
      root.render(/*#__PURE__*/React.createElement(App, null));
    }
    window.MIRIIntervention = {
      mount: doMount,
      unmount: function () {
        if (root) {
          root.unmount();
          root = null;
        }
      },
      __ready: true
    };
    var existing = document.getElementById('intervention-mount');
    if (existing && existing.parentNode) {
      var fresh = document.createElement('div');
      fresh.id = 'intervention-mount';
      fresh.className = existing.className;
      existing.parentNode.replaceChild(fresh, existing);
      doMount(fresh);
    }
  })();
})();
})(); } catch (e) { __ds_ns.__errors.push({ path: "intervention.app.js", error: String((e && e.message) || e) }); }

// prep.app.js
try { (() => {
/* MIRI 직원 데모 — 상담 준비 화면 (DS 컴포넌트 구동)
   Reuses existing prep CSS (.aibox/.qlist/.qrow/.supgrid/.supcard/.phrase…) and
   renders evidence/actions via EvidenceChip · Button. Question checklist holds
   React state. Mounted into #prep-mount by the vanilla router (staff-care pattern). */
const {
  useState: useStateP
} = React;
const P_Q = [['이번 달 가장 부담되는 결제일은 언제인가요?', '결제 집중 시점을 함께 확인합니다'], ['상환 일정 조정이 필요하신가요?', '상환일을 결제 집중 주 이후로 옮길 수 있어요'], ['운영자금이 필요한 기간은 어느 정도인가요?', '단기·일시적 자금 공백 여부를 확인합니다']];
const P_SUP = [['cash', '운영자금 상담', '결제 집중 시기의 단기 자금 공백을 메울 수 있는지 함께 확인해요.', '6월 결제 집중 · 자금 공백 6/14 예상'], ['calendar', '상환 일정 조정 검토', '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봐요.', '상환일 6/25 · 결제 집중 주와 근접'], ['doc', '소상공인 지원 프로그램', '업종·지역 기준으로 신청 가능한 정책 지원을 안내해요.', '외식업·정읍 · 신청 가능 정책 매칭']];
const P_DOCS = ['사업자등록증 사본', '최근 3개월 매출 내역', '임대차계약서 (해당 시)'];
const P_FOLLOW = [['d7', '1주 후 · 6/14'], ['d14', '2주 후 · 6/21'], ['pick', '직접 선택']];
const P_ICON = {
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 9h16M9 3v4M15 3v4"/>',
  doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 13h5M10 16h5"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
  chart: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16l3-4 3 2 4-6"/>',
  settle: '<path d="M12 3v18"/><path d="M7 7h7a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h7"/>'
};

/* ===== Data → recommendation engine =========================================
   Each borrower carries financial SIGNALS (the same data the care queue scores
   on). Rules below turn those signals into ranked support recommendations, each
   with a reason derived straight from the data — so a different customer's data
   yields different proposals. Top 3 by priority are shown. */
const BORROWER_PROFILES = [{
  id: 'park',
  name: '박진설',
  store: '정읍 한식당',
  biz: '외식업',
  region: '정읍',
  state: 'caution',
  stateLabel: '주의',
  signals: {
    cashGapDate: '6/14',
    cashGapDays: 9,
    repayDate: '6/25',
    repayNearPayPeak: true,
    salesTrendPct: -8,
    settlementDelays: 0,
    cardUtilPct: 58,
    seasonalDip: false
  },
  summary: '안정적인 거래를 이어오고 있으나, 이번 달 식자재 결제와 인건비 지급이 겠쳐 단기 현금흐름 부담이 커질 수 있습니다.'
}, {
  id: 'happy',
  name: '행복분식',
  store: '전주 덕진점',
  biz: '외식업',
  region: '전주',
  state: 'risk',
  stateLabel: '우선 개입',
  signals: {
    cashGapDate: '6/10',
    cashGapDays: 5,
    repayDate: '6/20',
    repayNearPayPeak: true,
    salesTrendPct: -19,
    settlementDelays: 2,
    cardUtilPct: 71,
    seasonalDip: false
  },
  summary: '정산 지연과 카드매출 급감이 겹쳐 이번 주 자금 공백이 임박했습니다. 먼저 연락드려 단기 자금과 입금 흐름을 같이 점검하는 게 좋겠습니다.'
}, {
  id: 'flower',
  name: '민들레꽃집',
  store: '군산 수송점',
  biz: '서비스업',
  region: '군산',
  state: 'caution',
  stateLabel: '주의',
  signals: {
    cashGapDate: null,
    cashGapDays: null,
    repayDate: '6/28',
    repayNearPayPeak: false,
    salesTrendPct: -6,
    settlementDelays: 0,
    cardUtilPct: 83,
    seasonalDip: true
  },
  summary: '계절적 매출 둔화와 카드 한도 사용률 상승이 같이 나타납니다. 당장의 자금 공백보다는 비용 구조와 한도 관리를 먼저 살펴보면 좋겠습니다.'
}];
function recommendSupports(p) {
  const s = p.signals;
  const recs = [];
  // 1) 자금 공백 — 공백일이 가까울수록 우선
  if (s.cashGapDays != null) {
    recs.push({
      key: 'cash',
      title: '운영자금 상담',
      desc: '결제 집중 시기의 단기 자금 공백을 메울 수 있는지 함께 확인해요.',
      reason: '자금 공백 ' + s.cashGapDate + ' 예상 · ' + s.cashGapDays + '일 내',
      priority: s.cashGapDays <= 7 ? 100 : 80
    });
  }
  // 2) 정산 지연
  if (s.settlementDelays > 0) {
    recs.push({
      key: 'settle',
      title: '정산 지연 점검',
      desc: '입금이 미뤄진 건을 확인하고 자금 흐름에 미치는 영향을 점검해요.',
      reason: '정산 지연 ' + s.settlementDelays + '건 · 입금 흐름 확인',
      priority: 92
    });
  }
  // 3) 상환 일정 조정
  if (s.repayNearPayPeak) {
    recs.push({
      key: 'calendar',
      title: '상환 일정 조정 검토',
      desc: '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봐요.',
      reason: '상환일 ' + s.repayDate + ' · 결제 집중 주와 근접',
      priority: 85
    });
  }
  // 4) 카드 한도 관리
  if (s.cardUtilPct >= 70) {
    recs.push({
      key: 'card',
      title: '카드 한도 · 상환 관리',
      desc: '한도 근접 상태를 확인하고 상환·한도 구조를 조정할 수 있는지 봐요.',
      reason: '카드 사용률 ' + s.cardUtilPct + '% · 한도 근접',
      priority: 78
    });
  }
  // 5) 비용 구조 · 매출 둔화
  if (s.seasonalDip || s.salesTrendPct <= -10) {
    recs.push({
      key: 'chart',
      title: '비용 구조 점검',
      desc: '고정비 비중과 매출 흐름을 같이 정리해 부담을 낮출 여지를 찾아요.',
      reason: (s.seasonalDip ? '계절 매출 둔화' : '매출 ' + s.salesTrendPct + '%') + ' · 고정비 비중 점검',
      priority: 70
    });
  }
  // 6) 정책 지원 — 항상 후보(가장 낮은 우선순위)
  recs.push({
    key: 'doc',
    title: '소상공인 지원 프로그램',
    desc: '업종·지역 기준으로 신청 가능한 정책 지원을 안내해요.',
    reason: p.biz + '·' + p.region + ' · 신청 가능 정책 매칭',
    priority: 40
  });
  recs.sort((a, b) => b.priority - a.priority);
  return recs.slice(0, 3);
}
function PIcon({
  k
}) {
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "20",
    height: "20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    dangerouslySetInnerHTML: {
      __html: P_ICON[k]
    }
  });
}
function PCheck() {
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "13",
    height: "13",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2.4",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M5 12l4 4 10-11"
  }));
}
const CASE_TO_BI = {
  park: 0,
  haeng: 1,
  happy: 1,
  min: 2
};
const STATE_TONE = {
  safe: 'var(--grade-a)',
  watch: 'var(--grade-b)',
  caution: 'var(--grade-c)',
  risk: 'var(--grade-d)'
};
function Prep() {
  const {
    EvidenceChip,
    Button
  } = window.MIRIDesignSystem_eb0ed5;
  const initialBi = CASE_TO_BI[window.MIRICareData ? window.MIRICareData.getCase() : ''] || 0;
  const [bi, setBi] = useStateP(initialBi);
  const profile = BORROWER_PROFILES[bi];
  const recs = window.MIRIRecommend ? window.MIRIRecommend.recommendFromSignals(Object.assign({
    biz: profile.biz,
    region: profile.region
  }, profile.signals)).slice(0, 3) : recommendSupports(profile);
  const [checked, setChecked] = useStateP([false, false, false]);
  const toggle = i => setChecked(c => c.map((v, j) => j === i ? !v : v));
  const [docs, setDocs] = useStateP([false, false, false]);
  const toggleDoc = i => setDocs(c => c.map((v, j) => j === i ? !v : v));
  const [followup, setFollowup] = useStateP(null);
  const go = id => {
    var b = document.querySelector('[data-go="' + id + '"]');
    if (b) b.click();
  };
  const pickBorrower = i => {
    setBi(i);
    setChecked([false, false, false]);
    setDocs([false, false, false]);
    setFollowup(null);
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "page"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pagehead"
  }, /*#__PURE__*/React.createElement("h1", null, "\uBBF8\uB9AC AI \uC0C1\uB2F4 \uC900\uBE44"), /*#__PURE__*/React.createElement("p", null, "\uACE0\uAC1D\uC758 \uCD5C\uADFC \uD750\uB984\uC744 \uBC14\uD0D5\uC73C\uB85C \uC0C1\uB2F4 \uC900\uBE44 \uB0B4\uC6A9\uC744 \uC815\uB9AC\uD588\uC2B5\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement("div", {
    className: "prep-head"
  }, /*#__PURE__*/React.createElement("div", {
    className: "prep-cust"
  }, /*#__PURE__*/React.createElement("span", {
    className: "prep-ava"
  }, profile.name.slice(0, 1)), /*#__PURE__*/React.createElement("div", {
    className: "prep-cust-id"
  }, /*#__PURE__*/React.createElement("div", {
    className: "prep-cust-n"
  }, profile.name, " \uC0AC\uC7A5\uB2D8 ", /*#__PURE__*/React.createElement("span", {
    className: "prep-grade",
    style: {
      color: STATE_TONE[profile.state]
    }
  }, /*#__PURE__*/React.createElement("i", {
    style: {
      background: STATE_TONE[profile.state]
    }
  }), profile.stateLabel)), /*#__PURE__*/React.createElement("div", {
    className: "prep-cust-s"
  }, profile.store, " \xB7 ", profile.biz, " \xB7 ", profile.region, " \xB7 \uC624\uB298 \uC0C1\uB2F4 \uC608\uC815"))), /*#__PURE__*/React.createElement("label", {
    className: "prep-switch"
  }, /*#__PURE__*/React.createElement("span", {
    className: "prep-switch-l"
  }, "\uC0C1\uB2F4 \uB300\uC0C1"), /*#__PURE__*/React.createElement("select", {
    value: bi,
    onChange: e => pickBorrower(+e.target.value)
  }, BORROWER_PROFILES.map((b, i) => /*#__PURE__*/React.createElement("option", {
    key: b.id,
    value: i
  }, b.name, " \xB7 ", b.store))))), /*#__PURE__*/React.createElement("div", {
    className: "stack",
    style: {
      gap: '22px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "prep-ai"
  }, /*#__PURE__*/React.createElement("div", {
    className: "prep-ai-top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "prep-ai-mk"
  }, "AI \uC0C1\uB2F4 \uC900\uBE44 \uC694\uC57D"), /*#__PURE__*/React.createElement("span", {
    className: "prep-ai-meta"
  }, "\uB3D9\uC758\uB41C \uC6B4\uC601\xB7\uB9E4\uCD9C \uB370\uC774\uD130 \uAE30\uC900 \xB7 \uC9C1\uC6D0 \uD655\uC778\uC6A9")), /*#__PURE__*/React.createElement("div", {
    className: "prep-ai-t"
  }, profile.summary), /*#__PURE__*/React.createElement("div", {
    className: "prep-ai-foot"
  }, /*#__PURE__*/React.createElement("span", {
    className: "pf-i"
  }, /*#__PURE__*/React.createElement("b", null, "\uADFC\uAC70"), " 6\uC6D4 \uACB0\uC81C \uC9D1\uC911\xB7\uB9E4\uCD9C \uD750\uB984"), /*#__PURE__*/React.createElement("span", {
    className: "pf-sep"
  }, "\xB7"), /*#__PURE__*/React.createElement("span", {
    className: "pf-i"
  }, /*#__PURE__*/React.createElement("b", null, "\uB3D9\uC758 \uBC94\uC704"), " \uC6B4\uC601\xB7\uB9E4\uCD9C \uBD84\uC11D"), /*#__PURE__*/React.createElement("span", {
    className: "pf-note"
  }, "\uCD5C\uC885 \uD310\uB2E8\uACFC \uC548\uB0B4\uB294 \uC9C1\uC6D0\uC774 \uC9C4\uD589\uD569\uB2C8\uB2E4"))), /*#__PURE__*/React.createElement("div", {
    className: "block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bhead"
  }, /*#__PURE__*/React.createElement("h2", null, "\uC0C1\uB2F4\uC5D0\uC11C \uD655\uC778\uD560 \uC9C8\uBB38"), /*#__PURE__*/React.createElement("span", {
    className: "hint"
  }, "\uCCB4\uD06C\uD558\uBA70 \uC0C1\uB2F4\uC744 \uC9C4\uD589\uD558\uC138\uC694")), /*#__PURE__*/React.createElement("div", {
    className: "card qlist"
  }, P_Q.map((q, i) => /*#__PURE__*/React.createElement("div", {
    className: 'qrow' + (checked[i] ? ' checked' : ''),
    key: i,
    role: "button",
    tabIndex: 0,
    "aria-pressed": checked[i],
    onClick: () => toggle(i),
    onKeyDown: e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle(i);
      }
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "qbox",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement(PCheck, null)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "qt"
  }, q[0]), /*#__PURE__*/React.createElement("div", {
    className: "qd"
  }, q[1])))))), /*#__PURE__*/React.createElement("div", {
    className: "block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bhead"
  }, /*#__PURE__*/React.createElement("h2", null, "\uC81C\uC548 \uAC00\uB2A5\uD55C \uC9C0\uC6D0 ", /*#__PURE__*/React.createElement("span", {
    className: "airec"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "11",
    height: "11",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"
  })), "\uBBF8\uB9AC \uCD94\uCC9C")), /*#__PURE__*/React.createElement("span", {
    className: "hint"
  }, profile.name, " \uC0AC\uC7A5\uB2D8 \uB370\uC774\uD130 \uAE30\uC900 \uC790\uB3D9 \uCD94\uCC9C \xB7 \uCD5C\uC885 \uD310\uB2E8\uC740 \uC9C1\uC6D0")), /*#__PURE__*/React.createElement("div", {
    className: "supgrid"
  }, recs.map((s, i) => /*#__PURE__*/React.createElement("div", {
    className: 'supcard' + (i === 0 ? ' lead' : ''),
    key: s.key
  }, /*#__PURE__*/React.createElement("div", {
    className: "sh"
  }, /*#__PURE__*/React.createElement("span", {
    className: "si"
  }, /*#__PURE__*/React.createElement(PIcon, {
    k: s.key
  })), /*#__PURE__*/React.createElement("span", {
    className: "st"
  }, s.title), i === 0 && /*#__PURE__*/React.createElement("span", {
    className: "sprio"
  }, "\uC6B0\uC120 \uC81C\uC548")), /*#__PURE__*/React.createElement("div", {
    className: "sd"
  }, s.desc), /*#__PURE__*/React.createElement("div", {
    className: "srec"
  }, /*#__PURE__*/React.createElement("span", {
    className: "srec-dot",
    "aria-hidden": "true"
  }), s.reason))))), /*#__PURE__*/React.createElement("div", {
    className: "block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bhead"
  }, /*#__PURE__*/React.createElement("h2", null, "\uC0C1\uB2F4 \uD45C\uD604 \uAC00\uC774\uB4DC"), /*#__PURE__*/React.createElement("span", {
    className: "hint"
  }, "\uACE0\uAC1D\uC774 \uD3C9\uAC00\uBC1B\uB294 \uB290\uB08C\uC774 \uB4E4\uC9C0 \uC54A\uB3C4\uB85D")), /*#__PURE__*/React.createElement("div", {
    className: "card phrase"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pcol avoid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ph"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "16",
    height: "16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.9",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 8v8M8 12h8"
  })), "\uC774\uB807\uAC8C\uB294 \uD53C\uD574\uC694"), /*#__PURE__*/React.createElement("div", {
    className: "prow"
  }, "\"\uC704\uD5D8\uD569\uB2C8\uB2E4\""), /*#__PURE__*/React.createElement("div", {
    className: "prow"
  }, "\"\uC2E0\uC6A9\uC5D0 \uBB38\uC81C\uAC00 \uC788\uC2B5\uB2C8\uB2E4\"")), /*#__PURE__*/React.createElement("div", {
    className: "pcol prefer"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ph"
  }, /*#__PURE__*/React.createElement(PCheck, null), "\uC774\uB807\uAC8C \uB9D0\uD574\uC694"), /*#__PURE__*/React.createElement("div", {
    className: "prow"
  }, "\"\uD568\uAED8 \uC810\uAC80\uD574\uBCF4\uACA0\uC2B5\uB2C8\uB2E4\""), /*#__PURE__*/React.createElement("div", {
    className: "prow"
  }, "\"\uD604\uAE08\uD750\uB984 \uBD80\uB2F4\uC744 \uC904\uC77C \uBC29\uBC95\uC744 \uCC3E\uC544\uBCF4\uACA0\uC2B5\uB2C8\uB2E4\"")))), /*#__PURE__*/React.createElement("div", {
    className: "block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bhead"
  }, /*#__PURE__*/React.createElement("h2", null, "\uC0C1\uB2F4 \uD6C4 \uD560 \uC77C"), /*#__PURE__*/React.createElement("span", {
    className: "hint"
  }, "\uC0C1\uB2F4\uC744 \uB9C8\uCE58\uBA70 \uD568\uAED8 \uC815\uD574\uC694")), /*#__PURE__*/React.createElement("div", {
    className: "card afterwrap"
  }, /*#__PURE__*/React.createElement("div", {
    className: "aftersec"
  }, /*#__PURE__*/React.createElement("div", {
    className: "afterlbl"
  }, "\uD6C4\uC18D \uC5F0\uB77D \uC77C\uC815"), /*#__PURE__*/React.createElement("div", {
    className: "chiprow"
  }, P_FOLLOW.map(o => /*#__PURE__*/React.createElement("button", {
    key: o[0],
    type: "button",
    className: 'datechip' + (followup === o[0] ? ' on' : ''),
    "aria-pressed": followup === o[0],
    onClick: () => setFollowup(o[0])
  }, o[1])))), /*#__PURE__*/React.createElement("div", {
    className: "aftersec"
  }, /*#__PURE__*/React.createElement("div", {
    className: "afterlbl"
  }, "\uD544\uC694 \uC11C\uB958 \uCCB4\uD06C\uB9AC\uC2A4\uD2B8 ", /*#__PURE__*/React.createElement("span", {
    className: "aftercount"
  }, docs.filter(Boolean).length, "/", P_DOCS.length)), /*#__PURE__*/React.createElement("div", {
    className: "doclist"
  }, P_DOCS.map((d, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    type: "button",
    className: 'docrow' + (docs[i] ? ' on' : ''),
    "aria-pressed": docs[i],
    onClick: () => toggleDoc(i)
  }, /*#__PURE__*/React.createElement("span", {
    className: "docbox",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement(PCheck, null)), /*#__PURE__*/React.createElement("span", {
    className: "doct"
  }, d))))))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'flex-end',
      gap: '12px'
    }
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    size: "md",
    onClick: () => go('care')
  }, "\uCF00\uC5B4 \uD648\uC73C\uB85C"), /*#__PURE__*/React.createElement(Button, {
    variant: "dashboard",
    size: "md",
    onClick: () => {
      var t = document.querySelector('[data-ctab="record"]');
      if (t) t.click();
    }
  }, "\uC0C1\uB2F4 \uC644\uB8CC \xB7 \uAE30\uB85D \uB0A8\uAE30\uAE30 \u2192"))));
}

/* Mount into #prep-mount when 상담 준비 is active (staff-care swap-fresh pattern). */
(function () {
  let root = null;
  function doMount(el) {
    if (!el) return;
    if (!root) root = ReactDOM.createRoot(el);
    root.render(/*#__PURE__*/React.createElement(Prep, null));
  }
  window.MIRIPrep = {
    mount: doMount,
    unmount: function () {
      if (root) {
        root.unmount();
        root = null;
      }
    },
    __ready: true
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
})(); } catch (e) { __ds_ns.__errors.push({ path: "prep.app.js", error: String((e && e.message) || e) }); }

// recommend.js
try { (() => {
/* MIRI — shared data→recommendation engine (plain script, no JSX).
   Exposed as window.MIRIRecommend so the care / report / prep React islands all
   show the SAME recommendations for a given borrower. Signals are the same kind
   of data the care queue scores on; rules turn them into ranked support
   recommendations, each with a reason derived straight from the data. */
(function () {
  // Per-borrower financial signals, keyed by the care-queue id.
  var SIGNALS = {
    park: {
      biz: '외식업',
      region: '정읍',
      cashGapDate: '6/14',
      cashGapDays: 9,
      repayDate: '6/25',
      repayNearPayPeak: true,
      salesTrendPct: -8,
      settlementDelays: 0,
      cardUtilPct: 58,
      seasonalDip: false
    },
    haeng: {
      biz: '외식업',
      region: '전주',
      cashGapDate: '6/10',
      cashGapDays: 5,
      repayDate: '6/20',
      repayNearPayPeak: true,
      salesTrendPct: -16,
      settlementDelays: 2,
      cardUtilPct: 71,
      seasonalDip: false
    },
    min: {
      biz: '서비스업',
      region: '군산',
      cashGapDate: null,
      cashGapDays: null,
      repayDate: '6/28',
      repayNearPayPeak: false,
      salesTrendPct: -7,
      settlementDelays: 0,
      cardUtilPct: 83,
      seasonalDip: true
    },
    woori: {
      biz: '소매업',
      region: '익산',
      cashGapDate: null,
      cashGapDays: null,
      repayDate: '6/30',
      repayNearPayPeak: false,
      salesTrendPct: -4,
      settlementDelays: 0,
      cardUtilPct: 49,
      seasonalDip: false
    },
    jang: {
      biz: '외식업',
      region: '전주',
      cashGapDate: null,
      cashGapDays: null,
      repayDate: '7/05',
      repayNearPayPeak: false,
      salesTrendPct: 2,
      settlementDelays: 0,
      cardUtilPct: 52,
      seasonalDip: false,
      leaseRenewal: true
    },
    seo: {
      biz: '외식업',
      region: '익산',
      cashGapDate: null,
      cashGapDays: null,
      repayDate: '7/02',
      repayNearPayPeak: false,
      salesTrendPct: -3,
      settlementDelays: 0,
      cardUtilPct: 60,
      seasonalDip: false,
      newStore: true
    },
    kim: {
      biz: '외식업',
      region: '정읍',
      cashGapDate: null,
      cashGapDays: null,
      repayDate: '7/10',
      repayNearPayPeak: false,
      salesTrendPct: 2,
      settlementDelays: 0,
      cardUtilPct: 38,
      seasonalDip: false
    },
    han: {
      biz: '서비스업',
      region: '정읍',
      cashGapDate: null,
      cashGapDays: null,
      repayDate: '7/12',
      repayNearPayPeak: false,
      salesTrendPct: 1,
      settlementDelays: 0,
      cardUtilPct: 35,
      seasonalDip: false
    }
  };
  function recommend(s) {
    if (!s) return [];
    var recs = [];
    if (s.cashGapDays != null) {
      recs.push({
        key: 'cash',
        title: '운영자금 상담',
        desc: '결제 집중 시기의 단기 자금 공백을 메울 수 있는지 함께 확인해요.',
        reason: '자금 공백 ' + s.cashGapDate + ' 예상 · ' + s.cashGapDays + '일 내',
        priority: s.cashGapDays <= 7 ? 100 : 80
      });
    }
    if (s.settlementDelays > 0) {
      recs.push({
        key: 'settle',
        title: '정산 지연 점검',
        desc: '입금이 미뤄진 건을 확인하고 자금 흐름에 미치는 영향을 점검해요.',
        reason: '정산 지연 ' + s.settlementDelays + '건 · 입금 흐름 확인',
        priority: 92
      });
    }
    if (s.repayNearPayPeak) {
      recs.push({
        key: 'calendar',
        title: '상환 일정 조정 검토',
        desc: '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봐요.',
        reason: '상환일 ' + s.repayDate + ' · 결제 집중 주와 근접',
        priority: 85
      });
    }
    if (s.cardUtilPct >= 70) {
      recs.push({
        key: 'card',
        title: '카드 한도 · 상환 관리',
        desc: '한도 근접 상태를 확인하고 상환·한도 구조를 조정할 수 있는지 봐요.',
        reason: '카드 사용률 ' + s.cardUtilPct + '% · 한도 근접',
        priority: 78
      });
    }
    if (s.leaseRenewal) {
      recs.push({
        key: 'chart',
        title: '비용 구조 점검',
        desc: '임대 갱신 시점을 앞두고 고정비 부담 변화를 같이 정리해요.',
        reason: '임대 갱신 임박 · 고정비 비중 점검',
        priority: 74
      });
    }
    if (s.seasonalDip || s.salesTrendPct <= -10) {
      recs.push({
        key: 'chart',
        title: '비용 구조 점검',
        desc: '고정비 비중과 매출 흐름을 같이 정리해 부담을 낮출 여지를 찾아요.',
        reason: (s.seasonalDip ? '계절 매출 둔화' : '매출 ' + s.salesTrendPct + '%') + ' · 고정비 비중 점검',
        priority: 70
      });
    }
    if (s.newStore) {
      recs.push({
        key: 'chart',
        title: '매출 변동성 점검',
        desc: '개업 초기 매출 변동을 함께 보고 안정적인 운영 흐름을 잡아요.',
        reason: '신규 개업 · 매출 변동성 관찰',
        priority: 68
      });
    }
    recs.push({
      key: 'doc',
      title: '소상공인 지원 프로그램',
      desc: '업종·지역 기준으로 신청 가능한 정책 지원을 안내해요.',
      reason: s.biz + '·' + s.region + ' · 신청 가능 정책 매칭',
      priority: 40
    });
    // de-dup by title (keep highest priority), then sort
    var seen = {},
      out = [];
    recs.sort(function (a, b) {
      return b.priority - a.priority;
    });
    recs.forEach(function (r) {
      if (!seen[r.title]) {
        seen[r.title] = 1;
        out.push(r);
      }
    });
    return out;
  }
  window.MIRIRecommend = {
    signalsFor: function (id) {
      return SIGNALS[id] || null;
    },
    recommend: function (id) {
      return recommend(SIGNALS[id]);
    },
    recommendFromSignals: recommend
  };
})();
})(); } catch (e) { __ds_ns.__errors.push({ path: "recommend.js", error: String((e && e.message) || e) }); }

// record.app.js
try { (() => {
/* MIRI 상담 기록 — 상담 준비에서 저장한 건의 목록(축소 가능) + 상세
   왼쪽: 준비 완료 고객 리스트(접으면 이름·상태만). 클릭하면 오른쪽에 준비된
   금융지원·정부지원(핵심) · 상담 대본 · 케어 · 메모가 펼쳐진다. 상담을 진행하며
   메모하고 '상담 완료'로 종결. (window.MIRIRecord) */
(function () {
  const {
    useState: useStateRec,
    useMemo: useMemoRec
  } = React;
  const CDR = () => window.MIRICareData;
  const TYPE_LABEL = {
    loan: '대출',
    gov: '정부지원',
    extend: '만기연장',
    restart: '재기지원'
  };
  function GbadgeR({
    grade
  }) {
    const m = CDR().GRADE_META[grade];
    return /*#__PURE__*/React.createElement("span", {
      className: 'gbadge g-' + m.tone
    }, /*#__PURE__*/React.createElement("span", {
      className: "gb-l"
    }, grade), /*#__PURE__*/React.createElement("span", {
      className: "gb-t"
    }, m.label));
  }
  function SignalR({
    grade,
    dotOnly
  }) {
    const m = CDR().GRADE_META[grade];
    return /*#__PURE__*/React.createElement("span", {
      className: 'sigdot t-' + m.tone + (dotOnly ? ' dot-only' : ''),
      title: grade + ' ' + m.label
    }, /*#__PURE__*/React.createElement("i", null), !dotOnly && m.label);
  }
  function RcCheck({
    s = 13
  }) {
    return /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: s,
      height: s,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.6",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M5 12l4 4 10-11"
    }));
  }
  function relTime(ts) {
    const d = Date.now() - ts,
      m = Math.floor(d / 60000);
    if (m < 1) return '방금 전';
    if (m < 60) return m + '분 전';
    const dt = new Date(ts),
      hh = String(dt.getHours()).padStart(2, '0'),
      mm = String(dt.getMinutes()).padStart(2, '0');
    const sameDay = new Date().toDateString() === dt.toDateString();
    return (sameDay ? '오늘' : dt.getMonth() + 1 + '.' + dt.getDate()) + ' ' + hh + ':' + mm;
  }
  function FinanceLine({
    f
  }) {
    if (typeof f === 'string') return /*#__PURE__*/React.createElement("div", {
      className: "rec-finchip"
    }, f);
    return /*#__PURE__*/React.createElement("div", {
      className: 'rec-fincard t-' + f.type
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-fincard-head"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-fincard-tags"
    }, /*#__PURE__*/React.createElement("span", {
      className: 'rec-fintag t-' + f.type
    }, TYPE_LABEL[f.type] || '지원'), f.lead && /*#__PURE__*/React.createElement("span", {
      className: "rec-finlead"
    }, "\uC6B0\uC120 \uCD94\uCC9C")), /*#__PURE__*/React.createElement("div", {
      className: "rec-fincard-tt"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-fincard-title"
    }, f.title), f.org && /*#__PURE__*/React.createElement("div", {
      className: "rec-fincard-org"
    }, f.org))), (f.limit || f.rate || f.term) && /*#__PURE__*/React.createElement("div", {
      className: "rec-finspecs"
    }, f.limit && /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "\uD55C\uB3C4"), f.limit), f.rate && /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "\uAE08\uB9AC"), f.rate), f.term && /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "\uAE30\uAC04"), f.term)), f.reason && /*#__PURE__*/React.createElement("div", {
      className: "rec-finwhy"
    }, /*#__PURE__*/React.createElement("b", null, "\uADFC\uAC70"), " ", f.reason));
  }
  function Detail({
    rec,
    onMemo,
    onDone,
    onBack
  }) {
    const [memo, setMemo] = useStateRec(rec.memo || '');
    const [confirm, setConfirm] = useStateRec(false);
    React.useEffect(() => {
      setMemo(rec.memo || '');
      setConfirm(false);
    }, [rec.id]);
    const saveMemo = v => {
      setMemo(v);
      onMemo(rec.id, v);
    };
    const done = rec.status === 'done';
    return /*#__PURE__*/React.createElement("div", {
      className: "rec-detail"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card rec-dhead"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-dhead-main"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-dhead-name"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-dhead-nm"
    }, rec.name), /*#__PURE__*/React.createElement(SignalR, {
      grade: rec.grade
    }), done ? /*#__PURE__*/React.createElement("span", {
      className: "rec-donechip"
    }, /*#__PURE__*/React.createElement(RcCheck, {
      s: 12
    }), "\uC0C1\uB2F4 \uC644\uB8CC") : /*#__PURE__*/React.createElement("span", {
      className: "rec-waitchip"
    }, "\uC0C1\uB2F4 \uB300\uAE30")), /*#__PURE__*/React.createElement("div", {
      className: "rec-dhead-sub"
    }, rec.owner, " \uC0AC\uC7A5\uB2D8 \xB7 ", rec.region, " \xB7 ", rec.biz, " \xB7 \uB2F4\uB2F9 ", rec.rm)), /*#__PURE__*/React.createElement("div", {
      className: "rec-dhead-meta"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-dhead-when"
    }, relTime(rec.completedAt), " \uC900\uBE44"), /*#__PURE__*/React.createElement("span", {
      className: "rec-dhead-score"
    }, "\uC704\uD5D8 ", rec.score, rec.horizon ? ' · ' + rec.horizon : ''))), /*#__PURE__*/React.createElement("div", {
      className: "card rec-fin-sec"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-fin-h"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-fin-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-fin-star"
    }, "\u2605"), "\uB9DE\uCDA4 \uAE08\uC735\uC9C0\uC6D0 \xB7 \uC815\uBD80\uC9C0\uC6D0"), /*#__PURE__*/React.createElement("span", {
      className: "rec-fin-cnt"
    }, rec.finance.length, "\uAC74 \xB7 \uC0C1\uB2F4\uC5D0\uC11C \uC548\uB0B4")), rec.finance.length ? /*#__PURE__*/React.createElement("div", {
      className: "rec-finlist"
    }, rec.finance.map((f, i) => /*#__PURE__*/React.createElement(FinanceLine, {
      key: i,
      f: f
    }))) : /*#__PURE__*/React.createElement("div", {
      className: "rec-empty-s"
    }, "\uD3EC\uD568\uB41C \uAE08\uC735\uC9C0\uC6D0\uC774 \uC5C6\uC2B5\uB2C8\uB2E4."), /*#__PURE__*/React.createElement("div", {
      className: "rec-fin-foot"
    }, /*#__PURE__*/React.createElement("i", null), "\uACE0\uAC1D \uBD80\uB2F4\uC740 \uB0AE\uCD94\uACE0 \uC740\uD589\uC740 \uAC70\uB798\uB97C \uC787\uB294 \uC81C\uC548\uC785\uB2C8\uB2E4. \uC2E4\uD589\uC740 \uC0C1\uB2F4\uC5D0\uC11C \uC9C1\uC6D0\uC774 \uC9C1\uC811 \uC9C4\uD589\uD569\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement("div", {
      className: "rec-dcols"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-dcol"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card rec-sec"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-sec-h"
    }, "\uC0C1\uB2F4 \uB300\uBCF8 ", /*#__PURE__*/React.createElement("span", {
      className: "rec-sec-s"
    }, "\uC900\uBE44 \uB2E8\uACC4 \uC0DD\uC131")), /*#__PURE__*/React.createElement("pre", {
      className: "rec-script"
    }, rec.script)), /*#__PURE__*/React.createElement("div", {
      className: "card rec-sec"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-sec-h"
    }, "\uACE0\uAC1D \uC548\uB0B4 \uBB38\uAD6C \uCD08\uC548"), /*#__PURE__*/React.createElement("div", {
      className: "rec-draft"
    }, rec.draft), /*#__PURE__*/React.createElement("div", {
      className: "rec-draft-note"
    }, /*#__PURE__*/React.createElement("i", null), "\uC790\uB3D9 \uBC1C\uC1A1\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC9C1\uC6D0\uC774 \uAC80\uD1A0 \uD6C4 \uC9C1\uC811 \uBCF4\uB0C5\uB2C8\uB2E4."))), /*#__PURE__*/React.createElement("div", {
      className: "rec-dcol"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card rec-sec"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-sec-h"
    }, "\uD568\uAED8 \uC9C4\uD589\uD560 \uCF00\uC5B4 \uC561\uC158 ", /*#__PURE__*/React.createElement("span", {
      className: "rec-sec-s"
    }, rec.actions.length, "\uAC74")), /*#__PURE__*/React.createElement("div", {
      className: "rec-chklist"
    }, rec.actions.length ? rec.actions.map((a, i) => /*#__PURE__*/React.createElement("div", {
      className: "rec-chk",
      key: i
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-chk-i"
    }, /*#__PURE__*/React.createElement(RcCheck, {
      s: 12
    })), /*#__PURE__*/React.createElement("span", null, a))) : /*#__PURE__*/React.createElement("div", {
      className: "rec-empty-s"
    }, "\uC120\uD0DD\uB41C \uCF00\uC5B4 \uC561\uC158 \uC5C6\uC74C"))), /*#__PURE__*/React.createElement("div", {
      className: "rec-finish"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card rec-sec rec-memo"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-sec-h"
    }, "\uC0C1\uB2F4 \uBA54\uBAA8 ", /*#__PURE__*/React.createElement("span", {
      className: "rec-sec-s"
    }, "\uC0C1\uB2F4 \uC911 \uC9C1\uC811 \uC791\uC131")), /*#__PURE__*/React.createElement("textarea", {
      className: "rec-memo-input",
      value: memo,
      rows: 8,
      disabled: done,
      placeholder: "\uC0C1\uB2F4\uD558\uBA74\uC11C \uBA54\uBAA8\uD558\uC138\uC694. \uACE0\uAC1D \uBC18\uC751\xB7\uD569\uC758 \uC0AC\uD56D\xB7\uB2E4\uC74C \uC57D\uC18D \uB4F1.",
      onChange: e => saveMemo(e.target.value)
    }), /*#__PURE__*/React.createElement("div", {
      className: "rec-memo-foot"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-memo-dot"
    }), done ? '종결된 상담입니다' : '입력 즉시 기록에 저장돼요', " \xB7 ", memo.length, "\uC790")), done ? /*#__PURE__*/React.createElement("div", {
      className: "rec-done-banner"
    }, /*#__PURE__*/React.createElement(RcCheck, {
      s: 15
    }), "\uC0C1\uB2F4 \uC644\uB8CC\uB85C \uC885\uACB0\uB428 \xB7 ", rec.rm) : confirm ? /*#__PURE__*/React.createElement("div", {
      className: "card rec-confirm"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-confirm-t"
    }, "\uC774 \uC0C1\uB2F4\uC744 ", /*#__PURE__*/React.createElement("b", null, "\uC644\uB8CC"), "\uB85C \uC885\uACB0\uD560\uAE4C\uC694?"), /*#__PURE__*/React.createElement("div", {
      className: "rec-confirm-s"
    }, "\uBA54\uBAA8\uC640 \uD568\uAED8 \uAE30\uB85D\uC5D0 \uC800\uC7A5\uB429\uB2C8\uB2E4."), /*#__PURE__*/React.createElement("div", {
      className: "rec-confirm-actions"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "rec-btn sec",
      onClick: () => setConfirm(false)
    }, "\uCDE8\uC18C"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "rec-btn primary",
      onClick: () => onDone(rec.id, memo)
    }, "\uC0C1\uB2F4 \uC644\uB8CC \uCC98\uB9AC"))) : /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "rec-btn primary lg",
      onClick: () => setConfirm(true)
    }, "\uC0C1\uB2F4 \uC644\uB8CC \uCC98\uB9AC")))));
  }
  function App() {
    const [records, setRecords] = useStateRec(() => CDR().getPrepRecords());
    const [selId, setSelId] = useStateRec(() => {
      const r = CDR().getPrepRecords();
      return r.length ? r[0].id : null;
    });
    const [compact, setCompact] = useStateRec(false);
    const refresh = () => setRecords(CDR().getPrepRecords());
    const sel = useMemoRec(() => records.find(r => r.id === selId) || null, [records, selId]);
    const onMemo = (id, v) => {
      CDR().updatePrepRecord(id, {
        memo: v
      });
    };
    const onDone = (id, v) => {
      CDR().updatePrepRecord(id, {
        memo: v,
        status: 'done'
      });
      refresh();
    };
    const readyCount = records.filter(r => r.status !== 'done').length;
    const doneCount = records.length - readyCount;
    return /*#__PURE__*/React.createElement("div", {
      className: "page"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pagehead"
    }, /*#__PURE__*/React.createElement("h1", null, "\uC0C1\uB2F4 \uAE30\uB85D"), /*#__PURE__*/React.createElement("p", null, "\uC0C1\uB2F4 \uC900\uBE44\uC5D0\uC11C \uC800\uC7A5\uD55C \uAC74\uC774 \uC5EC\uAE30\uC5D0 \uC313\uC785\uB2C8\uB2E4. \uACE0\uAC1D\uC744 \uC120\uD0DD\uD558\uBA74 \uC900\uBE44\uB41C \uAE08\uC735\uC9C0\uC6D0\xB7\uB300\uBCF8\uC744 \uBCF4\uBA70 \uC0C1\uB2F4\uC744 \uC9C4\uD589\uD558\uACE0 \uBA54\uBAA8\uB97C \uB0A8\uAE30\uC138\uC694.")), records.length === 0 ? /*#__PURE__*/React.createElement("div", {
      className: "card rec-empty"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-empty-ico"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "30",
      height: "30",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.7",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M5 4h11l3 3v13H5z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M9 9h7M9 13h7M9 17h4"
    }))), /*#__PURE__*/React.createElement("div", {
      className: "rec-empty-t"
    }, "\uC544\uC9C1 \uC800\uC7A5\uD55C \uC0C1\uB2F4 \uC900\uBE44\uAC00 \uC5C6\uC5B4\uC694"), /*#__PURE__*/React.createElement("div", {
      className: "rec-empty-d"
    }, "\u2018\uC0C1\uB2F4 \uC900\uBE44\u2019\uC5D0\uC11C \uAE08\uC735\uC9C0\uC6D0\xB7\uCF00\uC5B4\uB97C \uACE0\uB974\uACE0 AI \uB300\uBCF8\uC744 \uC0DD\uC131\uD574 \uC800\uC7A5\uD558\uBA74 \uC5EC\uAE30\uC5D0 \u2018\uC0C1\uB2F4 \uB300\uAE30\u2019\uB85C \uC313\uC785\uB2C8\uB2E4."), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "rec-btn primary",
      onClick: () => {
        var b = document.querySelector('[data-go="prep"]');
        if (b) b.click();
      }
    }, "\uC0C1\uB2F4 \uC900\uBE44\uB85C \uAC00\uAE30 \u2192")) : /*#__PURE__*/React.createElement("div", {
      className: 'rec-grid' + (compact ? ' compact' : '')
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-side"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-side-h"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-side-title"
    }, "\uACE0\uAC1D \uB9AC\uC2A4\uD2B8 ", /*#__PURE__*/React.createElement("em", null, readyCount, "\uAC74 \uB300\uAE30", doneCount ? ' · 완료 ' + doneCount : '')), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "rec-collapse",
      onClick: () => setCompact(c => !c),
      "aria-label": compact ? '목록 펼치기' : '목록 접기',
      title: compact ? '펼치기' : '접기'
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "15",
      height: "15",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.2",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, compact ? /*#__PURE__*/React.createElement("path", {
      d: "M9 6l6 6-6 6"
    }) : /*#__PURE__*/React.createElement("path", {
      d: "M15 6l-6 6 6 6"
    })))), /*#__PURE__*/React.createElement("div", {
      className: "rec-list"
    }, records.map(r => /*#__PURE__*/React.createElement("button", {
      type: "button",
      key: r.id,
      className: 'rec-item' + (selId === r.id ? ' on' : '') + (r.status === 'done' ? ' done' : ''),
      onClick: () => setSelId(r.id)
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-item-top"
    }, /*#__PURE__*/React.createElement(SignalR, {
      grade: r.grade,
      dotOnly: true
    }), /*#__PURE__*/React.createElement("span", {
      className: "rec-item-name"
    }, r.name)), /*#__PURE__*/React.createElement("span", {
      className: 'rec-item-status' + (r.status === 'done' ? ' done' : '')
    }, r.status === 'done' ? '상담 완료' : '상담 대기'), /*#__PURE__*/React.createElement("span", {
      className: "rec-item-sub"
    }, r.owner, " \uC0AC\uC7A5\uB2D8 \xB7 ", r.region, " \xB7 ", r.biz), /*#__PURE__*/React.createElement("span", {
      className: "rec-item-foot"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rec-item-tags"
    }, "\uAE08\uC735 ", r.finance.length, " \xB7 \uCF00\uC5B4 ", r.actions.length), /*#__PURE__*/React.createElement("span", {
      className: "rec-item-when"
    }, relTime(r.completedAt))))))), sel ? /*#__PURE__*/React.createElement(Detail, {
      rec: sel,
      onMemo: onMemo,
      onDone: onDone,
      onBack: () => setCompact(true)
    }) : /*#__PURE__*/React.createElement("div", {
      className: "card rec-pick"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rec-pick-t"
    }, "\uACE0\uAC1D\uC744 \uC120\uD0DD\uD558\uC138\uC694"), /*#__PURE__*/React.createElement("div", {
      className: "rec-pick-d"
    }, "\uC67C\uCABD \uBAA9\uB85D\uC5D0\uC11C \uC0C1\uB2F4 \uC900\uBE44 \uAC74\uC744 \uC120\uD0DD\uD558\uBA74 \uC900\uBE44\uB41C \uAE08\uC735\uC9C0\uC6D0\xB7\uB300\uBCF8\xB7\uBA54\uBAA8 \uD654\uBA74\uC774 \uC5F4\uB9BD\uB2C8\uB2E4."))));
  }
  (function () {
    let root = null;
    function doMount(el) {
      if (!el) return;
      if (!root) root = ReactDOM.createRoot(el);
      root.render(/*#__PURE__*/React.createElement(App, null));
    }
    window.MIRIRecord = {
      mount: doMount,
      unmount: function () {
        if (root) {
          root.unmount();
          root = null;
        }
      },
      __ready: true
    };
    var existing = document.getElementById('record-mount');
    if (existing && existing.parentNode) {
      var fresh = document.createElement('div');
      fresh.id = 'record-mount';
      fresh.className = existing.className;
      existing.parentNode.replaceChild(fresh, existing);
      doMount(fresh);
    }
  })();
})();
})(); } catch (e) { __ds_ns.__errors.push({ path: "record.app.js", error: String((e && e.message) || e) }); }

// region-maps.js
try { (() => {
/* ── 지역 지도 데이터 (전북 · 광주 · 전남) ─────────────────
   실제 행정경계(통계청 2013 시군구 단순화 GeoJSON) · 등적투영 + bbox 중앙정렬.
   전남은 원거리 섬 군(신안·진도·완도)을 제외해 본토 중심을 맞춤.   */
window.MIRI_REGION_MAPS = {
  JB: {
    code: 'JB',
    label: '전북',
    full: '전라북도',
    districts: [{
      name: '부안',
      cx: 58,
      cy: 162,
      rings: ['82.7,142.8 85.8,143.8 95,157.3 92.6,161.6 81.6,160.4 80.3,165.3 76.2,164.8 72.5,170.3 71.4,178.4 71.8,187.4 62,187.8 61.9,185.6 54.9,182.5 51.1,184.5 42.9,183.3 36.1,183.8 33.6,185.9 26.4,184.3 21.6,179.9 21.1,172.7 24.9,167.5 28.1,167.1 34.5,159.8 41.9,157.9 48.1,152 53,145.1 52.2,135.3 56.2,133.2 67.3,132.7 77.8,136.2']
    }, {
      name: '고창',
      cx: 51,
      cy: 217,
      rings: ['81.8,212.7 76.9,217.1 77.7,223.7 73.3,230.5 73.6,234.9 68.4,237.7 67.3,241.4 60.9,240.9 56.6,248.6 52.6,248.2 48.5,244.8 44,247.5 46.1,252.1 38.1,250.1 34.2,251.6 31.6,247.1 32,241.3 24.4,232.7 25.8,226.5 23.8,223.4 17.7,222 14,220 16.6,216.3 24.7,200.4 31.8,197 36.3,198.4 40.3,195.1 48.3,194.8 51.1,188.2 78.5,187.3 79.6,197.2 82.1,199.4 80.3,206.9']
    }, {
      name: '순창',
      cx: 144,
      cy: 221,
      rings: ['187.6,210.5 188.7,213.2 184.7,222 180.5,224.2 178,222.7 175.3,229.4 171.4,229.4 167.2,238.7 163.4,244.6 159.9,245.6 149.5,253.5 145.8,253 138.9,249.3 140.6,237.4 132.7,231.7 134.9,229.5 136.3,221.6 134.1,220.5 133.6,213.4 129.2,215.2 120.8,222.6 122.2,228.4 119.5,230.5 113.4,230.4 110.8,228.7 107.3,223.7 107.8,219.3 100.8,214.4 99.4,209.8 103.3,209.1 109.6,210.7 114,209.5 112.6,200.6 122.6,191.6 125.2,196.1 129.7,194.1 132.3,197.4 144,203.1 151.8,204.3 155.2,214.3 161.7,213.7 161.7,211.2 167,207.5 172.2,211.3 174.9,208.8 180.9,211.4']
    }, {
      name: '임실',
      cx: 173,
      cy: 181,
      rings: ['180.1,137.9 181.2,144 184.6,152.6 184.4,158.7 189.8,162.8 190.5,165.7 200.7,165.4 212,172.1 212.7,175.6 210.7,177.4 203.2,177.1 200.6,179.1 201.3,186.8 194.2,198.8 196.7,202.1 196.2,205.7 188,206.5 187.6,210.5 180.9,211.4 174.9,208.8 172.2,211.3 167,207.5 161.7,211.2 161.7,213.7 155.2,214.3 151.8,204.3 144,203.1 143.8,200.3 149.5,195.7 143.9,193.2 145,188.9 143,184.7 147.3,182.2 145.2,175.7 147.7,176.2 153.4,169.6 151.7,167.1 151.4,159.3 154.1,156.8 154,152.4 158.2,151 161.8,147.5 177.9,158.4 176.4,151.2 177.3,148.8 175.4,142.2']
    }, {
      name: '장수',
      cx: 234,
      cy: 167,
      rings: ['264.8,135.5 257.2,142.6 257.2,154.3 254,157.2 252.8,164 249.1,170.7 250.6,176.5 247.5,179.2 247.2,184.6 244.1,187.2 242.2,191.9 239.9,193.9 238.9,199 241.2,204.6 237.9,207.9 236.9,212 233.8,212.7 227.9,202.9 218.9,193.9 216,195.2 210.8,192.9 201.2,193.4 198.4,191 201.3,186.8 200.6,179.1 203.2,177.1 210.7,177.4 212.7,175.6 216.2,176.4 221,166.6 217.5,163.2 220.6,152.6 224.4,147.8 229.8,143.8 227.7,138.5 229.8,129.8 241,134.1 245.6,129.7 249,123 251,129.1 259.2,130.2']
    }, {
      name: '무주',
      cx: 267,
      cy: 99,
      rings: ['299.8,78.9 299.5,85.1 303.3,87.9 306,98.5 300.8,101.8 301.9,104.9 294.7,111 286.3,119.7 282.2,120.1 279.1,123.2 273.8,122.2 268.7,133.2 264.8,135.5 259.2,130.2 251,129.1 248.3,118.2 240.1,113.4 241.7,107.7 234.9,100.5 236.1,97.2 230.2,87.8 233.3,81.5 232.8,76.3 243.4,78.3 248.7,82.5 251.2,74.5 249.9,68.2 252.5,67.8 255.8,70.7 256.8,74.8 261.8,69.4 264.2,70.7 266,76.3 271,76.5 282.2,80.9 284.7,77.9 295.1,74.9']
    }, {
      name: '진안',
      cx: 212,
      cy: 126,
      rings: ['230.2,87.8 236.1,97.2 234.9,100.5 241.7,107.7 240.1,113.4 248.3,118.2 249,123 245.6,129.7 241,134.1 229.8,129.8 227.7,138.5 229.8,143.8 224.4,147.8 220.6,152.6 217.5,163.2 221,166.6 216.2,176.4 212.7,175.6 212,172.1 200.7,165.4 190.5,165.7 189.8,162.8 184.4,158.7 184.6,152.6 181.2,144 180.1,137.9 180.7,135.3 186.5,132.4 185.4,128.3 188,126.3 190.1,121.2 189.8,117.3 192.5,114.5 192.3,106.5 196.1,104.6 194.5,89 198.5,86.3 198.2,82 201.3,78.8 205.9,82.4 210.8,77.9 214.4,82.7 216.7,88.2 222.9,89.6']
    }, {
      name: '완주',
      cx: 171,
      cy: 103,
      rings: ['201.3,78.8 198.2,82 198.5,86.3 194.5,89 196.1,104.6 192.3,106.5 192.5,114.5 189.8,117.3 190.1,121.2 188,126.3 185.4,128.3 186.5,132.4 180.7,135.3 180.1,137.9 175.4,142.2 177.3,148.8 176.4,151.2 177.9,158.4 161.8,147.5 158.2,151 154,152.4 154.1,156.8 151.4,159.3 151.7,167.1 153.4,169.6 147.7,176.2 145.2,175.7 145.2,172.9 139.3,162.1 138.8,155.6 143.5,149.9 147,144.1 149.6,144.8 158.6,136.6 166,138.4 169.6,132.2 171.7,130.6 167.9,125.7 165.5,118.6 160.1,119.3 155.9,110.8 151.8,108.1 144,110.1 139.2,108.7 134,110 132.5,104 135.2,102.2 139.7,104.6 144.9,100.9 147.7,93.8 147.9,85.6 151.4,83 149.7,77.1 154.1,70.7 152.3,68.4 153.8,63.3 160,64 162.1,61.6 167.1,60.1 175.3,61.4 176.3,57 180.6,58.3 184.8,57 190.4,52.9 193.5,52.8 196.7,58.1 198,71.4 200.3,73.8']
    }, {
      name: '김제',
      cx: 108,
      cy: 132,
      rings: ['97.8,104.4 99.6,107.2 105.4,104.8 108.6,107.3 114.3,105.4 126.3,112.4 128.6,121.3 125.6,125.5 126.3,128.6 130.5,132.2 139.7,134.8 141.3,138.5 137.3,141.6 143.5,149.9 138.8,155.6 139.3,162.1 132.7,165 125.1,158.9 123,153.3 117,150.7 113.6,151.9 111.4,147.3 106,143.9 100.5,150 96.6,150 92.2,153.3 85.8,143.8 82.7,142.8 80.9,136.2 82.6,132.2 74,128.1 67.3,123 65.9,120.1 73.6,116.5 84.8,116.9 87.4,110 92.2,108.8 94.6,105.7']
    }, {
      name: '남원',
      cx: 214,
      cy: 224,
      rings: ['198.4,191 201.2,193.4 210.8,192.9 216,195.2 218.9,193.9 227.9,202.9 233.8,212.7 236.9,212 237.9,207.9 241.2,204.6 238.9,199 239.9,193.9 242.2,191.9 249.9,196.9 255.5,208.5 252.4,210.3 253.9,217.2 258.3,217.6 257.3,225.2 253,228 247.1,237.5 249.6,242.8 249.1,245.6 243.6,250.6 240.6,251.2 225.6,239.2 219.8,237.3 211.8,239 202.6,252.6 196.9,248.3 187,252.6 183.6,249.9 178.2,250.6 170.6,244.5 169.1,249.5 163.6,248 163.4,244.6 167.2,238.7 171.4,229.4 175.3,229.4 178,222.7 180.5,224.2 184.7,222 188.7,213.2 187.6,210.5 188,206.5 196.2,205.7 196.7,202.1 194.2,198.8']
    }, {
      name: '정읍',
      cx: 108,
      cy: 180,
      rings: ['92.2,153.3 96.6,150 100.5,150 106,143.9 111.4,147.3 113.6,151.9 117,150.7 123,153.3 125.1,158.9 132.7,165 139.3,162.1 145.2,172.9 145.2,175.7 147.3,182.2 143,184.7 145,188.9 143.9,193.2 149.5,195.7 143.8,200.3 144,203.1 132.3,197.4 129.7,194.1 125.2,196.1 122.6,191.6 112.6,200.6 114,209.5 109.6,210.7 103.3,209.1 99.4,209.8 100.8,214.4 97.2,213.3 92.4,208.4 89.9,212.6 81.8,212.7 80.3,206.9 82.1,199.4 79.6,197.2 78.5,187.3 71.8,187.4 71.4,178.4 72.5,170.3 76.2,164.8 80.3,165.3 81.6,160.4 92.6,161.6 95,157.3']
    }, {
      name: '익산',
      cx: 125,
      cy: 79,
      rings: ['152.3,68.4 154.1,70.7 149.7,77.1 151.4,83 147.9,85.6 147.7,93.8 144.9,100.9 139.7,104.6 135.2,102.2 132.5,104 134,110 126.7,110.2 126.3,112.4 114.3,105.4 108.6,107.3 105.4,104.8 99.6,107.2 97.8,104.4 102.4,100.4 104,93.8 108.8,88.7 109.6,82.9 107.1,82.3 101.1,76.4 99.8,69.7 101.1,67.6 101.7,57 105.4,50.3 111.6,50.7 118.2,46.5 124.7,49.3 127.4,48.3 131.4,51.3 136.5,49.9 138.8,61.7 142.8,65.5']
    }, {
      name: '군산',
      cx: 77,
      cy: 94,
      rings: ['97.8,104.4 84.1,107.9 81.3,111.1 74.6,110.5 72.4,111.9 62.8,109.7 61.1,112.5 50.7,111.8 49.8,104.4 50.7,98.1 46.8,97 33.6,98.7 32.2,91.3 56.2,89.4 60.9,88.2 63.6,84.5 72.5,85.5 74.3,84.1 77.1,78.6 82.3,76.7 89.2,76.1 99.8,69.7 101.1,76.4 107.1,82.3 109.6,82.9 108.8,88.7 104,93.8 102.4,100.4']
    }, {
      name: '전주',
      cx: 149,
      cy: 118,
      rings: ['134,110 139.2,108.7 144,110.1 151.8,108.1 155.9,110.8 160.1,119.3 165.5,118.6 167.9,125.7 171.7,130.6 169.6,132.2 165.9,130 161.3,130.7 157.5,125.5 153.8,126.1 147.5,122.4 140.9,126.3 138.1,123.4 136.5,120.1 131.9,117.1 127.8,117.6 126.3,112.4 126.7,110.2', '138.1,123.4 140.9,126.3 147.5,122.4 153.8,126.1 157.5,125.5 161.3,130.7 165.9,130 169.6,132.2 166,138.4 158.6,136.6 149.6,144.8 147,144.1 143.5,149.9 137.3,141.6 141.3,138.5 139.7,134.8 139.6,128.1']
    }]
  },
  GJ: {
    code: 'GJ',
    label: '광주',
    full: '광주광역시',
    districts: [{
      name: '광산구',
      cx: 94,
      cy: 140,
      n: 3,
      rings: ['159.6,78.7 172.6,85.7 176.8,124 161.4,128 149.4,142.6 153.6,163 143.2,187.8 133.1,193.6 133,211.4 107.5,233.3 100.5,212.9 83.2,197.5 15.7,189.5 14.7,141.4 28.2,136.6 14,114.3 33.7,113.1 40.8,92.2 65.4,95.2 67,80.8 80.2,56.6 101.9,54.2 95.3,73.5 135.2,88.6']
    }, {
      name: '북구',
      cx: 231,
      cy: 114,
      n: 2,
      rings: ['193.8,56.9 214.6,49.7 234.6,57 235.8,67.6 270,120 290.9,118.7 306,138.7 295.8,150.8 297.8,171.3 287.5,190 276.2,168.4 263.8,168.4 254,153.6 223,140.4 215.8,154.1 197.6,137.4 161.4,128 176.8,124 172.6,85.7 159.6,78.7']
    }, {
      name: '남구',
      cx: 179,
      cy: 209,
      n: 1,
      rings: ['218,156.5 231.7,177.1 220.5,189.8 225.3,212.4 203.7,225.3 174.9,225.4 145.7,250.3 107.5,233.3 133,211.4 146.3,212.9 162.8,199.7 200.3,187.6 198.5,158.9']
    }, {
      name: '서구',
      cx: 172,
      cy: 169,
      n: 1,
      rings: ['161.4,128 197.6,137.4 218,156.5 198.5,158.9 200.3,187.6 162.8,199.7 146.3,212.9 133,211.4 133.1,193.6 143.2,187.8 153.6,163 149.4,142.6']
    }, {
      name: '동구',
      cx: 249,
      cy: 187,
      n: 0,
      rings: ['218,156.5 215.8,154.1 223,140.4 254,153.6 263.8,168.4 276.2,168.4 287.5,190 279.4,209.8 263,214.3 251.2,230.3 235.8,229 225.3,212.4 220.5,189.8 231.7,177.1']
    }]
  },
  JN: {
    code: 'JN',
    label: '전남',
    full: '전라남도',
    districts: [{
      name: '장성',
      cx: 112,
      cy: 50,
      n: 0,
      rings: ['131,20 137.7,24.6 137.2,28.8 140.5,33.6 140.1,37.2 134.4,42 132.4,47.1 134.6,50.9 130.2,51.7 129.4,59.1 133.1,67.9 125,73.1 119.3,75.4 109.9,71.8 111.5,67.3 106.3,67.9 103.2,73.5 102.9,76.9 97.1,76.2 95.4,81.1 90.8,81.4 88.8,78 81.2,71.6 79.4,72.4 78.1,66.3 82.4,63.7 84.3,58.3 89.2,52.3 93.3,45.1 99.4,45.5 100.4,42 105.3,39.4 105,35.2 109.2,28.8 108.5,22.5 113.1,18.4 120.7,18.3 123.1,14.3 127.7,18.9']
    }, {
      name: '영광',
      cx: 54,
      cy: 62,
      n: 0,
      rings: ['52.4,27.2 58.2,28.5 60.1,31.4 58.8,37.3 66,45.5 65.6,50.9 68,55.1 71.8,53.8 79.3,55.6 77.3,51.3 81.6,48.8 85.5,52 89.2,52.3 84.3,58.3 82.4,63.7 78.1,66.3 79.4,72.4 77.7,79.9 68.4,83.7 62.3,83.5 58.7,81.8 52.9,82.9 50.1,85.9 47.2,83 42.1,84.3 37.7,87.7 32.4,81.4 26.2,84.7 24.4,73.4 26.9,67.2 29.3,67.7 29.2,59.6 35.8,59.3 39.4,55.5 39.5,50.2 43.1,41 44.6,31.8 47.6,27.5']
    }, {
      name: '함평',
      cx: 69,
      cy: 100,
      n: 0,
      rings: ['79.4,72.4 81.2,71.6 88.8,78 94.1,86.7 90.9,87.8 91.2,99.1 85.2,105.5 80,105.5 78.6,113 80.6,122.5 79.9,126.7 75.4,131.4 72.3,128.2 69.8,131 64.2,127.6 62.2,128 61.6,121.3 56.5,120.6 55.3,115.9 58,110.6 54.2,108.4 54.7,104.4 52.1,101.2 47.2,100.8 37.7,87.7 42.1,84.3 47.2,83 50.1,85.9 52.9,82.9 58.7,81.8 62.3,83.5 68.4,83.7 77.7,79.9']
    }, {
      name: '무안',
      cx: 48,
      cy: 135,
      n: 0,
      rings: ['54.2,108.4 58,110.6 55.3,115.9 56.5,120.6 61.6,121.3 62.2,128 64.2,127.6 69.8,131 65.1,145 71.1,152.7 72.1,156.6 71.2,164.7 65.5,175.4 61.2,178.1 54.5,172.6 53.4,166.9 50.7,162.7 45.8,161.1 42.5,155.3 41.6,150.5 44.4,145.6 42,143.7 41.1,137.5 42.4,134.1 39.6,132 37.3,141.8 32.9,144.9 30.5,143.7 28.8,138.3 23.9,133.3 26,128.5 31,132.1 35.9,128.4 33.1,124.8 41.5,119.7 40.1,114.6 34.5,116.5 33.1,109.3 30.1,105.2 25,114.5 23.2,111.8 17.8,113.1 14.8,108.1 15.1,103.2 14,101.2 16.9,92.9 19.6,92 29.5,94.7 33.2,90.9 33.2,99 31.4,104.4 37.6,109.1 42.9,107.9 44.8,110.8 43.4,117.9 51.2,112.6']
    }, {
      name: '영암',
      cx: 87,
      cy: 170,
      n: 0,
      rings: ['122.7,154.8 129.2,155.3 126.4,161.9 119.7,164.3 117.4,175.5 112.6,174.3 108.2,180.8 100,178.9 91.7,186.1 96.1,190.9 93.9,196 85.5,198.3 69.5,198 67.5,192.3 62,185.9 56.8,185.1 54.6,187.2 51,185.4 43.2,184.9 41.8,187 37.3,185.2 39.9,181.9 39.6,178.6 52.7,174.9 51.9,172.8 54.5,172.6 61.2,178.1 65.5,175.4 71.2,164.7 72.1,156.6 75.2,153.9 75.7,149.9 81.8,141.8 85,142.6 90.5,149.7 94.6,151.1 95.1,144.4 92.5,140.5 93.7,137.9 99.3,139 102.5,144.2 103.4,150 111.9,148.3 115.5,153 119.2,155.5']
    }, {
      name: '해남',
      cx: 65,
      cy: 227,
      n: 1,
      rings: ['41.5,186.8 41.3,189.4 53.4,192.5 53.1,196.8 56.9,203.3 61.1,201.8 65.4,203.5 74.3,198.2 85.5,198.3 93.9,196 100.6,198.1 97.4,207.9 97.4,215 94.3,218.6 98.6,225 95.7,230 97,234.3 96.6,246.6 102.7,246.4 106,250 103.8,252.7 99.1,253.4 96,256.5 90.6,257.6 84.2,262 84.7,272 81.5,274.7 81.5,279.8 73,280.5 70.5,284.6 65.4,285.7 64.5,280.9 67.2,277.5 65.9,271.4 58.7,271.9 58.7,266.7 60.4,261.7 65.3,259.2 60.2,254.6 57.8,256.4 54.4,251.1 56.1,248.3 53.9,245 56.9,238 54.8,232.3 49.5,229.5 43.8,229.6 39.8,225.3 36.5,225.7 31.2,222.9 27.5,224.4 26,218.9 20.9,217.6 22.1,210 19.3,209.1 16.5,202.1 17,195.3 20,191.2 20.1,187.4 22.3,180.5 24.9,179.7 31.4,185.2 34.3,193.2 32.4,195.1 32.7,199.8 37.7,207.6 39.2,212.6 50,219 48.8,213.7 38.7,206.8 35.8,199.3 33.1,197.1 37.6,194.2']
    }, {
      name: '강진',
      cx: 113,
      cy: 212,
      n: 0,
      rings: ['117.4,175.5 120.9,178.6 122.7,183.1 127.5,188.8 127.2,192.2 130.1,200.3 132.1,212.2 129.1,211.3 128.8,217 132.5,221.8 132.4,227.8 126.4,238.2 128.3,245.4 126.6,250.7 121.8,251.4 116.4,247.3 115.7,236.7 116.9,223.6 112.9,216.1 110.6,233.7 110.4,241 107.1,242.3 108.5,246 106,250 102.7,246.4 96.6,246.6 97,234.3 95.7,230 98.6,225 94.3,218.6 97.4,215 97.4,207.9 100.6,198.1 93.9,196 96.1,190.9 91.7,186.1 100,178.9 108.2,180.8 112.6,174.3']
    }, {
      name: '장흥',
      cx: 141,
      cy: 199,
      n: 0,
      rings: ['162.5,162.4 158.4,173.3 157.7,177.9 158.4,185.6 150.3,192.5 152.1,197.9 158.8,197.9 164.2,206.7 163.2,208.4 154.5,213.4 154.3,218.1 152.3,223.6 153.3,230.5 150.4,229.8 147.9,232.6 150.5,235.8 148.5,239.2 151.2,242.5 147,246.4 143.8,251.5 141.6,250.4 132.5,249.5 134.5,255.9 126.6,250.7 128.3,245.4 126.4,238.2 132.4,227.8 132.5,221.8 128.8,217 129.1,211.3 132.1,212.2 130.1,200.3 127.2,192.2 127.5,188.8 122.7,183.1 120.9,178.6 117.4,175.5 119.7,164.3 126.4,161.9 129.2,155.3 134,153.4 136.6,154.4 137.9,160.2 144.1,164.5 151.6,159.5 154,162.9 157.4,161.6']
    }, {
      name: '화순',
      cx: 162,
      cy: 124,
      n: 0,
      rings: ['177.4,80.9 182.5,81 190,76.5 193.2,82.9 190.9,88 192.4,95.1 189.6,103.6 190.6,122.5 188.9,123.8 188.2,130.4 184,133.3 179.4,132.5 174.2,139.5 170.7,142.1 170.5,147 172.2,154.2 167.4,157.1 166.9,160.3 162.5,162.4 157.4,161.6 154,162.9 151.6,159.5 144.1,164.5 137.9,160.2 136.6,154.4 134,153.4 129.2,155.3 122.7,154.8 127.6,151.3 131.3,150.4 132.3,147.3 130.6,139.7 132.8,136.8 132.6,132.8 135.9,127.8 131,123.2 136.8,112.7 135.4,107.5 140.5,104.5 142.9,108.4 146.5,108.7 149.3,104.9 153.2,103.9 157.5,94.8 159.4,93.8 168.7,98.8 172,95.2 168.2,87.8 170.7,84.2']
    }, {
      name: '보성',
      cx: 186,
      cy: 168,
      n: 0,
      rings: ['233.4,163.7 229.8,167.3 234,168.5 228.6,173.4 227.1,170.4 221.4,165.3 217.1,165.6 215.1,168.6 209.9,168.6 207.1,172.9 202,173.4 201.1,176.8 194.6,185.3 192.5,192.6 189.2,195.7 181.8,195.3 179.4,193.4 175.6,199.2 168.4,202.4 164.2,206.7 158.8,197.9 152.1,197.9 150.3,192.5 158.4,185.6 157.7,177.9 158.4,173.3 162.5,162.4 166.9,160.3 167.4,157.1 172.2,154.2 170.5,147 170.7,142.1 174.2,139.5 179.4,132.5 184,133.3 188.2,130.4 193.2,128.2 193.6,132.9 196.8,135.6 198.9,139.9 198,149.2 202.7,151.8 209.9,147.9 212.3,148.1 219.1,155.1 225.8,158.4 226.5,161.3 230.5,161.3']
    }, {
      name: '고흥',
      cx: 215,
      cy: 211,
      n: 1,
      rings: ['228.6,173.4 227.7,175.9 229.7,181 225.2,184.4 228.5,191.3 239.9,195.1 239.5,200.4 244.7,200.4 250,218.6 246.4,221.7 240.8,220.5 238.5,222.1 232.4,219 229.1,221 231.6,225.7 236.5,227.7 234.5,232.5 230.4,238.6 226.3,239 225.8,242.9 217.2,245.7 218.8,252.1 215.6,253 209.2,244.9 208.4,240.2 203.5,235.2 194.6,234.9 191.8,232.2 187.1,234.6 178.5,233 176.7,226.1 182.5,220.4 187.6,217.8 187.7,210.6 192.8,205.8 194.3,210.2 198,206.8 199,198.6 202.3,191.6 207.5,189.5 209,194.3 207.7,200.1 214.3,201.9 214.8,198 217.8,192 216,182 212.2,182.6 210.2,186.9 206.1,184.6 204.4,186.6 201,180 202,173.4 207.1,172.9 209.9,168.6 215.1,168.6 217.1,165.6 221.4,165.3 227.1,170.4', '197.2,241.2 199.4,245.4 195.3,255.1 186.9,254.4 178.8,255.3 173.9,247.3 178.8,242 181.1,245.7 190.7,240.9 192.7,242.3']
    }, {
      name: '구례',
      cx: 250,
      cy: 71,
      n: 0,
      rings: ['263.3,54.8 266.8,64.1 269.4,65.6 271,71.2 270.8,77.4 272.2,83.2 269,88.6 268.1,98.4 265.4,98 260.8,100.7 258.6,103.8 255.2,101 252.6,97 249.5,97 245.5,90.6 239,86.9 234.4,82.9 225.9,81.1 226,73.9 230.5,68.5 227.3,56.1 236.1,43.2 243.6,41.6 249.2,43.4 254.6,48.3']
    }, {
      name: '곡성',
      cx: 205,
      cy: 76,
      n: 0,
      rings: ['190.3,48.6 190.5,51.7 195.7,53.2 197.1,48.5 204.2,54.2 209.4,53.6 212.6,56.1 222,52 227.3,56.1 230.5,68.5 226,73.9 225.9,81.1 231.4,82.2 232.4,92 227.7,97.6 225.6,102.4 219.9,102.9 217.3,108.8 215.4,109.4 204,102.9 195.6,95.1 192.4,95.1 190.9,88 193.2,82.9 190,76.5 182.5,81 177.4,80.9 175.2,79.9 170.9,68.6 173.7,65.7 172.5,59.5 173.6,56.5 177.1,56.9 187,49.5']
    }, {
      name: '담양',
      cx: 155,
      cy: 59,
      n: 0,
      rings: ['173.6,56.5 172.5,59.5 173.7,65.7 170.9,68.6 175.2,79.9 177.4,80.9 170.7,84.2 168.2,87.8 172,95.2 168.7,98.8 159.4,93.8 157.5,94.8 157,90 159.4,87.2 155.9,82.5 151,82.8 142.9,70.4 142.6,68 137.9,66.2 133.1,67.9 129.4,59.1 130.2,51.7 134.6,50.9 132.4,47.1 134.4,42 140.1,37.2 140.5,33.6 143,35.1 148.7,35.2 151.3,33.2 150,27.7 158,20.7 162.1,19 162.6,25.8 164.6,26.8 163.4,34.2 161.2,36.3 168.7,41.8 167.1,53']
    }, {
      name: '광양',
      cx: 277,
      cy: 120,
      n: 1,
      rings: ['300.7,128.1 298.3,130.4 297.5,133.2 291.5,136.1 286.3,141.1 284.5,144.8 275,151.4 270.8,144.6 266.6,149 263.3,143.7 263.5,138.9 257.8,134.5 258.2,128.7 260.2,123.1 259.6,117.2 255.7,114 253.7,108.7 255.2,101 258.6,103.8 260.8,100.7 265.4,98 268.1,98.4 269,88.6 272.2,83.2 276,88.5 278.6,89.2 285.3,95.7 285.2,101.8 289.7,106.7 293.2,107.5 293.8,111.2 299,113.9 299.7,118.7 302.5,121.4']
    }, {
      name: '나주',
      cx: 103,
      cy: 128,
      n: 1,
      rings: ['91.2,99.1 107,101 111.1,104.6 112.8,109.4 121.7,113.4 128.6,107.5 135.4,107.5 136.8,112.7 131,123.2 135.9,127.8 132.6,132.8 132.8,136.8 130.6,139.7 132.3,147.3 131.3,150.4 127.6,151.3 122.7,154.8 119.2,155.5 115.5,153 111.9,148.3 103.4,150 102.5,144.2 99.3,139 93.7,137.9 92.5,140.5 95.1,144.4 94.6,151.1 90.5,149.7 85,142.6 81.8,141.8 75.7,149.9 75.2,153.9 72.1,156.6 71.1,152.7 65.1,145 69.8,131 72.3,128.2 75.4,131.4 79.9,126.7 80.6,122.5 78.6,113 80,105.5 85.2,105.5']
    }, {
      name: '순천',
      cx: 228,
      cy: 127,
      n: 2,
      rings: ['255.2,101 253.7,108.7 255.7,114 259.6,117.2 260.2,123.1 258.2,128.7 257.8,134.5 263.5,138.9 263.3,143.7 266.6,149 265.6,151.4 258.3,150.6 255.6,153.2 258.4,158.3 256.8,161.2 253.1,159.7 251.6,153.2 246.9,158 247.5,160.4 233.4,163.7 230.5,161.3 226.5,161.3 225.8,158.4 219.1,155.1 212.3,148.1 209.9,147.9 202.7,151.8 198,149.2 198.9,139.9 196.8,135.6 193.6,132.9 193.2,128.2 188.2,130.4 188.9,123.8 190.6,122.5 189.6,103.6 192.4,95.1 195.6,95.1 204,102.9 215.4,109.4 217.3,108.8 219.9,102.9 225.6,102.4 227.7,97.6 232.4,92 231.4,82.2 234.4,82.9 239,86.9 245.5,90.6 249.5,97 252.6,97']
    }, {
      name: '여수',
      cx: 276,
      cy: 176,
      n: 3,
      rings: ['256.8,161.2 258.4,158.3 255.6,153.2 258.3,150.6 265.6,151.4 266.6,149 268.6,147.5 270.2,150 265.6,154 269.5,159.8 275.6,164.1 280.6,162.6 286,157.5 292.6,158.6 297.8,156.3 300.2,157.4 299.3,168.2 296.6,174.6 295.5,185.7 287,189.3 278.4,181.2 274.9,190.5 272,193.6 271.9,196.8 275.1,206.3 271.4,207.7 265.6,204.9 262,206.8 258.5,202.5 258.3,196.4 261.3,187.5 263.6,186.4 265.7,180.7 263.7,179.8 259.6,169.5 253.3,168.8', '295.3,186.2 302.3,190 303.3,193.5 300.5,198.2 304,202.9 305,209.9 303.4,214.3 306,219 302.2,220.1 295.5,218.5 288.1,211.5 290.8,208.3 290.6,204.1 295.2,200.8 297.1,196.4 297,191.1']
    }, {
      name: '목포',
      cx: 45,
      cy: 169,
      n: 2,
      rings: ['45.8,161.1 50.7,162.7 53.4,166.9 54.5,172.6 51.9,172.8 51.3,171.2 43.8,174.9 37.7,175.4 36.4,173 38,168 41.3,162.7']
    }]
  }
};
})(); } catch (e) { __ds_ns.__errors.push({ path: "region-maps.js", error: String((e && e.message) || e) }); }

// report.app.js
try { (() => {
/* MIRI 직원 데모 — 고객 리포트 화면 (DS 컴포넌트 구동)
   Reuses the demo's existing report CSS classes (.profile/.statuscard/.flow3/
   .chartcard/.keypoints…) but renders state/evidence/action through real design-
   system components: SignalBadge · EvidenceChip · Button. Mounted as a React
   island into #report-mount by the vanilla router (same pattern as staff-care). */
const {
  useState: useStateR
} = React;
const R_FLOW = [['var(--watch)', '매출 입금', '전월 대비 소폭 감소했어요. 저녁 시간대 주문이 조금 줄었습니다.', '전월 대비 -8%', 'var(--watch-text)'], ['var(--watch)', '고정비', '식자재·인건비 결제가 이번 달 특정 주에 집중되어 있어요.', '6월 넷째 주 집중', 'var(--watch-text)'], ['var(--check)', '상환 일정', '월말 상환이 예정되어 있어요. 결제 집중 시기와 가깝습니다.', '6/25 · 142만원', 'var(--check-text)']];
const R_KP = [['1', '이번 달 결제일이 특정 주에 집중되어 있나요?', '식자재·인건비·상환이 6월 넷째 주에 겹칩니다.'], ['2', '단기 운영자금이 필요한 상황인가요?', '결제 집중 시기에 일시적 자금 공백이 생길 수 있어요.'], ['3', '기존 상환 일정 조정이 도움이 될까요?', '상환일을 결제 집중 주 이후로 옮길 수 있는지 검토합니다.']];

// 3개월 수입 vs 지출 (만원) — 매출은 줄고 고정비는 늘어 이익 여력(gap)이 좁아짐
const RG = {
  months: ['4월', '5월', '6월'],
  sales: [620, 580, 530],
  cost: [380, 410, 470]
};
// 잔액 흐름 (최근 5주, 만원)
const R_LINE = [780, 690, 640, 520, 470];
// 동종업종·상권 비교 — 정읍 한식당 평균 대비
const R_PEER = [{
  label: '월 매출',
  me: 530,
  avg: 580,
  unit: '만원',
  tone: 'low',
  note: '평균보다 낮음'
}, {
  label: '고정비 비중',
  me: 47,
  avg: 38,
  unit: '%',
  tone: 'high',
  note: '평균보다 높음'
}, {
  label: '재방문율',
  me: 64,
  avg: 52,
  unit: '%',
  tone: 'good',
  note: '강점'
}, {
  label: '객단가',
  me: 1.4,
  avg: 1.3,
  unit: '만원',
  tone: 'flat',
  note: '평균 수준'
}];
// 매출 구성 (도넛) — 시간대별 매출 비중 (고정비 구성 % 대신 — 영업의 매출 구조가 은행 입장에서 더 유용)
const R_SALES_MIX = [['점심', 46, 'var(--primary)'], ['저녁', 35, 'var(--check)'], ['배달·포장', 19, 'var(--watch)']];

// 수입 vs 지출 그룹 막대 — 매출(파랑) / 고정비(주황)
function GroupedBars() {
  const max = Math.max.apply(null, RG.sales.concat(RG.cost)) * 1.12;
  return /*#__PURE__*/React.createElement("div", {
    className: "gb"
  }, RG.months.map((m, i) => {
    const margin = RG.sales[i] - RG.cost[i];
    return /*#__PURE__*/React.createElement("div", {
      className: "gb-grp",
      key: i
    }, /*#__PURE__*/React.createElement("div", {
      className: "gb-bars"
    }, /*#__PURE__*/React.createElement("div", {
      className: "gb-col"
    }, /*#__PURE__*/React.createElement("span", {
      className: "gb-val"
    }, RG.sales[i]), /*#__PURE__*/React.createElement("div", {
      className: "gb-bar sales",
      style: {
        height: RG.sales[i] / max * 100 + '%'
      }
    })), /*#__PURE__*/React.createElement("div", {
      className: "gb-col"
    }, /*#__PURE__*/React.createElement("span", {
      className: "gb-val cost"
    }, RG.cost[i]), /*#__PURE__*/React.createElement("div", {
      className: "gb-bar cost",
      style: {
        height: RG.cost[i] / max * 100 + '%'
      }
    }))), /*#__PURE__*/React.createElement("div", {
      className: "gb-x"
    }, m, /*#__PURE__*/React.createElement("span", {
      className: "gb-margin"
    }, "\uC5EC\uC720 ", margin)));
  }));
}

// 잔액 흐름 — 큰 그라데이션 영역. 값 라벨은 HTML로 띄워 가로 늘어짐 방지
function BalanceArea({
  pts
}) {
  const max = Math.max.apply(null, pts),
    min = Math.min.apply(null, pts);
  const W = 320,
    H = 132,
    padT = 18,
    padB = 26,
    span = max - min || 1;
  const x = i => 8 + i / (pts.length - 1) * (W - 16);
  const y = v => padT + (1 - (v - min) / span) * (H - padT - padB);
  const coords = pts.map((v, i) => [x(i), y(v)]);
  const line = coords.map((c, i) => (i ? 'L' : 'M') + c[0].toFixed(1) + ' ' + c[1].toFixed(1)).join(' ');
  const area = line + ' L' + x(pts.length - 1).toFixed(1) + ' ' + (H - padB) + ' L' + x(0).toFixed(1) + ' ' + (H - padB) + ' Z';
  const last = pts.length - 1;
  return /*#__PURE__*/React.createElement("div", {
    className: "barea-wrap"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: '0 0 ' + W + ' ' + H,
    className: "barea",
    preserveAspectRatio: "none"
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "bareaG",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0%",
    stopColor: "var(--primary)",
    stopOpacity: "0.20"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "100%",
    stopColor: "var(--primary)",
    stopOpacity: "0.02"
  }))), /*#__PURE__*/React.createElement("line", {
    x1: "8",
    y1: padT + (H - padT - padB) * 0.5,
    x2: W - 8,
    y2: padT + (H - padT - padB) * 0.5,
    stroke: "var(--hairline)",
    strokeWidth: "1",
    strokeDasharray: "3 4"
  }), /*#__PURE__*/React.createElement("path", {
    d: area,
    fill: "url(#bareaG)",
    stroke: "none"
  }), /*#__PURE__*/React.createElement("path", {
    d: line,
    fill: "none",
    stroke: "var(--primary)",
    strokeWidth: "2.5",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }), coords.map((c, i) => /*#__PURE__*/React.createElement("circle", {
    key: i,
    cx: c[0],
    cy: c[1],
    r: i === last ? 4 : 2.6,
    fill: "#fff",
    stroke: "var(--primary)",
    strokeWidth: i === last ? 3 : 2
  }))), /*#__PURE__*/React.createElement("span", {
    className: "barea-tag",
    style: {
      left: x(0) / W * 100 + '%',
      top: y(pts[0]) / H * 100 + '%'
    }
  }, pts[0]), /*#__PURE__*/React.createElement("span", {
    className: "barea-tag end",
    style: {
      left: x(last) / W * 100 + '%',
      top: y(pts[last]) / H * 100 + '%'
    }
  }, pts[last]));
}

// 동종업종 비교 — 내 값(막대) + 평균(눈금)
function CompareRow({
  d
}) {
  // 평균 눈금을 모든 행에서 같은 x(고정)에 두고, 막대는 평균 대비 비율로 그린다.
  // → 왼쪽에 일관된 '평균' 기준선이 생기고 각 막대가 평균 대비 위/아래로 바로 읽힌다.
  const AVG_X = 64;
  const avgPct = AVG_X;
  const mePct = Math.max(8, Math.min(95, d.me / d.avg * AVG_X));
  return /*#__PURE__*/React.createElement("div", {
    className: "cmp"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cmp-top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "cmp-label"
  }, d.label), /*#__PURE__*/React.createElement("span", {
    className: "cmp-me"
  }, d.me, d.unit === '%' ? '%' : '', /*#__PURE__*/React.createElement("span", {
    className: "cmp-unit"
  }, d.unit !== '%' ? d.unit : ''))), /*#__PURE__*/React.createElement("div", {
    className: "cmp-track"
  }, /*#__PURE__*/React.createElement("div", {
    className: 'cmp-fill ' + d.tone,
    style: {
      width: mePct + '%'
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "cmp-avg",
    style: {
      left: avgPct + '%'
    }
  }, /*#__PURE__*/React.createElement("i", null))), /*#__PURE__*/React.createElement("div", {
    className: "cmp-foot"
  }, /*#__PURE__*/React.createElement("span", {
    className: 'cmp-note ' + d.tone
  }, d.note), /*#__PURE__*/React.createElement("span", {
    className: "cmp-avglbl"
  }, "\uD55C\uC2DD\uB2F9 \uD3C9\uADE0 ", d.avg, d.unit === '%' ? '%' : d.unit)));
}

// 도넛 — 중앙 라벨은 props
function Donut({
  data,
  c1,
  c2
}) {
  const total = data.reduce((s, d) => s + d[1], 0);
  const R = 56,
    C = 2 * Math.PI * R;
  let acc = 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "donut"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 150 150",
    className: "donut-svg"
  }, /*#__PURE__*/React.createElement("g", {
    transform: "rotate(-90 75 75)"
  }, data.map((d, i) => {
    const frac = d[1] / total;
    const dash = frac * C;
    const seg = /*#__PURE__*/React.createElement("circle", {
      key: i,
      cx: "75",
      cy: "75",
      r: R,
      fill: "none",
      stroke: d[2],
      strokeWidth: "22",
      strokeDasharray: dash + ' ' + (C - dash),
      strokeDashoffset: -acc * C
    });
    acc += frac;
    return seg;
  })), /*#__PURE__*/React.createElement("text", {
    x: "75",
    y: "70",
    textAnchor: "middle",
    className: "donut-c1"
  }, c1), /*#__PURE__*/React.createElement("text", {
    x: "75",
    y: "90",
    textAnchor: "middle",
    className: "donut-c2"
  }, c2)), /*#__PURE__*/React.createElement("div", {
    className: "donut-legend"
  }, data.map((d, i) => /*#__PURE__*/React.createElement("div", {
    className: "donut-li",
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    className: "donut-dot",
    style: {
      background: d[2]
    }
  }), /*#__PURE__*/React.createElement("span", {
    className: "donut-name"
  }, d[0]), /*#__PURE__*/React.createElement("span", {
    className: "donut-pct"
  }, d[1], "%")))));
}
function Report() {
  const {
    SignalBadge,
    EvidenceChip,
    Button
  } = window.MIRIDesignSystem_eb0ed5;
  const goPrep = () => {
    var b = document.querySelector('[data-go="prep"]');
    if (b) b.click();
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "page"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pagehead"
  }, /*#__PURE__*/React.createElement("h1", null, "\uACE0\uAC1D \uC0C1\uC138 \uB9AC\uD3EC\uD2B8"), /*#__PURE__*/React.createElement("p", null, "\uC0C1\uB2F4 \uC900\uBE44\uB97C \uC704\uD574 \uBC15\uC9C4\uC124 \uC0AC\uC7A5\uB2D8\uC758 \uCD5C\uADFC \uC0C1\uD669\uC744 \uC815\uB9AC\uD588\uC2B5\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement("div", {
    className: "stack",
    style: {
      gap: '22px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "card profile"
  }, /*#__PURE__*/React.createElement("span", {
    className: "pa"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "30",
    height: "30",
    fill: "currentColor",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "8.5",
    r: "4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M4 20.5a8 8 0 0 1 16 0z"
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "pn"
  }, "\uBC15\uC9C4\uC124 \uC0AC\uC7A5\uB2D8 ", /*#__PURE__*/React.createElement(SignalBadge, {
    state: "watch",
    audience: "staff",
    label: "\uC8FC\uC758",
    size: "sm"
  })), /*#__PURE__*/React.createElement("div", {
    className: "pm"
  }, "\uC815\uC74D \uD55C\uC2DD\uB2F9 \xB7 \uD55C\uC2DD \xB7 \uC815\uC74D")), /*#__PURE__*/React.createElement("div", {
    className: "facts"
  }, /*#__PURE__*/React.createElement("div", {
    className: "fact"
  }, /*#__PURE__*/React.createElement("div", {
    className: "fk"
  }, "\uAC70\uB798 \uAE30\uAC04"), /*#__PURE__*/React.createElement("div", {
    className: "fv"
  }, "4\uB144 8\uAC1C\uC6D4")), /*#__PURE__*/React.createElement("div", {
    className: "fact"
  }, /*#__PURE__*/React.createElement("div", {
    className: "fk"
  }, "\uCD5C\uADFC \uC0C1\uB2F4 \uC2E0\uCCAD"), /*#__PURE__*/React.createElement("div", {
    className: "fv"
  }, "2026.06.07")), /*#__PURE__*/React.createElement("div", {
    className: "fact"
  }, /*#__PURE__*/React.createElement("div", {
    className: "fk"
  }, "\uB2F4\uB2F9"), /*#__PURE__*/React.createElement("div", {
    className: "fv"
  }, "\uAE40\uC0C1\uB2F4 \uC8FC\uC784")))), /*#__PURE__*/React.createElement("div", {
    className: "card statuscard"
  }, /*#__PURE__*/React.createElement("div", {
    className: "seclabel",
    style: {
      marginBottom: '14px'
    }
  }, "\uAD00\uACC4\uAE08\uC735 \uC0C1\uD0DC"), /*#__PURE__*/React.createElement("div", {
    className: "status2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "score2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "score2-num"
  }, "72"), /*#__PURE__*/React.createElement("div", {
    className: "score2-side"
  }, /*#__PURE__*/React.createElement(SignalBadge, {
    state: "watch",
    audience: "staff",
    label: "\uC8FC\uC758",
    size: "sm"
  }), /*#__PURE__*/React.createElement("span", {
    className: "score2-delta"
  }, "\uC9C0\uB09C\uB2EC 78 ", /*#__PURE__*/React.createElement("span", {
    className: "dn"
  }, "\u25BC6")))), /*#__PURE__*/React.createElement("div", {
    className: "interp"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lead"
  }, "\uC548\uC815\uC801\uC778 \uAC70\uB798 \uD750\uB984\uC740 \uC720\uC9C0\uB418\uACE0 \uC788\uC73C\uB098, \uC774\uBC88 \uB2EC \uACE0\uC815\uBE44 \uBD80\uB2F4\uC774 \uCEE4\uC84C\uC2B5\uB2C8\uB2E4."), /*#__PURE__*/React.createElement("div", {
    className: "para"
  }, "4\uB144 \uB118\uAC8C \uC131\uC2E4\uD788 \uAC70\uB798\uD574\uC628 \uACE0\uAC1D\uC774\uC5D0\uC694. \uC810\uC218\uBCF4\uB2E4\uB294 \uC774\uBC88 \uB2EC \uD604\uAE08\uD750\uB984\uC774 \uC7A0\uC2DC \uBE60\uB4EF\uD574\uC9C4 \uB9E5\uB77D\uC744 \uD568\uAED8 \uC0B4\uD3B4\uBCF4\uB294 \uAC83\uC774 \uC911\uC694\uD569\uB2C8\uB2E4."), /*#__PURE__*/React.createElement("div", {
    className: "statusmeta"
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "\uCD9C\uCC98"), " \uCE74\uB4DC\uB9E4\uCD9C\xB7\uC815\uC0B0\xB7\uC0C1\uD658 \uC77C\uC815"), /*#__PURE__*/React.createElement("span", {
    className: "sep"
  }, "\xB7"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "\uB3D9\uC758 \uBC94\uC704"), " \uC6B4\uC601\xB7\uB9E4\uCD9C \uBD84\uC11D"), /*#__PURE__*/React.createElement("span", {
    className: "sep"
  }, "\xB7"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "\uC5C5\uB370\uC774\uD2B8"), " \uC624\uB298 09:20"))))), /*#__PURE__*/React.createElement("div", {
    className: "card chartcard"
  }, /*#__PURE__*/React.createElement("div", {
    className: "chart2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "chartblock"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cb-head"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cb-title"
  }, "\uC218\uC785 vs \uC9C0\uCD9C ", /*#__PURE__*/React.createElement("span", {
    className: "cb-sub"
  }, "\uCD5C\uADFC 3\uAC1C\uC6D4 \xB7 \uB9CC\uC6D0")), /*#__PURE__*/React.createElement("div", {
    className: "cb-legend"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lg"
  }, /*#__PURE__*/React.createElement("i", {
    className: "dot sales"
  }), "\uB9E4\uCD9C \uC785\uAE08"), /*#__PURE__*/React.createElement("span", {
    className: "lg"
  }, /*#__PURE__*/React.createElement("i", {
    className: "dot cost"
  }), "\uACE0\uC815\uBE44 \uC9C0\uCD9C"))), /*#__PURE__*/React.createElement(GroupedBars, null), /*#__PURE__*/React.createElement("div", {
    className: "cb-foot"
  }, /*#__PURE__*/React.createElement("span", {
    className: "cb-foot-em"
  }, "\uB9E4\uCD9C\uACFC \uACE0\uC815\uBE44\uC758 \uCC28\uC774\uAC00 240 \u2192 60\uB9CC\uC6D0\uC73C\uB85C \uC881\uC544\uC84C\uC5B4\uC694."), " \uB9E4\uCD9C\uC740 \uC904\uACE0 \uACE0\uC815\uBE44\uB294 \uB298\uC5B4 \uACA9\uCC28\uAC00 \uBE60\uB974\uAC8C \uBD99\uACE0 \uC788\uC2B5\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement("div", {
    className: "chartblock"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cb-head"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cb-title"
  }, "\uC794\uC561 \uD750\uB984 ", /*#__PURE__*/React.createElement("span", {
    className: "cb-sub"
  }, "\uCD5C\uADFC 5\uC8FC \xB7 \uB9CC\uC6D0")), /*#__PURE__*/React.createElement("span", {
    className: "cb-trend down"
  }, "\u221240%")), /*#__PURE__*/React.createElement(BalanceArea, {
    pts: R_LINE
  }), /*#__PURE__*/React.createElement("div", {
    className: "cb-foot"
  }, "5\uC8FC \uC804 ", /*#__PURE__*/React.createElement("b", null, "780"), "\uC5D0\uC11C ", /*#__PURE__*/React.createElement("b", null, "470\uB9CC\uC6D0"), "\uAE4C\uC9C0 \uAFB8\uC900\uD788 \uB0B4\uB824\uC654\uC5B4\uC694. \uACB0\uC81C \uC9D1\uC911 \uC8FC\uB97C \uC9C0\uB098\uBA70 \uB354 \uBE60\uB4EF\uD574\uC9C8 \uC218 \uC788\uC2B5\uB2C8\uB2E4.")))), /*#__PURE__*/React.createElement("div", {
    className: "card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "seclabel",
    style: {
      marginBottom: '4px'
    }
  }, "\uB3D9\uC885\uC5C5\uC885 \xB7 \uC0C1\uAD8C \uBE44\uAD50"), /*#__PURE__*/React.createElement("div", {
    className: "cmp-cap"
  }, "\uC815\uC74D \uD55C\uC2DD\uB2F9 18\uACF3 \uD3C9\uADE0\uACFC \uBE44\uAD50\uD588\uC5B4\uC694. \uB9E4\uCD9C\uC740 \uD3C9\uADE0\uC5D0 \uAC00\uAE5D\uC9C0\uB9CC ", /*#__PURE__*/React.createElement("b", null, "\uACE0\uC815\uBE44 \uBE44\uC911\uC774 \uB192\uACE0"), ", ", /*#__PURE__*/React.createElement("b", null, "\uC7AC\uBC29\uBB38\uC740 \uAC15\uC810"), "\uC785\uB2C8\uB2E4."), /*#__PURE__*/React.createElement("div", {
    className: "cmp-grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cmp-list"
  }, R_PEER.map((d, i) => /*#__PURE__*/React.createElement(CompareRow, {
    d: d,
    key: i
  }))), /*#__PURE__*/React.createElement("div", {
    className: "cmp-donut"
  }, /*#__PURE__*/React.createElement(Donut, {
    data: R_SALES_MIX,
    c1: "\uB9E4\uCD9C \uAD6C\uC131",
    c2: "\uC2DC\uAC04\uB300"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "cols"
  }, /*#__PURE__*/React.createElement("div", {
    className: "stack",
    style: {
      gap: '22px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "card",
    style: {
      padding: '20px 22px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "seclabel",
    style: {
      marginBottom: '14px'
    }
  }, "\uCD5C\uADFC \uD750\uB984 \uC694\uC57D"), /*#__PURE__*/React.createElement("div", {
    className: "flow3"
  }, R_FLOW.map((f, i) => /*#__PURE__*/React.createElement("div", {
    className: "fitem",
    key: i
  }, /*#__PURE__*/React.createElement("div", {
    className: "fh"
  }, /*#__PURE__*/React.createElement("i", {
    style: {
      background: f[0]
    }
  }), f[1]), /*#__PURE__*/React.createElement("div", {
    className: "fd"
  }, f[2]), /*#__PURE__*/React.createElement("div", {
    className: "fdelta",
    style: {
      color: f[4]
    }
  }, f[3]))))), /*#__PURE__*/React.createElement("div", {
    className: "card keypoints"
  }, /*#__PURE__*/React.createElement("div", {
    className: "seclabel",
    style: {
      marginBottom: '14px'
    }
  }, "\uC9C1\uC6D0\uC774 \uD655\uC778\uD560 \uD575\uC2EC \uD3EC\uC778\uD2B8"), R_KP.map((k, i) => /*#__PURE__*/React.createElement("div", {
    className: "kp",
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    className: "kn"
  }, k[0]), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "kt"
  }, k[1]), /*#__PURE__*/React.createElement("div", {
    className: "kd"
  }, k[2])))))), /*#__PURE__*/React.createElement("div", {
    className: "stack"
  }, /*#__PURE__*/React.createElement("div", {
    className: "card",
    style: {
      padding: '20px 22px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "seclabel",
    style: {
      marginBottom: '12px'
    }
  }, "\uC8FC\uC694 \uB2C8\uC988 ", /*#__PURE__*/React.createElement("span", {
    className: "airec",
    style: {
      marginLeft: '6px'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "11",
    height: "11",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"
  })), "\uBBF8\uB9AC \uCD94\uCC9C")), /*#__PURE__*/React.createElement("div", {
    className: "stack",
    style: {
      gap: '10px'
    }
  }, (window.MIRIRecommend ? window.MIRIRecommend.recommend('park') : []).slice(0, 3).map(r => /*#__PURE__*/React.createElement("div", {
    className: "needrow",
    key: r.key
  }, r.title, /*#__PURE__*/React.createElement("span", {
    className: "needrow-why"
  }, r.reason))))), /*#__PURE__*/React.createElement("div", {
    className: "card",
    style: {
      padding: '20px 22px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "seclabel",
    style: {
      marginBottom: '14px'
    }
  }, "\uCD5C\uADFC \uC811\uCD09 \uC774\uB825"), /*#__PURE__*/React.createElement("div", {
    className: "stack",
    style: {
      gap: '14px'
    }
  }, [['2026.05.12', '정기 점검 · 전화', '특이사항 없음'], ['2026.02.20', '만기연장 안내 · 방문', '서류 보완 후 연장 완료'], ['2025.11.08', '매출 부진 상담 · 전화', '상권 변화 함께 확인']].map((c, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      gap: '11px'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: '8px',
      height: '8px',
      borderRadius: '999px',
      background: 'var(--hairline-strong)',
      flex: 'none',
      marginTop: '6px'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '13.5px',
      fontWeight: 600,
      color: 'var(--ink)'
    }
  }, c[1]), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '12px',
      color: 'var(--muted)',
      marginTop: '2px'
    }
  }, c[0], " \xB7 ", c[2])))))), /*#__PURE__*/React.createElement("div", {
    className: "card",
    style: {
      padding: '20px 22px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "seclabel",
    style: {
      marginBottom: '8px'
    }
  }, "\uB2E4\uC74C \uB2E8\uACC4"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: '13.5px',
      lineHeight: '21px',
      color: 'var(--ink-soft)'
    }
  }, "\uBBF8\uB9AC\uAC00 \uC815\uB9AC\uD55C \uC0C1\uB2F4 \uC900\uBE44 \uB0B4\uC6A9\uC744 \uD655\uC778\uD558\uACE0, \uC0C1\uB2F4\uC5D0\uC11C \uBB34\uC5C7\uC744 \uD568\uAED8 \uD655\uC778\uD560\uC9C0 \uBBF8\uB9AC \uCC59\uACA8\uBCF4\uC138\uC694."), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: '16px'
    }
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "dashboard",
    size: "md",
    fullWidth: true,
    onClick: goPrep
  }, "\uC0C1\uB2F4 \uC900\uBE44 \uBCF4\uAE30 \u2192")))))));
}

/* Mount into #report-mount when 고객 리포트 is active. Standalone copy wins
   (same swap-fresh-node trick as staff-care.app.js). */
(function () {
  let root = null;
  function doMount(el) {
    if (!el) return;
    if (!root) root = ReactDOM.createRoot(el);
    root.render(/*#__PURE__*/React.createElement(Report, null));
  }
  window.MIRIReport = {
    mount: doMount,
    unmount: function () {
      if (root) {
        root.unmount();
        root = null;
      }
    },
    __ready: true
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
})(); } catch (e) { __ds_ns.__errors.push({ path: "report.app.js", error: String((e && e.message) || e) }); }

// staff-care.app.js
try { (() => {
/* MIRI 관계금융 케어 홈 — 목록형 + 상단 4타일 (DS 정렬)
   · 등급색 = DS 신호색(선명): A초록 B앰버 C주황 D빨강
   · 오늘 먼저 볼 고객 = QueueRow식 목록(등급 좌측, 좌측 색띠 없음, hover=회색면)
   · 상단 4타일: 우선 케어 수 / 등급 분포 도넛 / 지역별 우선 케어(전북 지도) / 위험 사유
   · 상세 = 중앙 모달. 알약/투명배경 없음 */
(function () {
  const {
    useState: useStateC,
    useMemo: useMemoC,
    useRef: useRefC,
    useEffect: useEffectC
  } = React;
  const CD = () => window.MIRICareData;
  const TONE = {
    a: 'var(--grade-a)',
    b: 'var(--grade-b)',
    c: 'var(--grade-c)',
    d: 'var(--grade-d)'
  };
  function GradeTag({
    grade,
    big
  }) {
    const m = CD().GRADE_META[grade];
    return /*#__PURE__*/React.createElement("span", {
      className: 'gtag' + (big ? ' big' : '')
    }, /*#__PURE__*/React.createElement("span", {
      className: "gtag-dot",
      style: {
        background: TONE[m.tone]
      }
    }), /*#__PURE__*/React.createElement("span", {
      className: "gtag-l"
    }, grade, " ", m.label));
  }
  function StatusBadge({
    status
  }) {
    const m = CD().STATUS_META[status];
    return /*#__PURE__*/React.createElement("span", {
      className: 'stbadge st-' + m.tone
    }, /*#__PURE__*/React.createElement("i", null), m.label);
  }
  function Delta({
    v
  }) {
    if (v === 0) return /*#__PURE__*/React.createElement("span", {
      className: "ldelta flat"
    }, "\xB10");
    return /*#__PURE__*/React.createElement("span", {
      className: 'ldelta ' + (v > 0 ? 'up' : 'down')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true"
    }, v > 0 ? '▲' : '▼'), Math.abs(v));
  }

  /* 위험점수 12개월 추이 — 라인 차트(Y축 라벨 없이, X축 월 단위) */
  function TrendLine({
    pts,
    tone
  }) {
    const W = 340,
      H = 150,
      padL = 12,
      padR = 12,
      padT = 12,
      padB = 28;
    const innerW = W - padL - padR,
      innerH = H - padT - padB;
    const x = i => padL + i / (pts.length - 1) * innerW;
    const y = v => padT + (1 - v / 100) * innerH;
    const line = pts.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
    const last = pts.length - 1;
    const now = new Date();
    const months = pts.map((_, i) => new Date(now.getFullYear(), now.getMonth() - (pts.length - 1 - i), 1).getMonth() + 1);
    return /*#__PURE__*/React.createElement("div", {
      className: "trend"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: '0 0 ' + W + ' ' + H,
      className: "trend-svg",
      preserveAspectRatio: "xMidYMid meet"
    }, /*#__PURE__*/React.createElement("line", {
      x1: padL,
      y1: y(0),
      x2: W - padR,
      y2: y(0),
      stroke: "var(--hairline-strong)",
      strokeWidth: "1"
    }), /*#__PURE__*/React.createElement("line", {
      x1: padL,
      y1: y(75),
      x2: W - padR,
      y2: y(75),
      stroke: "var(--grade-d)",
      strokeWidth: "1.1",
      strokeDasharray: "4 3"
    }), /*#__PURE__*/React.createElement("text", {
      x: W - padR,
      y: y(75) - 4,
      textAnchor: "end",
      className: "trend-th d"
    }, "D 75"), /*#__PURE__*/React.createElement("line", {
      x1: padL,
      y1: y(55),
      x2: W - padR,
      y2: y(55),
      stroke: "var(--grade-c)",
      strokeWidth: "1.1",
      strokeDasharray: "4 3"
    }), /*#__PURE__*/React.createElement("text", {
      x: W - padR,
      y: y(55) - 4,
      textAnchor: "end",
      className: "trend-th c"
    }, "C 55"), /*#__PURE__*/React.createElement("path", {
      d: line,
      fill: "none",
      stroke: TONE[tone],
      strokeWidth: "2.5",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }), pts.map((v, i) => /*#__PURE__*/React.createElement("circle", {
      key: i,
      cx: x(i),
      cy: y(v),
      r: i === last ? 4 : 2.3,
      fill: i === last ? TONE[tone] : '#fff',
      stroke: TONE[tone],
      strokeWidth: "1.8"
    })), months.map((m, i) => /*#__PURE__*/React.createElement("text", {
      key: 'm' + i,
      x: x(i),
      y: H - 9,
      textAnchor: "middle",
      className: "trend-xl"
    }, m))), /*#__PURE__*/React.createElement("div", {
      className: "trend-xcap"
    }, "\uCD5C\uADFC 12\uAC1C\uC6D4 \xB7 \uC6D4 \uB2E8\uC704"));
  }
  function ShapBars({
    items
  }) {
    const max = Math.max.apply(null, items.map(d => d.impact));
    return /*#__PURE__*/React.createElement("div", {
      className: "shap"
    }, items.map((d, i) => /*#__PURE__*/React.createElement("div", {
      className: "shap-row",
      key: i
    }, /*#__PURE__*/React.createElement("span", {
      className: "shap-name"
    }, d.name), /*#__PURE__*/React.createElement("span", {
      className: "shap-track"
    }, /*#__PURE__*/React.createElement("span", {
      className: 'shap-fill ' + d.dir,
      style: {
        width: d.impact / max * 100 + '%'
      }
    })), /*#__PURE__*/React.createElement("span", {
      className: 'shap-val ' + d.dir
    }, d.dir === 'down' ? '보호' : '+' + d.impact))));
  }

  /* ---------- 목록 행 (DS QueueRow 정렬) ---------- */
  function ListRow({
    b,
    onOpen
  }) {
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "lrow",
      "data-bid": b.id,
      onClick: () => onOpen(b.id)
    }, /*#__PURE__*/React.createElement("span", {
      className: "lrow-grade"
    }, /*#__PURE__*/React.createElement(GradeTag, {
      grade: b.grade,
      big: true
    })), /*#__PURE__*/React.createElement("span", {
      className: "lrow-main"
    }, /*#__PURE__*/React.createElement("span", {
      className: "lrow-top"
    }, /*#__PURE__*/React.createElement("span", {
      className: "lrow-name"
    }, b.name), /*#__PURE__*/React.createElement("span", {
      className: "lrow-sub"
    }, b.owner, " \uC0AC\uC7A5\uB2D8 \xB7 ", b.region, " \xB7 ", b.biz, " \xB7 \uB2F4\uB2F9 ", b.rm)), /*#__PURE__*/React.createElement("span", {
      className: "lrow-reason"
    }, /*#__PURE__*/React.createElement("span", {
      className: 'lrow-rtag g-' + b.grade
    }, REASON_LABEL[b.arche] || '기타'), /*#__PURE__*/React.createElement("span", {
      className: "lrow-rtext"
    }, b.reasons[0]))), /*#__PURE__*/React.createElement("span", {
      className: "lrow-score"
    }, /*#__PURE__*/React.createElement("span", {
      className: "lrow-num"
    }, b.score), /*#__PURE__*/React.createElement(Delta, {
      v: b.delta
    })), /*#__PURE__*/React.createElement("span", {
      className: "lrow-act"
    }, b.action.label), /*#__PURE__*/React.createElement("span", {
      className: "lrow-status"
    }, /*#__PURE__*/React.createElement(StatusBadge, {
      status: b.status
    })));
  }

  /* ---------- 등급 분포 도넛 (크게 + 범례 아래) ---------- */
  function Donut({
    counts,
    total
  }) {
    const segs = ['A', 'B', 'C', 'D'];
    const R = 46,
      C = 2 * Math.PI * R;
    let acc = 0;
    return /*#__PURE__*/React.createElement("div", {
      className: "donut"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 130 130",
      className: "donut-svg",
      "aria-hidden": "true"
    }, /*#__PURE__*/React.createElement("circle", {
      cx: "65",
      cy: "65",
      r: R,
      fill: "none",
      stroke: "#EEF0F2",
      strokeWidth: "16"
    }), /*#__PURE__*/React.createElement("g", {
      transform: "rotate(-90 65 65)"
    }, segs.map(g => {
      const v = counts[g];
      if (!v) return null;
      const frac = v / total,
        dash = frac * C;
      const el = /*#__PURE__*/React.createElement("circle", {
        key: g,
        cx: "65",
        cy: "65",
        r: R,
        fill: "none",
        stroke: TONE[CD().GRADE_META[g].tone],
        strokeWidth: "16",
        strokeDasharray: dash + ' ' + (C - dash),
        strokeDashoffset: -acc * C,
        strokeLinecap: "butt"
      });
      acc += frac;
      return el;
    })), /*#__PURE__*/React.createElement("text", {
      x: "65",
      y: "72",
      textAnchor: "middle",
      className: "donut-c1"
    }, total), /*#__PURE__*/React.createElement("text", {
      x: "65",
      y: "91",
      textAnchor: "middle",
      className: "donut-c2"
    }, "\uB2F4\uB2F9 \uCC28\uC8FC")));
  }
  function GradeLegend({
    counts
  }) {
    return /*#__PURE__*/React.createElement("div", {
      className: "pf-legend"
    }, ['A', 'B', 'C', 'D'].map(g => /*#__PURE__*/React.createElement("span", {
      className: "pf-leg-row",
      key: g
    }, /*#__PURE__*/React.createElement("i", {
      style: {
        background: TONE[CD().GRADE_META[g].tone]
      }
    }), g, " ", CD().GRADE_META[g].label, /*#__PURE__*/React.createElement("b", null, counts[g]))));
  }

  /* ---------- 지역 지도 (전북 · 전남 전환) ---------- */
  function choro(n) {
    return n >= 3 ? 'var(--grade-d)' : n === 2 ? 'var(--grade-c)' : n === 1 ? 'var(--grade-b)' : '#E9ECF1';
  }
  function RegionMap({
    counts
  }) {
    const MAPS = window.MIRI_REGION_MAPS ? [window.MIRI_REGION_MAPS.JB, window.MIRI_REGION_MAPS.GJ, window.MIRI_REGION_MAPS.JN] : [];
    const [idx, setIdx] = React.useState(0);
    const [hover, setHover] = React.useState(null);
    if (!MAPS.length) return null;
    const map = MAPS[idx];
    const countOf = d => map.code === 'JB' ? counts[d.name] || 0 : d.n || 0;
    const total = map.districts.reduce((s, d) => s + countOf(d), 0);
    const active = map.districts.filter(d => countOf(d) > 0).length;
    const go = step => {
      setHover(null);
      setIdx(i => (i + step + MAPS.length) % MAPS.length);
    };
    const hd = hover ? map.districts.find(d => d.name === hover) : null;
    return /*#__PURE__*/React.createElement("div", {
      className: "rmap"
    }, /*#__PURE__*/React.createElement("div", {
      className: "rmap-head"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rmap-title"
    }, "\uC9C0\uC5ED\uBCC4 \uD604\uD669"), /*#__PURE__*/React.createElement("div", {
      className: "rmap-switch"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => go(-1),
      "aria-label": "\uC774\uC804 \uC9C0\uC5ED"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "15",
      height: "15",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.4",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M15 6l-6 6 6 6"
    }))), /*#__PURE__*/React.createElement("span", {
      className: "rmap-region"
    }, map.label), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => go(1),
      "aria-label": "\uB2E4\uC74C \uC9C0\uC5ED"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "15",
      height: "15",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.4",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M9 6l6 6-6 6"
    }))))), /*#__PURE__*/React.createElement("div", {
      className: "rmap-stage"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 320 300",
      className: "rmap-svg",
      onMouseLeave: () => setHover(null)
    }, map.districts.map(d => {
      const n = countOf(d);
      const on = n > 0;
      const isHover = hover === d.name;
      return /*#__PURE__*/React.createElement("g", {
        key: d.name,
        onMouseEnter: () => setHover(d.name),
        className: "rmap-g"
      }, d.rings.map((pts, ri) => /*#__PURE__*/React.createElement("polygon", {
        key: ri,
        points: pts,
        fill: on ? choro(n) : '#E8EBEF',
        className: 'rmap-area' + (on ? ' on' : ' off') + (isHover ? ' hl' : '')
      })));
    }), map.districts.map(d => {
      const n = countOf(d);
      if (!n || hover === d.name) return null;
      return /*#__PURE__*/React.createElement("text", {
        key: 'n' + d.name,
        x: d.cx,
        y: d.cy + 3.5,
        textAnchor: "middle",
        className: 'rmap-num' + (n >= 2 ? ' lt' : ''),
        style: {
          pointerEvents: 'none'
        }
      }, n);
    }), hd && (() => {
      const w = Math.max(54, hd.name.length * 11 + 30);
      return /*#__PURE__*/React.createElement("g", {
        style: {
          pointerEvents: 'none'
        }
      }, /*#__PURE__*/React.createElement("rect", {
        x: hd.cx - w / 2,
        y: hd.cy - 14,
        width: w,
        height: "21",
        rx: "5",
        className: "rmap-tip-bg"
      }), /*#__PURE__*/React.createElement("text", {
        x: hd.cx,
        y: hd.cy + 0.5,
        textAnchor: "middle",
        className: "rmap-tip-txt"
      }, hd.name, " \xB7 ", countOf(hd)));
    })()), /*#__PURE__*/React.createElement("div", {
      className: "rmap-read"
    }, "\uC6B0\uC120 ", /*#__PURE__*/React.createElement("b", null, active), "\uAC1C \uAD6C\uC5ED \xB7 ", total, "\uAC74")), /*#__PURE__*/React.createElement("div", {
      className: "rmap-legend"
    }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
      style: {
        background: '#E9ECF1'
      }
    }), "0"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
      style: {
        background: 'var(--grade-b)'
      }
    }), "1"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
      style: {
        background: 'var(--grade-c)'
      }
    }), "2"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
      style: {
        background: 'var(--grade-d)'
      }
    }), "3+")));
  }

  /* ---------- 위험 사유 타일 ---------- */
  const REASON_LABEL = {
    cashgap: '자금 공백',
    sales: '매출 급감',
    cost: '고정비 부담',
    settle: '정산 지연',
    seasonal: '계절 둔화',
    card: '한도 근접',
    newstore: '개업 초기',
    stable: '안정'
  };
  function RiskReasons({
    cdList
  }) {
    const m = {};
    cdList.forEach(b => {
      const k = REASON_LABEL[b.arche] || '기타';
      m[k] = (m[k] || 0) + 1;
    });
    const rows = Object.keys(m).map(k => [k, m[k]]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const max = Math.max.apply(null, rows.map(r => r[1])) || 1;
    return /*#__PURE__*/React.createElement("div", {
      className: "rzn"
    }, rows.map((r, i) => /*#__PURE__*/React.createElement("div", {
      className: "rzn-row",
      key: i
    }, /*#__PURE__*/React.createElement("span", {
      className: "rzn-k"
    }, r[0]), /*#__PURE__*/React.createElement("span", {
      className: "rzn-track"
    }, /*#__PURE__*/React.createElement("span", {
      className: "rzn-fill",
      style: {
        width: r[1] / max * 100 + '%'
      }
    })), /*#__PURE__*/React.createElement("span", {
      className: "rzn-v"
    }, r[1]))));
  }

  /* ---------- 중앙 상세 모달 ---------- */
  function EvLine({
    cat,
    items
  }) {
    return /*#__PURE__*/React.createElement("div", {
      className: "ev3"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ev3-cat"
    }, cat), /*#__PURE__*/React.createElement("div", {
      className: "ev3-rows"
    }, items.map((it, i) => /*#__PURE__*/React.createElement("div", {
      className: "ev3-row",
      key: i
    }, /*#__PURE__*/React.createElement("span", {
      className: "ev3-k"
    }, it[0]), /*#__PURE__*/React.createElement("span", {
      className: "ev3-v"
    }, it[1])))));
  }
  function DetailModal({
    b,
    open,
    onClose,
    onConfirm,
    onPrep,
    onAction,
    comment,
    setComment
  }) {
    useEffectC(() => {
      const k = e => {
        if (e.key === 'Escape') onClose();
      };
      if (open) document.addEventListener('keydown', k);
      return () => document.removeEventListener('keydown', k);
    }, [open, onClose]);
    if (!b) return /*#__PURE__*/React.createElement("div", {
      className: 'modal-wrap' + (open ? ' open' : ''),
      style: {
        display: open ? 'flex' : 'none'
      },
      "aria-hidden": "true"
    });
    const f = b.forecast,
      TY = {
        loan: '대출',
        gov: '정부지원',
        extend: '만기연장',
        restart: '재기지원'
      },
      ev = b.evidence;
    return /*#__PURE__*/React.createElement("div", {
      className: 'modal-wrap' + (open ? ' open' : ''),
      role: "dialog",
      "aria-modal": "true",
      "aria-label": b.name + ' 상세'
    }, /*#__PURE__*/React.createElement("div", {
      className: "modal-scrim",
      onClick: onClose
    }), /*#__PURE__*/React.createElement("div", {
      className: "modal"
    }, /*#__PURE__*/React.createElement("div", {
      className: "modal-head"
    }, /*#__PURE__*/React.createElement("div", {
      className: "modal-id"
    }, /*#__PURE__*/React.createElement("div", {
      className: "modal-name"
    }, b.name, " ", /*#__PURE__*/React.createElement(GradeTag, {
      grade: b.grade,
      big: true
    })), /*#__PURE__*/React.createElement("div", {
      className: "modal-sub"
    }, b.owner, " \uC0AC\uC7A5\uB2D8 \xB7 ", b.store, " \xB7 ", b.biz, " \xB7 \uB2F4\uB2F9 ", b.rm)), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "modal-x",
      onClick: onClose,
      "aria-label": "\uB2EB\uAE30"
    }, /*#__PURE__*/React.createElement("svg", {
      viewBox: "0 0 24 24",
      width: "22",
      height: "22",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M6 6l12 12M18 6L6 18"
    })))), /*#__PURE__*/React.createElement("div", {
      className: "modal-body"
    }, (() => {
      const q = CD().getAppRequests()[b.id];
      if (!q) return null;
      return /*#__PURE__*/React.createElement("div", {
        className: "m-appreq"
      }, /*#__PURE__*/React.createElement("span", {
        className: "m-appreq-ico"
      }, /*#__PURE__*/React.createElement("svg", {
        viewBox: "0 0 24 24",
        width: "15",
        height: "15",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "2",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }, /*#__PURE__*/React.createElement("rect", {
        x: "6",
        y: "2.5",
        width: "12",
        height: "19",
        rx: "2.5"
      }), /*#__PURE__*/React.createElement("path", {
        d: "M11 18.5h2"
      }))), /*#__PURE__*/React.createElement("div", {
        className: "m-appreq-b"
      }, /*#__PURE__*/React.createElement("div", {
        className: "m-appreq-h"
      }, /*#__PURE__*/React.createElement("b", null, "\uACE0\uAC1D\uC571\uC5D0\uC11C \uC0C1\uB2F4 \uC2E0\uCCAD"), " \xB7 ", q.at, " \xB7 ", q.topic), /*#__PURE__*/React.createElement("div", {
        className: "m-appreq-msg"
      }, "\u201C", q.msg, "\u201D")));
    })(), /*#__PURE__*/React.createElement("div", {
      className: "m-ai"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-ai-h"
    }, /*#__PURE__*/React.createElement("span", {
      className: "m-ai-mk"
    }, "AI \uD574\uC11D"), /*#__PURE__*/React.createElement("span", {
      className: "m-ai-care"
    }, b.gradeMeta.care, " \xB7 \uC608\uC0C1 \uC704\uD5D8 ", b.horizon)), /*#__PURE__*/React.createElement("div", {
      className: "m-ai-t"
    }, b.ai)), /*#__PURE__*/React.createElement("div", {
      className: "modal-cols"
    }, /*#__PURE__*/React.createElement("div", {
      className: "modal-col"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-risk"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-risk-score"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-risk-num"
    }, b.score), /*#__PURE__*/React.createElement("div", {
      className: 'm-risk-d ' + (b.delta > 0 ? 'up' : b.delta < 0 ? 'down' : '')
    }, b.delta > 0 ? '▲' : b.delta < 0 ? '▼' : '±', Math.abs(b.delta))), /*#__PURE__*/React.createElement("div", {
      className: "m-fore"
    }, [['3개월', f.m3], ['6개월', f.m6], ['12개월', f.m12]].map((p, i) => /*#__PURE__*/React.createElement("div", {
      className: "m-ff",
      key: i
    }, /*#__PURE__*/React.createElement("span", {
      className: "m-ff-k"
    }, p[0]), /*#__PURE__*/React.createElement("span", {
      className: "m-ff-v"
    }, p[1]))))), /*#__PURE__*/React.createElement("div", {
      className: "m-sec",
      "data-tour": "m-trend"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-l"
    }, "\uCD5C\uADFC 12\uAC1C\uC6D4 \uC704\uD5D8\uC810\uC218 \uCD94\uC774"), /*#__PURE__*/React.createElement(TrendLine, {
      pts: b.trend,
      tone: b.gradeMeta.tone
    })), /*#__PURE__*/React.createElement("div", {
      className: "m-sec",
      "data-tour": "m-evidence"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-l"
    }, "\uADFC\uAC70"), /*#__PURE__*/React.createElement(EvLine, {
      cat: "\uB9E4\uCD9C",
      items: ev.sales.map(r => [r[0], r[1]])
    }), /*#__PURE__*/React.createElement(EvLine, {
      cat: "\uC0C1\uAD8C",
      items: ev.market.map(r => [r[0], r[1]])
    }), /*#__PURE__*/React.createElement(EvLine, {
      cat: "\uAE08\uC735\uD589\uD0DC",
      items: ev.finance.map(r => [r[0], r[1]])
    }))), /*#__PURE__*/React.createElement("div", {
      className: "modal-col"
    }, b.finance.length > 0 && /*#__PURE__*/React.createElement("div", {
      className: "m-sec",
      "data-tour": "m-finance"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-l"
    }, "\uB9DE\uCDA4 \uAE08\uC735\uC9C0\uC6D0 \uC81C\uC548 ", /*#__PURE__*/React.createElement("span", {
      className: "m-l-mk"
    }, "\uBBF8\uB9AC \uCD94\uCC9C")), /*#__PURE__*/React.createElement("div", {
      className: "m-recs"
    }, b.finance.map(r => /*#__PURE__*/React.createElement("div", {
      className: 'm-rec' + (r.lead ? ' lead' : ''),
      key: r.key
    }, /*#__PURE__*/React.createElement("span", {
      className: 'm-rec-tag t-' + r.type
    }, TY[r.type]), /*#__PURE__*/React.createElement("div", {
      className: "m-rec-body"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-rec-title"
    }, r.title, r.lead && /*#__PURE__*/React.createElement("span", {
      className: "m-rec-lead"
    }, "\uC6B0\uC120")), /*#__PURE__*/React.createElement("div", {
      className: "m-rec-why"
    }, r.reason)))))), /*#__PURE__*/React.createElement("div", {
      className: "m-sec"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-l"
    }, "\uC704\uD5D8 \uC694\uC778 Top 5 ", /*#__PURE__*/React.createElement("span", {
      className: "m-l-sub"
    }, "SHAP")), /*#__PURE__*/React.createElement(ShapBars, {
      items: b.shap
    })), /*#__PURE__*/React.createElement("div", {
      className: "m-sec"
    }, /*#__PURE__*/React.createElement("div", {
      className: "m-l"
    }, "\uC9C1\uC6D0 \uCF54\uBA58\uD2B8"), /*#__PURE__*/React.createElement("textarea", {
      className: "m-comment",
      rows: 2,
      value: comment,
      onChange: e => setComment(e.target.value),
      placeholder: "\uC608: \uACB0\uC81C \uC9D1\uC911 \uAD6C\uAC04 \uD655\uC778 \uD6C4 \uC0C1\uD658\uC77C \uC870\uC815\uC548 \uC6B0\uC120 \uC81C\uC2DC."
    }))))), /*#__PURE__*/React.createElement("div", {
      className: "modal-foot"
    }, /*#__PURE__*/React.createElement("span", {
      className: "modal-foot-note"
    }, /*#__PURE__*/React.createElement("i", null), "\uACE0\uAC1D \uC2B9\uC778 \uC804 \uC790\uB3D9 \uBC1C\uC1A1\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4"), /*#__PURE__*/React.createElement("span", {
      className: "modal-foot-r"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "mbtn sec",
      onClick: onConfirm
    }, "\uD655\uC778 \uC644\uB8CC"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "mbtn primary",
      onClick: onPrep
    }, "\uC0C1\uB2F4 \uC900\uBE44\uB85C \u2192")))));
  }
  function Toast({
    msg,
    on
  }) {
    return /*#__PURE__*/React.createElement("div", {
      className: 'toast' + (on ? ' on' : ''),
      role: "status",
      "aria-live": "polite"
    }, msg);
  }

  /* ---------- App ---------- */
  function App() {
    const dThresh = CD().DEFAULTS.dThresh;
    const [filter, setFilter] = useStateC('attn');
    const [openId, setOpenId] = useStateC(null);
    const [modalOpen, setModalOpen] = useStateC(false);
    const [statuses, setStatuses] = useStateC({});
    const [comments, setComments] = useStateC({});
    const [reqExpanded, setReqExpanded] = useStateC(false);
    const [toast, setToast] = useStateC({
      msg: '',
      on: false
    });
    const toastT = useRefC(null),
      closeT = useRefC(null);
    const showToast = msg => {
      setToast({
        msg,
        on: true
      });
      clearTimeout(toastT.current);
      toastT.current = setTimeout(() => setToast(t => ({
        ...t,
        on: false
      })), 2400);
    };
    const list = useMemoC(() => CD().list(dThresh).map(b => ({
      ...b,
      status: statuses[b.id] || b.status,
      statusMeta: CD().STATUS_META[statuses[b.id] || b.status]
    })), [dThresh, statuses]);
    const g = b => CD().gradeOf(b.score, dThresh);
    const cnt = useMemoC(() => {
      const c = {
        A: 0,
        B: 0,
        C: 0,
        D: 0
      };
      list.forEach(b => c[g(b)]++);
      return c;
    }, [list]);
    const cdList = useMemoC(() => list.filter(b => g(b) === 'C' || g(b) === 'D'), [list]);
    const regionCounts = useMemoC(() => {
      const m = {};
      cdList.forEach(b => m[b.region] = (m[b.region] || 0) + 1);
      return m;
    }, [cdList]);
    const FILTERS = [['attn', '주목'], ['mine', '내 담당'], ['all', '전체'], ['D', 'D 우선'], ['C', 'C 주의'], ['B', 'B 양호'], ['A', 'A 안정']];
    const fcount = useMemoC(() => ({
      attn: list.filter(b => g(b) === 'C' || g(b) === 'D' || b.delta >= 6 || b.status === 'reopen').length,
      mine: list.filter(b => b.rm === '김상담').length,
      all: list.length,
      D: cnt.D,
      C: cnt.C,
      B: cnt.B,
      A: cnt.A
    }), [list, cnt, cdList]);
    const focus = useMemoC(() => {
      let r;
      if (filter === 'mine') r = list.filter(b => b.rm === '김상담');else if (filter === 'D') r = list.filter(b => g(b) === 'D');else if (filter === 'C') r = list.filter(b => g(b) === 'C');else if (filter === 'B') r = list.filter(b => g(b) === 'B');else if (filter === 'A') r = list.filter(b => g(b) === 'A');else if (filter === 'all') r = list.slice();else r = list.filter(b => g(b) === 'C' || g(b) === 'D' || b.delta >= 6 || b.status === 'reopen');
      return r.slice().sort((a, b) => b.score - a.score);
    }, [list, filter]);
    const openDetail = id => {
      clearTimeout(closeT.current);
      setOpenId(id);
      setModalOpen(true);
    };
    const closeDetail = () => {
      setModalOpen(false);
      closeT.current = setTimeout(() => setOpenId(null), 220);
    };
    const current = openId ? list.find(b => b.id === openId) : null;
    const confirm = () => {
      if (!current) return;
      setStatuses(s => ({
        ...s,
        [current.id]: 'confirmed'
      }));
      showToast(current.name + ' · 확인 완료');
    };
    const goPrep = () => {
      if (current) {
        CD().setCase(current.id);
        setStatuses(s => ({
          ...s,
          [current.id]: 'preparing'
        }));
      }
      closeDetail();
      const btn = document.querySelector('[data-go="prep"]');
      if (btn) setTimeout(() => btn.click(), 120);
    };
    const makeAction = () => {
      if (current) {
        CD().setCase(current.id);
        setStatuses(s => ({
          ...s,
          [current.id]: 'preparing'
        }));
      }
      closeDetail();
      const btn = document.querySelector('[data-go="prep"]');
      if (btn) setTimeout(() => btn.click(), 120);
    };
    const setComment = v => {
      if (current) setComments(c => ({
        ...c,
        [current.id]: v
      }));
    };
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "care-head"
    }, /*#__PURE__*/React.createElement("h1", null, "\uACE0\uAC1D \uCF00\uC5B4 \uD648"), /*#__PURE__*/React.createElement("p", null, "\uB2F4\uB2F9 \uCC28\uC8FC \uC804\uCCB4\uB97C \uD55C\uB208\uC5D0 \uBCF4\uACE0, \uC624\uB298 \uBA3C\uC800 \uBCFC \uACE0\uAC1D\uC744 \uCD94\uB824 \uC0C1\uC138 \uADFC\uAC70\uB97C \uD655\uC778\uD558\uC138\uC694. \uBAA8\uB4E0 \uC5F0\uB77D\xB7\uC9C0\uC6D0\uC740 \uC9C1\uC6D0 \uAC80\uD1A0 \uD6C4 \uC9C4\uD589\uB429\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement("div", {
      className: "tiles tiles-2"
    }, /*#__PURE__*/React.createElement("div", {
      className: "tile tile-portfolio"
    }, /*#__PURE__*/React.createElement("div", {
      className: "tile-h"
    }, "\uC624\uB298\uC758 \uCF00\uC5B4 \uD604\uD669 ", /*#__PURE__*/React.createElement("span", {
      className: "tile-hs"
    }, "\uB2F4\uB2F9 ", list.length, "\uACF3")), /*#__PURE__*/React.createElement("div", {
      className: "pf-2x2"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pf-left"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pf-q pf-q-donut"
    }, /*#__PURE__*/React.createElement(Donut, {
      counts: cnt,
      total: list.length
    })), /*#__PURE__*/React.createElement("div", {
      className: "pf-q pf-q-head"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pf-headline-n"
    }, cnt.C + cnt.D), /*#__PURE__*/React.createElement("span", {
      className: "pf-headline-l"
    }, "\uC774\uBC88 \uC8FC", /*#__PURE__*/React.createElement("br", null), "\uC6B0\uC120 \uCF00\uC5B4", /*#__PURE__*/React.createElement("em", {
      className: "pf-headline-dc"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pf-dc"
    }, /*#__PURE__*/React.createElement("i", {
      className: "vf-ndot t-d"
    }), "D ", cnt.D), /*#__PURE__*/React.createElement("span", {
      className: "pf-dc"
    }, /*#__PURE__*/React.createElement("i", {
      className: "vf-ndot t-c"
    }), "C ", cnt.C))))), /*#__PURE__*/React.createElement("div", {
      className: "pf-right"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pf-q pf-q-legend"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pf-col-h"
    }, "\uB4F1\uAE09 \uBD84\uD3EC"), /*#__PURE__*/React.createElement(GradeLegend, {
      counts: cnt
    })), /*#__PURE__*/React.createElement("div", {
      className: "pf-q pf-q-reasons pf-reasons"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pf-col-h"
    }, "\uC8FC\uC694 \uC704\uD5D8 \uC0AC\uC720 ", /*#__PURE__*/React.createElement("span", null, "C\xB7D")), /*#__PURE__*/React.createElement(RiskReasons, {
      cdList: cdList
    }))))), /*#__PURE__*/React.createElement("div", {
      className: "tile tile-map"
    }, /*#__PURE__*/React.createElement(RegionMap, {
      counts: regionCounts
    }))), (() => {
      const reqs = CD().getAppRequests();
      const reqList = list.filter(b => reqs[b.id]).sort((a, b) => b.score - a.score);
      if (!reqList.length) return null;
      const BASE = 6;
      const shown = reqExpanded ? reqList : reqList.slice(0, BASE);
      const extra = reqList.length - BASE;
      const canExpand = !reqExpanded && extra > 0;
      return /*#__PURE__*/React.createElement("div", {
        className: "appreq"
      }, /*#__PURE__*/React.createElement("div", {
        className: "appreq-h"
      }, /*#__PURE__*/React.createElement("span", {
        className: "appreq-title"
      }, /*#__PURE__*/React.createElement("span", {
        className: "appreq-ico"
      }, /*#__PURE__*/React.createElement("svg", {
        viewBox: "0 0 24 24",
        width: "15",
        height: "15",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "2",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }, /*#__PURE__*/React.createElement("rect", {
        x: "6",
        y: "2.5",
        width: "12",
        height: "19",
        rx: "2.5"
      }), /*#__PURE__*/React.createElement("path", {
        d: "M11 18.5h2"
      }))), "\uACE0\uAC1D\uC571\uC5D0\uC11C \uB4E4\uC5B4\uC628 \uC0C1\uB2F4 \uC2E0\uCCAD", /*#__PURE__*/React.createElement("span", {
        className: "appreq-cnt"
      }, reqList.length, "\uAC74")), /*#__PURE__*/React.createElement("span", {
        className: "appreq-sub"
      }, "\uACE0\uAC1D\uC774 \uC9C1\uC811 \uC2E0\uCCAD\uD588\uC5B4\uC694 \xB7 \uBC14\uB85C \uC0C1\uB2F4\uC744 \uC900\uBE44\uD558\uC138\uC694")), /*#__PURE__*/React.createElement("div", {
        className: "appreq-list"
      }, shown.map(b => {
        const q = reqs[b.id];
        return /*#__PURE__*/React.createElement("div", {
          className: "appreq-card",
          key: b.id
        }, /*#__PURE__*/React.createElement("div", {
          className: "appreq-top"
        }, /*#__PURE__*/React.createElement(GradeTag, {
          grade: b.grade,
          big: true
        }), /*#__PURE__*/React.createElement("span", {
          className: "appreq-at"
        }, q.at)), /*#__PURE__*/React.createElement("div", {
          className: "appreq-nm"
        }, b.name), /*#__PURE__*/React.createElement("div", {
          className: "appreq-topic"
        }, q.topic), /*#__PURE__*/React.createElement("div", {
          className: "appreq-msg"
        }, "\u201C", q.msg, "\u201D"), /*#__PURE__*/React.createElement("div", {
          className: "appreq-acts"
        }, /*#__PURE__*/React.createElement("button", {
          type: "button",
          className: "appreq-btn ghost",
          onClick: () => openDetail(b.id)
        }, "\uADFC\uAC70 \uBCF4\uAE30"), /*#__PURE__*/React.createElement("button", {
          type: "button",
          className: "appreq-btn primary",
          onClick: () => {
            CD().setCase(b.id);
            setStatuses(s => ({
              ...s,
              [b.id]: 'preparing'
            }));
            const btn = document.querySelector('[data-go="prep"]');
            if (btn) setTimeout(() => btn.click(), 60);
          }
        }, "\uC0C1\uB2F4 \uC900\uBE44 \u2192")));
      })), canExpand && /*#__PURE__*/React.createElement("div", {
        className: "appreq-more"
      }, /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "appreq-more-btn",
        onClick: () => setReqExpanded(true)
      }, "\uC2E0\uCCAD ", extra, "\uAC74 \uB354\uBCF4\uAE30", /*#__PURE__*/React.createElement("svg", {
        viewBox: "0 0 24 24",
        width: "14",
        height: "14",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "2.4",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }, /*#__PURE__*/React.createElement("path", {
        d: "M6 9l6 6 6-6"
      })))), reqExpanded && reqList.length > BASE && /*#__PURE__*/React.createElement("div", {
        className: "appreq-more"
      }, /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "appreq-more-btn",
        onClick: () => setReqExpanded(false)
      }, "\uC811\uAE30", /*#__PURE__*/React.createElement("svg", {
        viewBox: "0 0 24 24",
        width: "14",
        height: "14",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "2.4",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }, /*#__PURE__*/React.createElement("path", {
        d: "M18 15l-6-6-6 6"
      })))));
    })(), /*#__PURE__*/React.createElement("div", {
      className: "listwrap"
    }, /*#__PURE__*/React.createElement("div", {
      className: "cl-head"
    }, /*#__PURE__*/React.createElement("h2", null, "\uC624\uB298 \uBA3C\uC800 \uBCFC \uACE0\uAC1D"), /*#__PURE__*/React.createElement("span", {
      className: "cl-count"
    }, focus.length, "\uACF3")), /*#__PURE__*/React.createElement("div", {
      className: "focus-filters"
    }, FILTERS.map(ff => /*#__PURE__*/React.createElement("button", {
      key: ff[0],
      type: "button",
      className: 'ffilter' + (filter === ff[0] ? ' on' : ''),
      onClick: () => setFilter(ff[0])
    }, ff[1], /*#__PURE__*/React.createElement("span", {
      className: "ffilter-n"
    }, fcount[ff[0]])))), /*#__PURE__*/React.createElement("div", {
      className: "list"
    }, /*#__PURE__*/React.createElement("div", {
      className: "list-head"
    }, /*#__PURE__*/React.createElement("span", null, "\uB4F1\uAE09"), /*#__PURE__*/React.createElement("span", null, "\uACE0\uAC1D \xB7 \uC0AC\uC720"), /*#__PURE__*/React.createElement("span", {
      className: "lh-c"
    }, "\uC704\uD5D8\uC810\uC218"), /*#__PURE__*/React.createElement("span", null, "\uCD94\uCC9C \uCF00\uC5B4"), /*#__PURE__*/React.createElement("span", null, "\uC0C1\uD0DC")), focus.length ? focus.map(b => /*#__PURE__*/React.createElement(ListRow, {
      key: b.id,
      b: b,
      onOpen: openDetail
    })) : /*#__PURE__*/React.createElement("div", {
      className: "list-empty"
    }, "\uD574\uB2F9 \uC870\uAC74\uC758 \uCC28\uC8FC\uAC00 \uC5C6\uC5B4\uC694.")), /*#__PURE__*/React.createElement("div", {
      className: "care-foot"
    }, /*#__PURE__*/React.createElement("span", {
      className: "care-foot-dot"
    }), "\uC704\uD5D8\uC810\uC218\uB294 \uB9E4\uCD9C\xB7\uC815\uC0B0\xB7\uC0C1\uAD8C\xB7\uAE08\uC735\uD589\uD0DC \uBCC0\uD654 \uAE30\uBC18\uC758 \uC5C5\uBB34 \uBCF4\uC870 \uC9C0\uD45C\uC774\uBA70 \uC790\uB3D9 \uD310\uC815\uC774 \uC544\uB2D9\uB2C8\uB2E4. \uD589\uC744 \uB204\uB974\uBA74 \uADFC\uAC70\uC640 \uCF00\uC5B4 \uC561\uC158\uC774 \uC5F4\uB9BD\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement(DetailModal, {
      b: current,
      open: modalOpen,
      onClose: closeDetail,
      onConfirm: confirm,
      onPrep: goPrep,
      onAction: makeAction,
      comment: current ? comments[current.id] || '' : '',
      setComment: setComment
    }), /*#__PURE__*/React.createElement(Toast, {
      msg: toast.msg,
      on: toast.on
    }));
  }
  (function () {
    let root = null;
    function doMount(el) {
      if (!el) return;
      if (!root) root = ReactDOM.createRoot(el);
      root.render(/*#__PURE__*/React.createElement(App, null));
    }
    window.MIRICare = {
      mount: doMount,
      unmount: function () {
        if (root) {
          root.unmount();
          root = null;
        }
      },
      __ready: true
    };
    var existing = document.getElementById('care-mount');
    if (existing && existing.parentNode) {
      var fresh = document.createElement('div');
      fresh.id = 'care-mount';
      fresh.className = existing.className;
      existing.parentNode.replaceChild(fresh, existing);
      doMount(fresh);
    }
  })();
})();
})(); } catch (e) { __ds_ns.__errors.push({ path: "staff-care.app.js", error: String((e && e.message) || e) }); }

// ui_kits/customer-app/app.jsx
try { (() => {
/* MIRI customer-app — shell: 전북은행-style top bar, phone frame, bottom tabs. */
const {
  ScreenOnboard,
  ScreenSignal,
  ScreenFlow,
  ScreenSupport,
  ScreenConsult,
  ScreenConsent
} = window;
const TABS = [{
  id: 'signal',
  label: '시그널',
  glyph: '◎'
}, {
  id: 'flow',
  label: '대시보드',
  glyph: '◧'
}, {
  id: 'support',
  label: '금융',
  glyph: '₩'
}, {
  id: 'consent',
  label: '내정보',
  glyph: '◔'
}];
function TopBar({
  title
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      height: 52,
      flex: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 16px',
      background: 'var(--miri-primary-bank)',
      color: '#fff'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      letterSpacing: '-0.01em'
    }
  }, "\uC804\uBD81\uC740\uD589"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      opacity: 0.8
    }
  }, "\u203A"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      opacity: 0.95
    }
  }, title)), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      opacity: 0.85
    }
  }, "MiRi"));
}
function BottomTabs({
  active,
  go
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      display: 'flex',
      borderTop: '1px solid var(--miri-hairline)',
      background: '#fff',
      paddingBottom: 6
    }
  }, TABS.map(t => {
    const on = active === t.id;
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      onClick: () => go(t.id),
      style: {
        flex: 1,
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        padding: '10px 0 6px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 18,
        lineHeight: 1,
        color: on ? 'var(--miri-primary)' : 'var(--miri-muted)'
      }
    }, t.glyph), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        fontWeight: on ? 700 : 500,
        color: on ? 'var(--miri-primary)' : 'var(--miri-muted)'
      }
    }, t.label));
  }));
}
const TITLES = {
  onboard: '가게 코치',
  signal: '시그널',
  flow: '가게 흐름',
  support: '금융 지원',
  consult: '상담 연결',
  consent: '내 정보'
};
function App() {
  const [screen, setScreen] = React.useState('onboard');
  const scrollRef = React.useRef(null);
  const go = s => {
    setScreen(s);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };
  const body = {
    onboard: /*#__PURE__*/React.createElement(ScreenOnboard, {
      go: go
    }),
    signal: /*#__PURE__*/React.createElement(ScreenSignal, {
      go: go
    }),
    flow: /*#__PURE__*/React.createElement(ScreenFlow, {
      go: go
    }),
    support: /*#__PURE__*/React.createElement(ScreenSupport, {
      go: go
    }),
    consult: /*#__PURE__*/React.createElement(ScreenConsult, {
      go: go
    }),
    consent: /*#__PURE__*/React.createElement(ScreenConsent, {
      go: go
    })
  }[screen];
  const showChrome = screen !== 'onboard';
  const tabActive = ['signal', 'flow', 'support', 'consent'].includes(screen) ? screen : 'signal';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      background: 'var(--miri-surface-cool)',
      padding: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 390,
      height: 800,
      borderRadius: 30,
      background: 'var(--miri-surface)',
      padding: 1,
      boxShadow: '0 0 0 1px var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      borderRadius: 29,
      overflow: 'hidden',
      background: 'var(--miri-surface)',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 28,
      flex: 'none',
      background: showChrome ? 'var(--miri-primary-bank)' : 'var(--miri-surface-warm)',
      color: showChrome ? '#fff' : 'var(--miri-ink)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 18px',
      fontSize: 12,
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement("span", null, "9:41"), /*#__PURE__*/React.createElement("span", {
    style: {
      opacity: 0.85
    }
  }, "5G \xB7 \u25AE\u25AE\u25AE")), showChrome && /*#__PURE__*/React.createElement(TopBar, {
    title: TITLES[screen]
  }), /*#__PURE__*/React.createElement("div", {
    ref: scrollRef,
    style: {
      flex: 1,
      overflowY: 'auto',
      overflowX: 'hidden'
    }
  }, body), showChrome && /*#__PURE__*/React.createElement(BottomTabs, {
    active: tabActive,
    go: go
  }))));
}
ReactDOM.createRoot(document.getElementById('root')).render(/*#__PURE__*/React.createElement(App, null));
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/customer-app/app.jsx", error: String((e && e.message) || e) }); }

// ui_kits/customer-app/primitives.jsx
try { (() => {
/* MIRI customer-app — shared presentational primitives.
   Mirror the canonical components/ definitions, styled via styles.css tokens,
   kept inline so this click-through runs standalone anywhere. */

function CBadge({
  state = 'safe',
  children
}) {
  const tones = {
    safe: ['var(--miri-safe)', 'var(--miri-safe-text)'],
    watch: ['var(--miri-watch)', 'var(--miri-watch-text)'],
    caution: ['var(--miri-caution)', 'var(--miri-caution-text)'],
    risk: ['var(--miri-consult)', 'var(--miri-consult-text)'] // calm bank blue, never red
  };
  const copy = {
    safe: '좋아요',
    watch: '살펴볼 점',
    caution: '이번 주 확인',
    risk: '도움 필요 신호'
  };
  const [line, fg] = tones[state] || tones.safe;
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      background: 'var(--miri-surface)',
      color: fg,
      padding: '4px 11px',
      borderRadius: 999,
      border: `1.5px solid ${line}`,
      fontSize: 12,
      fontWeight: 600,
      letterSpacing: '0.01em'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 999,
      background: line
    }
  }), children || copy[state]);
}
function CChip({
  kind = 'source',
  children
}) {
  const labels = {
    source: '출처',
    consent: '동의 범위',
    evidence: '근거',
    updated: '최근 업데이트',
    approval: '직원 승인',
    review: '직원 검토',
    ai: '직원 검토'
  };
  const label = labels[kind] || labels.source;
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      background: 'transparent',
      border: '1px solid var(--miri-hairline-strong)',
      color: 'var(--miri-muted)',
      padding: '5px 11px',
      borderRadius: 999,
      fontSize: 12,
      lineHeight: 1.5
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 4,
      height: 4,
      borderRadius: 999,
      background: 'var(--miri-hairline-strong)',
      flex: 'none'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      color: 'var(--miri-ink-soft)'
    }
  }, label), /*#__PURE__*/React.createElement("span", null, children));
}
function CButton({
  children,
  variant = 'primary',
  full = false,
  onClick,
  style
}) {
  const v = {
    primary: {
      background: 'var(--miri-primary)',
      color: '#fff',
      border: '1px solid transparent',
      boxShadow: 'var(--shadow-action)'
    },
    secondary: {
      background: '#fff',
      color: 'var(--miri-ink)',
      border: '1px solid var(--miri-hairline-strong)'
    },
    ghost: {
      background: 'transparent',
      color: 'var(--miri-primary-action)',
      border: '1px solid transparent'
    }
  }[variant];
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      fontFamily: 'var(--font-ui)',
      height: 52,
      padding: '0 20px',
      width: full ? '100%' : 'auto',
      borderRadius: 'var(--radius-lg)',
      fontSize: 16,
      fontWeight: 600,
      letterSpacing: '-0.01em',
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      transition: 'filter 120ms ease',
      ...v,
      ...style
    },
    onMouseDown: e => e.currentTarget.style.filter = 'brightness(0.96)',
    onMouseUp: e => e.currentTarget.style.filter = 'none',
    onMouseLeave: e => e.currentTarget.style.filter = 'none'
  }, children);
}
function CCard({
  children,
  style,
  onClick
}) {
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    style: {
      background: 'var(--miri-surface)',
      border: '1px solid var(--miri-hairline)',
      borderRadius: 'var(--radius-xl)',
      boxShadow: 'var(--shadow-card)',
      padding: 20,
      ...style
    }
  }, children);
}

/* Full customer signal card with the fixed MIRI structure. */
function CSignalCard({
  state,
  title,
  reasons = [],
  evidence = [],
  ctaLabel,
  onCta,
  secondaryLabel,
  onSecondary
}) {
  return /*#__PURE__*/React.createElement(CCard, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(CBadge, {
    state: state
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 20,
      lineHeight: '28px',
      fontWeight: 700,
      letterSpacing: '-0.01em',
      color: 'var(--miri-ink)',
      textWrap: 'pretty'
    }
  }, title), reasons.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, reasons.map((r, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      gap: 8,
      fontSize: 14,
      lineHeight: '21px',
      color: 'var(--miri-ink-soft)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--miri-primary-action)'
    }
  }, "\xB7"), /*#__PURE__*/React.createElement("span", {
    style: {
      textWrap: 'pretty'
    }
  }, r)))), evidence.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6
    }
  }, evidence.map((e, i) => /*#__PURE__*/React.createElement(CChip, {
    key: i,
    kind: e.kind
  }, e.text))), (ctaLabel || secondaryLabel) && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 2
    }
  }, ctaLabel && /*#__PURE__*/React.createElement(CButton, {
    variant: "primary",
    full: !secondaryLabel,
    onClick: onCta
  }, ctaLabel), secondaryLabel && /*#__PURE__*/React.createElement(CButton, {
    variant: "secondary",
    onClick: onSecondary
  }, secondaryLabel)));
}
Object.assign(window, {
  CBadge,
  CChip,
  CButton,
  CCard,
  CSignalCard
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/customer-app/primitives.jsx", error: String((e && e.message) || e) }); }

// ui_kits/customer-app/screens.jsx
try { (() => {
/* MIRI customer-app — screens C0–C6. Uses window primitives. */
const {
  CBadge,
  CChip,
  CButton,
  CCard,
  CSignalCard
} = window;

/* ---- tiny weekly bar chart (no libs) ---- */
function WeekBars({
  data,
  unit = '만원',
  highlightLast = true
}) {
  const max = Math.max(...data.map(d => d.v));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 8,
      height: 120
    }
  }, data.map((d, i) => {
    const isLast = highlightLast && i === data.length - 1;
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--miri-muted)',
        fontVariantNumeric: 'tabular-nums'
      }
    }, d.v), /*#__PURE__*/React.createElement("div", {
      style: {
        width: '100%',
        height: Math.round(d.v / max * 84) + 4,
        borderRadius: 6,
        background: isLast ? 'var(--miri-primary-bank)' : 'var(--miri-soft)'
      }
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: isLast ? 'var(--miri-ink)' : 'var(--miri-muted)',
        fontWeight: isLast ? 600 : 400
      }
    }, d.k));
  }));
}

/* ---- C0 · Onboarding / consent intro ---- */
function ScreenOnboard({
  go
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--space-mobile-page)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      minHeight: '100%'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8,
      display: 'flex',
      alignItems: 'center',
      gap: 11
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 40,
      height: 40,
      borderRadius: 10,
      background: 'var(--miri-primary-bank)',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 16,
      height: 16,
      borderRadius: 999,
      background: '#fff',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 999,
      background: 'var(--miri-primary-bank)'
    }
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 16,
      fontWeight: 700,
      color: 'var(--miri-ink)',
      letterSpacing: '-0.01em'
    }
  }, "\uC804\uBD81\uC740\uD589 \uC18C\uC0C1\uACF5\uC778 \uC9C0\uC6D0"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)',
      marginTop: 1
    }
  }, "\uAC00\uAC8C \uCF54\uCE58 \xB7 MiRi"))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 24,
      fontWeight: 700,
      lineHeight: '33px',
      letterSpacing: '-0.015em',
      color: 'var(--miri-ink)',
      textWrap: 'pretty',
      marginTop: 4
    }
  }, "\uC0AC\uC7A5\uB2D8 \uAC00\uAC8C \uD750\uB984\uC744", /*#__PURE__*/React.createElement("br", null), "\uAC19\uC774 \uC0B4\uD3B4\uBD10 \uB4DC\uB9B4\uAC8C\uC694"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      lineHeight: '23px',
      color: 'var(--miri-ink-soft)'
    }
  }, "\uC804\uBD81\uC740\uD589\uC5D0 \uC774\uBBF8 \uC5F0\uACB0\uB41C \uB9E4\uCD9C\xB7\uC815\uC0B0 \uC815\uBCF4\uB97C \uBC14\uD0D5\uC73C\uB85C, \uC774\uBC88 \uC8FC \uC0B4\uD3B4\uBCFC \uC810\uACFC \uBC1B\uC744 \uC218 \uC788\uB294 \uC9C0\uC6D0\uC744 \uBD80\uB4DC\uB7FD\uAC8C \uC54C\uB824\uB4DC\uB824\uC694."), /*#__PURE__*/React.createElement(CCard, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uC774 \uC815\uBCF4\uB9CC \uC0B4\uD3B4\uBD10\uC694"), [['카드매출 흐름', '동의됨'], ['배달·정산 내역', '동의됨'], ['공개 리뷰 요약', '선택']].map(([a, b]) => /*#__PURE__*/React.createElement("div", {
    key: a,
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontSize: 14,
      color: 'var(--miri-ink-soft)'
    }
  }, /*#__PURE__*/React.createElement("span", null, a), /*#__PURE__*/React.createElement(CBadge, {
    state: b === '동의됨' ? 'safe' : 'watch'
  }, b))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)',
      lineHeight: '18px',
      paddingTop: 4,
      borderTop: '1px solid var(--miri-hairline)'
    }
  }, "\uC804\uBD81\uC740\uD589 \uC9C1\uC6D0 \uAC80\uD1A0 \uC804\uC5D0\uB294 \uC790\uB3D9\uC73C\uB85C \uACE0\uAC1D\uB2D8\uAED8 \uC5F0\uB77D\uD558\uAC70\uB098 \uAE08\uC735\uC744 \uAD8C\uC720\uD558\uC9C0 \uC54A\uC544\uC694.")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement(CButton, {
    variant: "primary",
    full: true,
    onClick: () => go('signal')
  }, "\uC2DC\uC791\uD558\uAE30"));
}

/* ---- C1 · Signal home ---- */
function ScreenSignal({
  go
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--space-mobile-page)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--miri-muted)'
    }
  }, "\uD589\uBCF5\uBD84\uC2DD \uC0AC\uC7A5\uB2D8, \uC548\uB155\uD558\uC138\uC694"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 24,
      fontWeight: 700,
      lineHeight: '32px',
      letterSpacing: '-0.015em',
      color: 'var(--miri-ink)',
      marginTop: 4,
      textWrap: 'pretty'
    }
  }, "\uC774\uBC88 \uC8FC \uAC00\uAC8C \uD750\uB984\uC774", /*#__PURE__*/React.createElement("br", null), "\uB300\uCCB4\uB85C \uC548\uC815\uC801\uC774\uC5D0\uC694")), /*#__PURE__*/React.createElement(CSignalCard, {
    state: "safe",
    title: "\uB9E4\uCD9C\uC740 \uC9C0\uB09C\uC8FC\uC640 \uBE44\uC2B7\uD558\uAC8C \uC720\uC9C0\uB410\uC5B4\uC694",
    reasons: ['카드매출이 주간 평균과 거의 같아요', '단골 손님 재방문이 조금 늘었어요'],
    evidence: [{
      kind: 'source',
      text: '카드매출, 배달정산'
    }, {
      kind: 'updated',
      text: '오늘 09:20'
    }],
    ctaLabel: "\uC774\uBC88 \uC8FC \uD750\uB984 \uBCF4\uAE30",
    onCta: () => go('flow'),
    secondaryLabel: "\uB098\uC911\uC5D0"
  }), /*#__PURE__*/React.createElement(CSignalCard, {
    state: "watch",
    title: "\uC800\uB141 \uC2DC\uAC04 \uC8FC\uBB38\uC774 \uC870\uAE08 \uC904\uC5C8\uC5B4\uC694",
    reasons: ['지난주보다 저녁 6–9시 주문이 12% 적어요', '리뷰 점수는 여전히 좋아요 (4.6점)'],
    evidence: [{
      kind: 'source',
      text: '배달정산, 리뷰 24건'
    }, {
      kind: 'consent',
      text: '매출·리뷰 분석'
    }],
    ctaLabel: "\uB3C4\uC6C0\uBC1B\uC744 \uC218 \uC788\uB294 \uC9C0\uC6D0 \uBCF4\uAE30",
    onCta: () => go('support'),
    secondaryLabel: "\uB098\uC911\uC5D0"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)',
      textAlign: 'center',
      padding: '4px 0 8px'
    }
  }, "MIRI\uB294 \uC804\uBD81\uC740\uD589 \uC9C1\uC6D0 \uAC80\uD1A0\uB97C \uAC70\uCCD0 \uB3C4\uC6C0\uC744 \uC548\uB0B4\uD574\uC694"));
}

/* ---- C2 · Store flow detail ---- */
function ScreenFlow({
  go
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--space-mobile-page)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      letterSpacing: '-0.015em',
      color: 'var(--miri-ink)',
      marginTop: 4
    }
  }, "\uAC00\uAC8C \uD750\uB984"), /*#__PURE__*/React.createElement(CCard, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uC8FC\uAC04 \uCE74\uB4DC\uB9E4\uCD9C"), /*#__PURE__*/React.createElement(CBadge, {
    state: "safe"
  }, "\uC548\uC815\uC801")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-number)',
      fontSize: 30,
      fontWeight: 700,
      color: 'var(--miri-ink)',
      letterSpacing: '-0.02em'
    }
  }, "324"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 15,
      color: 'var(--miri-ink-soft)',
      fontWeight: 600
    }
  }, "\uB9CC\uC6D0"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--miri-safe-text)',
      fontWeight: 600
    }
  }, "\uC9C0\uB09C\uC8FC\uC640 \uBE44\uC2B7")), /*#__PURE__*/React.createElement(WeekBars, {
    data: [{
      k: '월',
      v: 41
    }, {
      k: '화',
      v: 47
    }, {
      k: '수',
      v: 52
    }, {
      k: '목',
      v: 49
    }, {
      k: '금',
      v: 58
    }, {
      k: '토',
      v: 44
    }, {
      k: '일',
      v: 33
    }]
  }), /*#__PURE__*/React.createElement(CChip, {
    kind: "source"
  }, "\uCE74\uB4DC\uB9E4\uCD9C, \uBC30\uB2EC\uC815\uC0B0")), /*#__PURE__*/React.createElement(CCard, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uC0B4\uD3B4\uBCFC \uC810"), [['저녁 6–9시 주문', '12% 감소', 'watch'], ['정산 지연', '없음', 'safe'], ['리뷰 분위기', '긍정 유지', 'safe']].map(([a, b, s]) => /*#__PURE__*/React.createElement("div", {
    key: a,
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontSize: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--miri-ink-soft)'
    }
  }, a), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--miri-ink)',
      fontWeight: 600
    }
  }, b), /*#__PURE__*/React.createElement(CBadge, {
    state: s
  }))))), /*#__PURE__*/React.createElement(CButton, {
    variant: "primary",
    full: true,
    onClick: () => go('support')
  }, "\uB3C4\uC6C0\uBC1B\uC744 \uC218 \uC788\uB294 \uC9C0\uC6D0 \uBCF4\uAE30"));
}

/* ---- C4 · Support programs ---- */
function ScreenSupport({
  go
}) {
  const items = [['소상공인 운영자금 지원', '저녁 매출 변동에 맞춘 단기 운영자금 안내', '전북은행 연계'], ['배달 수수료 절감 프로그램', '정산 주기와 수수료를 함께 점검해 드려요', '제휴'], ['상권 회복 컨설팅', '인근 상권 흐름을 바탕으로 한 무료 상담', '지자체 연계']];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--space-mobile-page)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      letterSpacing: '-0.015em',
      color: 'var(--miri-ink)',
      marginTop: 4
    }
  }, "\uB3C4\uC6C0\uBC1B\uC744 \uC218 \uC788\uB294 \uC9C0\uC6D0"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      lineHeight: '21px',
      color: 'var(--miri-ink-soft)',
      marginTop: -6
    }
  }, "\uC9C0\uAE08 \uAC00\uAC8C \uD750\uB984\uC5D0 \uB9DE\uCDB0 \uACE8\uB77C\uBD24\uC5B4\uC694. \uC2E0\uCCAD \uC804 \uC804\uBD81\uC740\uD589 \uC9C1\uC6D0\uC774 \uD568\uAED8 \uD655\uC778\uD574 \uB4DC\uB824\uC694."), items.map(([t, d, tag], i) => /*#__PURE__*/React.createElement(CCard, {
    key: i,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 700,
      color: 'var(--miri-ink)',
      textWrap: 'pretty'
    }
  }, t), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 'none',
      fontSize: 11,
      fontWeight: 600,
      color: 'var(--miri-primary-bank)',
      background: 'var(--miri-soft)',
      padding: '4px 9px',
      borderRadius: 999
    }
  }, tag)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      lineHeight: '21px',
      color: 'var(--miri-ink-soft)'
    }
  }, d), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 2
    }
  }, /*#__PURE__*/React.createElement(CButton, {
    variant: "primary",
    onClick: () => go('consult')
  }, "\uC0C1\uB2F4\uC73C\uB85C \uD655\uC778"), /*#__PURE__*/React.createElement(CButton, {
    variant: "ghost"
  }, "\uC790\uC138\uD788")))));
}

/* ---- C5 · Consultation booking ---- */
function ScreenConsult({
  go
}) {
  const [slot, setSlot] = React.useState(1);
  const slots = ['오늘 16:00', '내일 11:00', '내일 15:30'];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--space-mobile-page)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      minHeight: '100%'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      letterSpacing: '-0.015em',
      color: 'var(--miri-ink)',
      marginTop: 4
    }
  }, "\uC0C1\uB2F4 \uC5F0\uACB0"), /*#__PURE__*/React.createElement(CCard, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 44,
      height: 44,
      borderRadius: 999,
      background: 'var(--miri-soft)',
      display: 'grid',
      placeItems: 'center',
      fontSize: 16,
      fontWeight: 700,
      color: 'var(--miri-primary-strong)'
    }
  }, "\uAE40"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uAE40\uC0C1\uB2F4 \xB7 \uC804\uBD81\uC740\uD589 \uB355\uC9C4\uC9C0\uC810"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--miri-muted)'
    }
  }, "\uC18C\uC0C1\uACF5\uC778 \uAD00\uACC4\uAE08\uC735 \uB2F4\uB2F9"))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--miri-ink-soft)',
      lineHeight: '20px',
      paddingTop: 10,
      borderTop: '1px solid var(--miri-hairline)'
    }
  }, "\uB2F4\uB2F9 \uC9C1\uC6D0\uC774 \uAC00\uAC8C \uD750\uB984\uACFC \uC9C0\uC6D0 \uB0B4\uC6A9\uC744 \uBA3C\uC800 \uD655\uC778\uD55C \uB4A4 \uC5F0\uB77D\uB4DC\uB824\uC694.")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 700,
      color: 'var(--miri-ink)',
      marginBottom: 10
    }
  }, "\uD3B8\uD55C \uC2DC\uAC04\uC744 \uACE8\uB77C\uC8FC\uC138\uC694"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, slots.map((s, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    onClick: () => setSlot(i),
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '14px 16px',
      borderRadius: 'var(--radius-lg)',
      cursor: 'pointer',
      border: slot === i ? '2px solid var(--miri-primary)' : '1px solid var(--miri-hairline)',
      background: slot === i ? 'var(--miri-soft)' : '#fff',
      fontSize: 15,
      fontWeight: 600,
      color: slot === i ? 'var(--miri-primary-strong)' : 'var(--miri-ink)'
    }
  }, /*#__PURE__*/React.createElement("span", null, s), slot === i && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--miri-primary)'
    }
  }, "\u2713"))))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement(CChip, {
    kind: "approval"
  }, "\uC9C1\uC6D0 \uC2B9\uC778 \uC804 \uC790\uB3D9 \uC5F0\uB77D \uC5C6\uC74C"), /*#__PURE__*/React.createElement(CButton, {
    variant: "primary",
    full: true,
    onClick: () => go('signal')
  }, slots[slot], " \uC0C1\uB2F4 \uC2E0\uCCAD"));
}

/* ---- C6 · Consent & data management ---- */
function ScreenConsent() {
  const [r, setR] = React.useState(true);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--space-mobile-page)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      letterSpacing: '-0.015em',
      color: 'var(--miri-ink)',
      marginTop: 4
    }
  }, "\uB0B4 \uC815\uBCF4 \xB7 \uB3D9\uC758"), /*#__PURE__*/React.createElement(CCard, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uC804\uBD81\uC740\uD589\uC774 \uC0B4\uD3B4\uBCF4\uB294 \uC815\uBCF4"), [['카드매출 흐름', true, true], ['배달·정산 내역', true, true], ['공개 리뷰 요약', r, false]].map(([a, on, locked], i) => /*#__PURE__*/React.createElement("div", {
    key: a,
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      color: 'var(--miri-ink)',
      fontWeight: 500
    }
  }, a), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)'
    }
  }, locked ? '서비스 제공에 필요' : '선택 항목')), locked ? /*#__PURE__*/React.createElement(CBadge, {
    state: "safe"
  }, "\uB3D9\uC758\uB428") : /*#__PURE__*/React.createElement("div", {
    onClick: () => setR(!r),
    style: {
      width: 46,
      height: 28,
      borderRadius: 999,
      padding: 3,
      cursor: 'pointer',
      background: r ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)',
      transition: 'background 160ms ease',
      display: 'flex',
      justifyContent: r ? 'flex-end' : 'flex-start'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 999,
      background: '#fff',
      boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
    }
  }))))), /*#__PURE__*/React.createElement(CCard, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uC548\uC2EC \uC548\uB0B4"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      lineHeight: '20px',
      color: 'var(--miri-ink-soft)'
    }
  }, "\uBD84\uC11D \uACB0\uACFC\uB294 \uC804\uBD81\uC740\uD589 \uC9C1\uC6D0 \uAC80\uD1A0\uB97C \uAC70\uCCD0\uC694. \uACE0\uAC1D\uB2D8\uAED8 \uC5F0\uB77D\uD558\uAC70\uB098 \uAE08\uC735\uC744 \uAD8C\uC720\uD558\uAE30 \uC804\uC5D0\uB294 \uC790\uB3D9\uC73C\uB85C \uC2E4\uD589\uB418\uC9C0 \uC54A\uC544\uC694."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(CChip, {
    kind: "consent"
  }, "\uB9E4\uCD9C\xB7\uB9AC\uBDF0 \uBD84\uC11D"), /*#__PURE__*/React.createElement(CChip, {
    kind: "approval"
  }, "\uC9C1\uC6D0 \uAC80\uD1A0 \uD6C4 \uC548\uB0B4"))));
}
Object.assign(window, {
  ScreenOnboard,
  ScreenSignal,
  ScreenFlow,
  ScreenSupport,
  ScreenConsult,
  ScreenConsent
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/customer-app/screens.jsx", error: String((e && e.message) || e) }); }

// ui_kits/staff-dashboard/app.jsx
try { (() => {
/* MIRI staff-dashboard — shell: navy sidebar, top bar, KPI row, queue + detail. */
const {
  Kpi,
  Queue,
  DetailPanel
} = window;
const BORROWERS = window.MIRI_BORROWERS;
const NAV = [['관계금융 홈', '◧', true], ['주목 차주 큐', '◎', false], ['승인 대기', '✓', false], ['상권 인사이트', '◔', false], ['리포트', '▤', false]];
function Sidebar() {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: 'var(--layout-sidebar-w)',
      flex: 'none',
      background: 'var(--miri-dashboard-navy)',
      color: '#fff',
      display: 'flex',
      flexDirection: 'column',
      height: '100%'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '22px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: 11,
      borderBottom: '1px solid rgba(255,255,255,0.08)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 34,
      height: 34,
      borderRadius: 9,
      background: 'var(--miri-primary-bank)',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 14,
      height: 14,
      borderRadius: 999,
      background: '#fff',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 5,
      height: 5,
      borderRadius: 999,
      background: 'var(--miri-primary-bank)'
    }
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 16,
      fontWeight: 700,
      letterSpacing: '-0.01em'
    }
  }, "\uC804\uBD81\uC740\uD589"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--miri-on-dark-soft)'
    }
  }, "\uAD00\uACC4\uAE08\uC735 \uC5C5\uBB34 \uCF58\uC194 \xB7 MiRi"))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '14px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      flex: 1
    }
  }, NAV.map(([label, glyph, active]) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 11,
      padding: '11px 13px',
      borderRadius: 'var(--radius-sm)',
      cursor: 'pointer',
      fontSize: 14,
      fontWeight: active ? 700 : 500,
      color: active ? '#fff' : 'var(--miri-on-dark-soft)',
      background: active ? 'rgba(0,94,176,0.32)' : 'transparent'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 15,
      width: 18,
      textAlign: 'center'
    }
  }, glyph), label))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 16,
      margin: 12,
      borderRadius: 'var(--radius-md)',
      background: 'rgba(255,255,255,0.05)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-on-dark-soft)',
      lineHeight: '18px'
    }
  }, "\uBAA8\uB4E0 \uD310\uB2E8\uC740 \uC9C1\uC6D0 \uC2B9\uC778\uC744 \uAC70\uCE69\uB2C8\uB2E4. \uACE0\uAC1D \uC5F0\uB77D\uC740 \uC2B9\uC778 \uC804 \uC790\uB3D9 \uC2E4\uD589\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '14px 20px',
      borderTop: '1px solid rgba(255,255,255,0.08)',
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 32,
      height: 32,
      borderRadius: 999,
      background: 'var(--miri-primary-bank)',
      display: 'grid',
      placeItems: 'center',
      fontSize: 13,
      fontWeight: 700
    }
  }, "\uAE40"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, "\uAE40\uC0C1\uB2F4 \uC8FC\uC784"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--miri-on-dark-soft)'
    }
  }, "\uB355\uC9C4\uC9C0\uC810 \xB7 \uAD00\uACC4\uAE08\uC735"))));
}
function TopBar() {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      height: 64,
      flex: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 28px',
      background: 'var(--miri-surface)',
      borderBottom: '1px solid var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 20,
      fontWeight: 700,
      letterSpacing: '-0.015em',
      color: 'var(--miri-ink)'
    }
  }, "\uAD00\uACC4\uAE08\uC735 \xB7 \uC774\uBC88 \uC8FC \uAC1C\uC694"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)',
      marginTop: 2
    }
  }, "\uC804\uBD81\uC740\uD589 \uB355\uC9C4\uC9C0\uC810 \xB7 \uC18C\uC0C1\uACF5\uC778 \uD3EC\uD2B8\uD3F4\uB9AC\uC624 248\uACF3")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--miri-ink-soft)',
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 7,
      height: 7,
      borderRadius: 999,
      background: 'var(--miri-safe)'
    }
  }), "\uB370\uC774\uD130 \uC5C5\uB370\uC774\uD2B8 \uC624\uB298 09:20")));
}
function EmptyDetail() {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: 'var(--layout-detail-panel)',
      flex: 'none',
      background: 'var(--miri-surface)',
      borderLeft: '1px solid var(--miri-hairline)',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 32px',
      textAlign: 'center',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 52,
      height: 52,
      borderRadius: 14,
      background: 'var(--miri-soft)',
      display: 'grid',
      placeItems: 'center',
      color: 'var(--miri-primary-strong)'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "24",
    height: "24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "5",
    y: "3",
    width: "14",
    height: "18",
    rx: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M9 8h6M9 12h6M9 16h3"
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uCC28\uC8FC\uB97C \uC120\uD0DD\uD574 \uC8FC\uC138\uC694"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      lineHeight: '20px',
      color: 'var(--miri-muted)',
      marginTop: 8,
      textWrap: 'pretty'
    }
  }, "\uC67C\uCABD \uD050\uC5D0\uC11C \uCC28\uC8FC\uB97C \uC120\uD0DD\uD558\uBA74 \uADFC\uAC70\uC640 \uC120\uC81C \uC5F0\uB77D \uCD08\uC548\uC744 \uD655\uC778\uD558\uACE0 \uC2B9\uC778\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      marginTop: 4,
      padding: '8px 12px',
      borderRadius: 'var(--radius-sm)',
      background: 'var(--miri-surface-cool)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 7,
      height: 7,
      borderRadius: 999,
      background: 'var(--miri-safe)',
      flex: 'none'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--miri-ink-soft)'
    }
  }, "\uC9C1\uC6D0 \uC2B9\uC778 \uC804 \uC790\uB3D9 \uC5F0\uB77D\uC740 \uC5C6\uC2B5\uB2C8\uB2E4")));
}
function App() {
  const [selectedId, setSelectedId] = React.useState(null);
  const selected = BORROWERS.find(b => b.id === selectedId);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      height: '100vh',
      background: 'var(--miri-surface-cool)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement(Sidebar, null), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement(TopBar, null), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      minHeight: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflowY: 'auto',
      padding: 'var(--space-dashboard-gap)',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      gap: 16,
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement(Kpi, {
    label: "\uC774\uBC88 \uC8FC \uC6B0\uC120 \uAC1C\uC785",
    value: "12",
    unit: "\uAC74",
    delta: "\u25B2 3",
    deltaTone: "down",
    meta: "\uC804\uC8FC \uB300\uBE44 \xB7 \uC790\uAE08 \uACF5\uBC31 \uC784\uBC15"
  }), /*#__PURE__*/React.createElement(Kpi, {
    label: "\uC2B9\uC778 \uB300\uAE30",
    value: "5",
    unit: "\uAC74",
    accent: true,
    meta: "\uC9C1\uC6D0 \uAC80\uD1A0 \uD544\uC694"
  }), /*#__PURE__*/React.createElement(Kpi, {
    label: "\uC120\uC81C \uC5F0\uB77D \uC2B9\uC778\uB960",
    value: "86",
    unit: "%",
    delta: "+4%p",
    deltaTone: "up",
    meta: "\uCD5C\uADFC 30\uC77C"
  }), /*#__PURE__*/React.createElement(Kpi, {
    label: "\uAC1C\uC785 \uD6C4 \uC548\uC815\uD654",
    value: "71",
    unit: "%",
    delta: "+6%p",
    deltaTone: "up",
    meta: "\uC0C1\uB2F4 4\uC8FC \uACBD\uACFC \uAE30\uC900"
  })), /*#__PURE__*/React.createElement(Queue, {
    borrowers: BORROWERS,
    selectedId: selectedId,
    onSelect: setSelectedId
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)',
      textAlign: 'center',
      marginTop: 16
    }
  }, "\uD589\uC744 \uC120\uD0DD\uD558\uBA74 \uADFC\uAC70\uC640 \uC120\uC81C \uC5F0\uB77D \uCD08\uC548\uC744 \uD655\uC778\uD558\uACE0 \uC2B9\uC778\uD560 \uC218 \uC788\uC5B4\uC694.")), selected ? /*#__PURE__*/React.createElement(DetailPanel, {
    b: selected,
    onClose: () => setSelectedId(null)
  }) : /*#__PURE__*/React.createElement(EmptyDetail, null))));
}
ReactDOM.createRoot(document.getElementById('root')).render(/*#__PURE__*/React.createElement(App, null));
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/staff-dashboard/app.jsx", error: String((e && e.message) || e) }); }

// ui_kits/staff-dashboard/data.jsx
try { (() => {
/* MIRI staff-dashboard — sample borrower data (honest, structured; no filler). */
window.MIRI_BORROWERS = [{
  id: 'b1',
  name: '민들레꽃집',
  segment: '서비스 · 군산 수송동',
  state: 'risk',
  score: 81,
  delta: 14,
  assignee: '박과장',
  approval: 'approved',
  last: '6/05',
  reason: '정산 지연 2건 + 카드매출 급감, 6/14 자금 공백 임박',
  evidence: [{
    kind: 'source',
    text: '카드매출, 배달정산, 리뷰 18건'
  }, {
    kind: 'consent',
    text: '매출·정산 분석'
  }, {
    kind: 'updated',
    text: '오늘 08:40'
  }],
  drivers: [['카드매출 4주 추세', '-28%', 'down'], ['정산 지연', '2건 (5/30, 6/03)', 'flag'], ['예상 자금 공백', '6/14', 'flag'], ['리뷰 부정 키워드', '완만', 'mid']],
  draft: '안녕하세요 사장님, 전북은행 박과장입니다. 최근 정산 일정과 운영자금을 함께 점검해 보면 도움이 될 것 같아 연락드립니다. 편한 시간에 짧게 통화 가능하실까요?'
}, {
  id: 'b2',
  name: '행복분식',
  segment: '외식업 · 전주 덕진구',
  state: 'caution',
  score: 64,
  delta: 9,
  assignee: '김상담',
  approval: 'pending',
  last: '5/28',
  reason: '6/14 자금 공백 예상, 리뷰 부정 키워드 2주 연속 증가',
  evidence: [{
    kind: 'source',
    text: '카드매출, 배달정산, 리뷰 24건'
  }, {
    kind: 'consent',
    text: '매출·리뷰 분석'
  }, {
    kind: 'updated',
    text: '오늘 09:20'
  }],
  drivers: [['저녁 6–9시 주문', '-12%', 'down'], ['주간 카드매출', '유지', 'mid'], ['예상 자금 공백', '6/14', 'flag'], ['리뷰 부정 키워드', '2주 연속 ↑', 'flag']],
  draft: '사장님 안녕하세요, 전북은행 김상담입니다. 저녁 시간 매출 흐름과 맞는 단기 운영자금·수수료 절감 프로그램을 안내드리고 싶어 연락드립니다. 통화 가능하신 시간이 있을까요?'
}, {
  id: 'b3',
  name: '우리수퍼',
  segment: '소매업 · 익산 영등동',
  state: 'watch',
  score: 48,
  delta: 4,
  assignee: '이주임',
  approval: 'draft',
  last: '6/01',
  reason: '저녁 매출 3주 완만한 감소, 단골 재방문은 유지',
  evidence: [{
    kind: 'source',
    text: '카드매출, 배달정산'
  }, {
    kind: 'consent',
    text: '매출 분석'
  }, {
    kind: 'updated',
    text: '어제 18:10'
  }],
  drivers: [['저녁 매출 3주 추세', '-7%', 'down'], ['단골 재방문', '유지', 'mid'], ['정산 지연', '없음', 'safe'], ['예상 자금 공백', '관측 안 됨', 'safe']],
  draft: '사장님 안녕하세요, 전북은행 이주임입니다. 최근 저녁 매출 흐름을 같이 살펴보고 도움이 될 만한 정보를 안내드리려 합니다. 편하실 때 답장 주세요.'
}, {
  id: 'b4',
  name: '초록세탁소',
  segment: '서비스 · 전주 완산구',
  state: 'watch',
  score: 43,
  delta: -3,
  assignee: '이주임',
  approval: 'sent',
  last: '6/04',
  reason: '계절 요인으로 매출 변동, 직전 상담 후 안정화 관찰 중',
  evidence: [{
    kind: 'source',
    text: '카드매출'
  }, {
    kind: 'consent',
    text: '매출 분석'
  }, {
    kind: 'updated',
    text: '어제 12:00'
  }],
  drivers: [['주간 매출', '+3%', 'safe'], ['직전 상담', '6/04 완료', 'safe'], ['정산 지연', '없음', 'safe'], ['예상 자금 공백', '관측 안 됨', 'safe']],
  draft: '사장님 안녕하세요, 전북은행 이주임입니다. 지난번 상담 이후 가게 흐름이 안정적으로 보여 감사 인사 겸 안부 전합니다. 추가로 필요하신 점 있으면 알려주세요.'
}];
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/staff-dashboard/data.jsx", error: String((e && e.message) || e) }); }

// ui_kits/staff-dashboard/detail.jsx
try { (() => {
/* MIRI staff-dashboard — borrower detail + intervention panel (HITL gate). */
const {
  SBadge,
  Approval,
  SChip,
  SButton
} = window;
function DriverRow({
  label,
  value,
  tone
}) {
  const colors = {
    down: 'var(--miri-risk-text)',
    flag: 'var(--miri-caution-text)',
    mid: 'var(--miri-ink)',
    safe: 'var(--miri-safe-text)'
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '10px 0',
      borderBottom: '1px solid var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--miri-ink-soft)'
    }
  }, label), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: colors[tone] || 'var(--miri-ink)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, value));
}
function DetailPanel({
  b,
  onClose
}) {
  const [approval, setApproval] = React.useState(b.approval);
  const [draft, setDraft] = React.useState(b.draft);
  const [editing, setEditing] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  React.useEffect(() => {
    setApproval(b.approval);
    setDraft(b.draft);
    setEditing(false);
    setConfirming(false);
  }, [b.id]);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: 'var(--layout-detail-panel)',
      flex: 'none',
      background: 'var(--miri-surface)',
      borderLeft: '1px solid var(--miri-hairline)',
      height: '100%',
      overflowY: 'auto',
      boxShadow: 'var(--shadow-float)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '20px 24px',
      borderBottom: '1px solid var(--miri-hairline)',
      position: 'sticky',
      top: 0,
      background: 'var(--miri-surface)',
      zIndex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 20,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, b.name), /*#__PURE__*/React.createElement(SBadge, {
    state: b.state,
    size: "sm"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--miri-muted)',
      marginTop: 4
    }
  }, b.segment)), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      background: 'none',
      border: 'none',
      fontSize: 20,
      color: 'var(--miri-muted)',
      cursor: 'pointer',
      lineHeight: 1
    }
  }, "\u2715"))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      gap: 22
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'var(--miri-surface-cool)',
      borderRadius: 'var(--radius-md)',
      padding: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 600,
      letterSpacing: '0.03em',
      textTransform: 'uppercase',
      color: 'var(--miri-muted)',
      marginBottom: 8
    }
  }, "\uC65C \uBA3C\uC800 \uBD10\uC57C \uD558\uB294\uC9C0"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      lineHeight: '21px',
      color: 'var(--miri-ink)',
      textWrap: 'pretty'
    }
  }, b.reason)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--miri-ink)',
      marginBottom: 6
    }
  }, "\uADFC\uAC70 \uD655\uC778"), b.drivers.map((d, i) => /*#__PURE__*/React.createElement(DriverRow, {
    key: i,
    label: d[0],
    value: d[1],
    tone: d[2]
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 12
    }
  }, b.evidence.map((e, i) => /*#__PURE__*/React.createElement(SChip, {
    key: i,
    kind: e.kind
  }, e.text)))), /*#__PURE__*/React.createElement("div", {
    style: {
      border: '1px solid var(--miri-hairline)',
      borderRadius: 'var(--radius-md)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 16px',
      background: 'var(--miri-surface-cool)',
      borderBottom: '1px solid var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uC120\uC81C \uC5F0\uB77D \uCD08\uC548"), /*#__PURE__*/React.createElement(Approval, {
    status: approval,
    assignee: b.assignee
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      fontSize: 12,
      color: 'var(--miri-muted)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 4,
      height: 4,
      borderRadius: 999,
      background: 'var(--miri-hairline-strong)',
      flex: 'none'
    }
  }), "\uC81C\uC548 \uCD08\uC548 \xB7 \uC9C1\uC6D0 \uAC80\uD1A0 \uC804 \uACE0\uAC1D \uC5F0\uB77D \uC790\uB3D9 \uBC1C\uC1A1 \uC5C6\uC74C"), editing ? /*#__PURE__*/React.createElement("textarea", {
    value: draft,
    onChange: e => setDraft(e.target.value),
    style: {
      width: '100%',
      minHeight: 120,
      fontFamily: 'var(--font-ui)',
      fontSize: 14,
      lineHeight: '21px',
      color: 'var(--miri-ink)',
      padding: 12,
      border: '2px solid var(--miri-primary)',
      borderRadius: 'var(--radius-sm)',
      resize: 'vertical',
      outline: 'none',
      boxSizing: 'border-box'
    }
  }) : /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      lineHeight: '22px',
      color: 'var(--miri-ink)',
      background: 'var(--miri-soft)',
      borderRadius: 'var(--radius-sm)',
      padding: 14,
      textWrap: 'pretty'
    }
  }, draft), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(SButton, {
    variant: "secondary",
    onClick: () => setEditing(!editing),
    style: {
      flex: 1
    }
  }, editing ? '수정 완료' : '문구 수정'), approval === 'approved' || approval === 'sent' ? /*#__PURE__*/React.createElement(SButton, {
    variant: "primary",
    onClick: () => setConfirming(true),
    style: {
      flex: 1
    },
    disabled: approval === 'sent'
  }, approval === 'sent' ? '연락 완료' : '상담 연락 진행') : /*#__PURE__*/React.createElement(SButton, {
    variant: "dashboard",
    onClick: () => setApproval('approved'),
    style: {
      flex: 1
    }
  }, "\uC120\uC81C \uC5F0\uB77D \uC2B9\uC778")), confirming && approval === 'approved' && /*#__PURE__*/React.createElement("div", {
    style: {
      border: '1px solid var(--miri-hairline-strong)',
      borderRadius: 'var(--radius-sm)',
      padding: 14,
      background: 'var(--miri-surface)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      lineHeight: '20px',
      color: 'var(--miri-ink)'
    }
  }, "\uC774 \uCD08\uC548 \uADF8\uB300\uB85C ", /*#__PURE__*/React.createElement("b", {
    style: {
      fontWeight: 700
    }
  }, b.assignee || '담당 직원'), "\uC774 \uACE0\uAC1D\uC5D0\uAC8C \uC5F0\uB77D\uD560\uAE4C\uC694?"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)',
      marginTop: 5
    }
  }, "\uC790\uB3D9 \uBC1C\uC1A1\uC774 \uC544\uB2C8\uB77C, \uC2B9\uC778\uB41C \uB2F4\uB2F9\uC790\uAC00 \uC9C1\uC811 \uC5F0\uB77D\uC744 \uC9C4\uD589\uD569\uB2C8\uB2E4."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 12
    }
  }, /*#__PURE__*/React.createElement(SButton, {
    variant: "secondary",
    onClick: () => setConfirming(false),
    style: {
      flex: 1
    }
  }, "\uCDE8\uC18C"), /*#__PURE__*/React.createElement(SButton, {
    variant: "primary",
    onClick: () => {
      setApproval('sent');
      setConfirming(false);
    },
    style: {
      flex: 1
    }
  }, "\uB2F4\uB2F9\uC790 \uC5F0\uB77D \uCC98\uB9AC"))), approval === 'pending' && /*#__PURE__*/React.createElement("button", {
    onClick: () => setApproval('held'),
    style: {
      background: 'none',
      border: 'none',
      fontSize: 13,
      color: 'var(--miri-muted)',
      cursor: 'pointer',
      textDecoration: 'underline',
      alignSelf: 'center'
    }
  }, "\uBCF4\uB958\uB85C \uB450\uAE30")))));
}
Object.assign(window, {
  DetailPanel
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/staff-dashboard/detail.jsx", error: String((e && e.message) || e) }); }

// ui_kits/staff-dashboard/primitives.jsx
try { (() => {
/* MIRI staff-dashboard — shared presentational primitives (token-styled, inline). */

function SBadge({
  state = 'watch',
  size = 'md'
}) {
  const tones = {
    safe: ['var(--miri-safe)', 'rgba(24,160,88,0.16)', '정상'],
    watch: ['var(--miri-watch)', 'rgba(236,164,0,0.18)', '관찰'],
    caution: ['var(--miri-caution)', 'rgba(244,115,30,0.16)', '주의'],
    risk: ['var(--miri-risk)', 'rgba(217,48,37,0.16)', '우선 개입']
  };
  const [line, ring, label] = tones[state] || tones.watch;
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      color: 'var(--miri-ink)',
      fontSize: size === 'sm' ? 11 : 12,
      fontWeight: 600,
      letterSpacing: '0.005em',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 8,
      height: 8,
      borderRadius: 999,
      background: line,
      flex: 'none'
    }
  }), label);
}
function SChip({
  kind = 'source',
  children
}) {
  const labels = {
    source: '출처',
    consent: '동의 범위',
    evidence: '근거',
    updated: '최근 업데이트',
    approval: '직원 승인',
    review: '직원 검토',
    ai: '근거'
  };
  const label = labels[kind] || labels.source;
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      background: 'transparent',
      border: '1px solid var(--miri-hairline-strong)',
      color: 'var(--miri-muted)',
      padding: '4px 11px',
      borderRadius: 999,
      fontSize: 12,
      lineHeight: 1.5
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 4,
      height: 4,
      borderRadius: 999,
      background: 'var(--miri-hairline-strong)',
      flex: 'none'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      color: 'var(--miri-ink-soft)'
    }
  }, label), /*#__PURE__*/React.createElement("span", null, children));
}
function Approval({
  status = 'pending',
  assignee
}) {
  const map = {
    draft: ['var(--miri-primary-action)', 'var(--miri-primary-strong)', '초안'],
    pending: ['var(--miri-watch)', 'var(--miri-watch-text)', '승인 대기'],
    approved: ['var(--miri-safe)', 'var(--miri-safe-text)', '승인 완료'],
    held: ['var(--miri-hairline-strong)', 'var(--miri-ink-soft)', '보류'],
    sent: ['var(--miri-primary)', 'var(--miri-primary-strong)', '연락 완료']
  };
  const [line, fg, label] = map[status] || map.pending;
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      background: 'var(--miri-surface)',
      color: fg,
      padding: '3px 10px 3px 8px',
      borderRadius: 999,
      border: `1.5px solid ${line}`,
      fontSize: 12,
      fontWeight: 600,
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 7,
      height: 7,
      borderRadius: 999,
      background: line
    }
  }), label, assignee && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--miri-muted)',
      fontWeight: 400
    }
  }, "\xB7 ", assignee));
}
function SButton({
  children,
  variant = 'dashboard',
  onClick,
  style,
  disabled
}) {
  const v = {
    dashboard: {
      background: 'var(--miri-primary-strong)',
      color: '#fff',
      border: '1px solid transparent'
    },
    primary: {
      background: 'var(--miri-primary)',
      color: '#fff',
      border: '1px solid transparent'
    },
    secondary: {
      background: '#fff',
      color: 'var(--miri-ink)',
      border: '1px solid var(--miri-hairline-strong)'
    },
    ghost: {
      background: 'transparent',
      color: 'var(--miri-primary-action)',
      border: '1px solid transparent'
    }
  }[variant];
  return /*#__PURE__*/React.createElement("button", {
    onClick: disabled ? undefined : onClick,
    disabled: disabled,
    style: {
      fontFamily: 'var(--font-ui)',
      height: 40,
      padding: '0 16px',
      borderRadius: 'var(--radius-md)',
      fontSize: 14,
      fontWeight: 600,
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.45 : 1,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      transition: 'filter 120ms ease',
      ...v,
      ...style
    },
    onMouseDown: e => !disabled && (e.currentTarget.style.filter = 'brightness(0.94)'),
    onMouseUp: e => e.currentTarget.style.filter = 'none',
    onMouseLeave: e => e.currentTarget.style.filter = 'none'
  }, children);
}
function Kpi({
  label,
  value,
  unit,
  delta,
  deltaTone = 'neutral',
  meta,
  accent
}) {
  const tones = {
    up: 'var(--miri-safe-text)',
    down: 'var(--miri-risk-text)',
    neutral: 'var(--miri-muted)'
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: accent ? 'var(--miri-primary-strong)' : 'var(--miri-surface)',
      border: accent ? '1px solid transparent' : '1px solid var(--miri-hairline)',
      borderRadius: 'var(--radius-md)',
      boxShadow: 'none',
      padding: '15px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 600,
      color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)'
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-number)',
      fontSize: 27,
      fontWeight: 700,
      letterSpacing: '-0.02em',
      fontVariantNumeric: 'tabular-nums',
      color: accent ? '#fff' : 'var(--miri-ink)'
    }
  }, value), unit && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-ink-soft)'
    }
  }, unit), delta && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12.5,
      fontWeight: 600,
      marginLeft: 2,
      color: accent ? '#fff' : tones[deltaTone],
      fontVariantNumeric: 'tabular-nums'
    }
  }, delta)), meta && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: accent ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)'
    }
  }, meta));
}
Object.assign(window, {
  SBadge,
  Approval,
  SChip,
  SButton,
  Kpi
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/staff-dashboard/primitives.jsx", error: String((e && e.message) || e) }); }

// ui_kits/staff-dashboard/queue.jsx
try { (() => {
/* MIRI staff-dashboard — attention queue (주목 차주 큐). */
const {
  SBadge,
  Approval
} = window;
function QRow({
  b,
  selected,
  onClick
}) {
  const deltaColor = b.delta > 0 ? 'var(--miri-risk-text)' : 'var(--miri-safe-text)';
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    style: {
      display: 'grid',
      gridTemplateColumns: '220px 1fr 92px 168px',
      alignItems: 'center',
      gap: 16,
      minHeight: 52,
      padding: '9px 20px',
      background: selected ? 'var(--miri-soft)' : 'var(--miri-surface)',
      cursor: 'pointer',
      borderBottom: '1px solid var(--miri-hairline)',
      borderLeft: selected ? '3px solid var(--miri-primary)' : '3px solid transparent',
      transition: 'background 120ms ease'
    },
    onMouseEnter: e => {
      if (!selected) e.currentTarget.style.background = 'var(--miri-surface-cool)';
    },
    onMouseLeave: e => {
      if (!selected) e.currentTarget.style.background = 'var(--miri-surface)';
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, b.name), /*#__PURE__*/React.createElement(SBadge, {
    state: b.state,
    size: "sm"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)',
      marginTop: 3
    }
  }, b.segment)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      lineHeight: '20px',
      color: 'var(--miri-ink-soft)',
      textWrap: 'pretty'
    }
  }, b.reason), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-number)',
      fontSize: 20,
      fontWeight: 700,
      color: 'var(--miri-ink)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, b.score), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 600,
      color: deltaColor,
      fontVariantNumeric: 'tabular-nums'
    }
  }, b.delta > 0 ? '▲' : '▼', " ", Math.abs(b.delta))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      alignItems: 'flex-start'
    }
  }, /*#__PURE__*/React.createElement(Approval, {
    status: b.approval,
    assignee: b.assignee
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--miri-muted)'
    }
  }, "\uCD5C\uADFC \uC811\uCD09 ", b.last)));
}
function Queue({
  borrowers,
  selectedId,
  onSelect
}) {
  const [filter, setFilter] = React.useState('전체');
  const filters = ['전체', '우선 개입', '승인 대기'];
  const shown = borrowers.filter(b => {
    if (filter === '우선 개입') return b.state === 'caution' || b.state === 'risk';
    if (filter === '승인 대기') return b.approval === 'pending';
    return true;
  });
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'var(--miri-surface)',
      border: '1px solid var(--miri-hairline)',
      borderRadius: 'var(--radius-md)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '16px 20px',
      borderBottom: '1px solid var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 700,
      color: 'var(--miri-ink)'
    }
  }, "\uC8FC\uBAA9 \uCC28\uC8FC \uD050"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)'
    }
  }, "\uC545\uD654 \uC18D\uB3C4 + \uC790\uAE08 \uACF5\uBC31 \uC784\uBC15\uC21C")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, filters.map(f => {
    const active = f === filter;
    return /*#__PURE__*/React.createElement("button", {
      key: f,
      onClick: () => setFilter(f),
      style: {
        fontFamily: 'var(--font-ui)',
        fontSize: 13,
        fontWeight: 600,
        padding: '6px 13px',
        borderRadius: 'var(--radius-sm)',
        cursor: 'pointer',
        color: active ? '#fff' : 'var(--miri-ink-soft)',
        background: active ? 'var(--miri-primary-strong)' : 'var(--miri-surface)',
        border: active ? '1px solid var(--miri-primary-strong)' : '1px solid var(--miri-hairline-strong)',
        transition: 'all 120ms ease'
      },
      onMouseEnter: e => {
        if (!active) e.currentTarget.style.background = 'var(--miri-surface-cool)';
      },
      onMouseLeave: e => {
        if (!active) e.currentTarget.style.background = 'var(--miri-surface)';
      }
    }, f);
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '220px 1fr 92px 168px',
      gap: 16,
      padding: '10px 20px',
      background: 'var(--miri-surface-cool)',
      fontSize: 11,
      fontWeight: 600,
      letterSpacing: '0.03em',
      textTransform: 'uppercase',
      color: 'var(--miri-muted)',
      borderBottom: '1px solid var(--miri-hairline)'
    }
  }, /*#__PURE__*/React.createElement("span", null, "\uCC28\uC8FC \xB7 \uC0C1\uD0DC"), /*#__PURE__*/React.createElement("span", null, "\uC65C \uBA3C\uC800 \uBD10\uC57C \uD558\uB294\uC9C0"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: 'right',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 4
    },
    title: "\uCD5C\uADFC \uB9E4\uCD9C\xB7\uC815\uC0B0\xB7\uB9AC\uBDF0 \uBCC0\uD654 \uAE30\uBC18 \xB7 \uB192\uC744\uC218\uB85D \uC774\uBC88 \uC8FC \uD655\uC778 \uC6B0\uC120"
  }, "\uAD00\uCC30 \uC810\uC218", /*#__PURE__*/React.createElement("span", {
    style: {
      width: 13,
      height: 13,
      borderRadius: 999,
      border: '1px solid var(--miri-hairline-strong)',
      color: 'var(--miri-muted)',
      fontSize: 9,
      fontWeight: 700,
      display: 'inline-grid',
      placeItems: 'center',
      textTransform: 'none',
      cursor: 'help'
    }
  }, "i")), /*#__PURE__*/React.createElement("span", null, "\uB2F4\uB2F9 \xB7 \uC2B9\uC778")), shown.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '40px 20px',
      textAlign: 'center',
      fontSize: 13,
      color: 'var(--miri-muted)'
    }
  }, "\uD574\uB2F9 \uC870\uAC74\uC758 \uCC28\uC8FC\uAC00 \uC5C6\uC5B4\uC694.") : shown.map(b => /*#__PURE__*/React.createElement(QRow, {
    key: b.id,
    b: b,
    selected: selectedId === b.id,
    onClick: () => onSelect(b.id)
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      padding: '11px 20px',
      borderTop: '1px solid var(--miri-hairline)',
      background: 'var(--miri-surface-cool)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 14,
      height: 14,
      borderRadius: 999,
      border: '1px solid var(--miri-hairline-strong)',
      color: 'var(--miri-muted)',
      fontSize: 9,
      fontWeight: 700,
      display: 'inline-grid',
      placeItems: 'center',
      flex: 'none'
    }
  }, "i"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--miri-muted)'
    }
  }, /*#__PURE__*/React.createElement("b", {
    style: {
      fontWeight: 600,
      color: 'var(--miri-ink-soft)'
    }
  }, "\uAD00\uCC30 \uC810\uC218"), "\uB294 \uCD5C\uADFC \uB9E4\uCD9C\xB7\uC815\uC0B0\xB7\uB9AC\uBDF0 \uBCC0\uD654\uB97C \uBC14\uD0D5\uC73C\uB85C \uD55C \uD655\uC778 \uC6B0\uC120\uB3C4\uC608\uC694. \uB192\uC744\uC218\uB85D \uC774\uBC88 \uC8FC\uC5D0 \uBA3C\uC800 \uC0B4\uD3B4\uBCF4\uBA74 \uC88B\uB2E4\uB294 \uB73B\uC774\uBA70, \uC2E0\uC6A9\uD3C9\uAC00 \uC810\uC218\uAC00 \uC544\uB2C8\uC5D0\uC694.")));
}
Object.assign(window, {
  Queue
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/staff-dashboard/queue.jsx", error: String((e && e.message) || e) }); }

// verification.app.js
try { (() => {
/* MIRI 검증 — 사후관리 · 개입 효과 (직원 업무 관점)
   케어 액션이 실제로 위험을 낮췄는지 전후로 확인하고, 미개선 케이스를
   재상담·대면상담·채무조정·재기지원으로 에스컬레이션한다. 모델 성능(AUC)도 함께. */
(function () {
  const {
    useState: useStateV,
    useMemo: useMemoV
  } = React;
  const CDV = () => window.MIRICareData;
  function clampV(v) {
    return Math.max(8, Math.min(98, Math.round(v)));
  }
  function prepost(b) {
    if (b.status === 'reopen') return {
      intervened: true,
      before: clampV(b.score - 7),
      after: b.score,
      result: 'worse'
    };
    if (b.status === 'done' || b.status === 'confirmed') {
      const imp = 9 + b.name.length * 3 % 9;
      return {
        intervened: true,
        before: clampV(b.score + imp),
        after: b.score,
        result: 'better'
      };
    }
    if (b.status === 'preparing') return {
      intervened: true,
      before: clampV(b.score + 5),
      after: b.score,
      result: 'progress'
    };
    return {
      intervened: false
    };
  }
  const RESULT_META = {
    better: {
      label: '개선',
      tone: 'a',
      next: '정기 점검 유지'
    },
    progress: {
      label: '진행 중',
      tone: 'b',
      next: '상담 진행 · 경과 관찰'
    },
    worse: {
      label: '미개선',
      tone: 'd',
      next: '에스컬레이션 검토'
    }
  };
  function GbadgeV({
    grade
  }) {
    const m = CDV().GRADE_META[grade];
    return /*#__PURE__*/React.createElement("span", {
      className: 'gbadge g-' + m.tone
    }, /*#__PURE__*/React.createElement("span", {
      className: "gb-l"
    }, grade), /*#__PURE__*/React.createElement("span", {
      className: "gb-t"
    }, m.label));
  }
  function SignalV({
    grade
  }) {
    const m = CDV().GRADE_META[grade];
    return /*#__PURE__*/React.createElement("span", {
      className: 'sigdot t-' + m.tone,
      title: grade + ' ' + m.label
    }, /*#__PURE__*/React.createElement("i", null), m.label);
  }
  function Kpi({
    label,
    value,
    unit,
    meta,
    tone
  }) {
    return /*#__PURE__*/React.createElement("div", {
      className: 'ckpi' + (tone ? ' t-' + tone : '')
    }, /*#__PURE__*/React.createElement("div", {
      className: "ckpi-l"
    }, label), /*#__PURE__*/React.createElement("div", {
      className: "ckpi-v"
    }, value, unit && /*#__PURE__*/React.createElement("small", null, unit)), /*#__PURE__*/React.createElement("div", {
      className: "ckpi-m"
    }, meta));
  }
  const ESCALATION = [{
    key: 'recall',
    step: '1',
    title: '재상담',
    desc: '추가 자료를 확인하고 다시 상담 일정을 잡습니다.'
  }, {
    key: 'face',
    step: '2',
    title: '대면 상담',
    desc: '지점 방문으로 깊이 있는 점검을 진행합니다.'
  }, {
    key: 'debt',
    step: '3',
    title: '채무조정',
    desc: '새출발기금 등 채무조정으로 상환 부담을 조정합니다.'
  }, {
    key: 'restart',
    step: '4',
    title: '재기지원 연계',
    desc: '재기지원 컨설팅·정책자금으로 재기를 돕습니다.'
  }];
  function App() {
    const list = useMemoV(() => CDV().list(), []);
    const rows = useMemoV(() => list.map(b => ({
      b,
      pp: prepost(b)
    })).filter(r => r.pp.intervened).sort((a, c) => a.pp.after - a.pp.before - (c.pp.after - c.pp.before)), [list]);
    const intervened = rows.length;
    const better = rows.filter(r => r.pp.result === 'better').length;
    const worse = rows.filter(r => r.pp.result === 'worse').length;
    const progress = rows.filter(r => r.pp.result === 'progress').length;
    const avgChange = Math.round(rows.reduce((s, r) => s + (r.pp.after - r.pp.before), 0) / rows.length * 10) / 10;
    const worseRows = rows.filter(r => r.pp.result === 'worse');
    const [esc, setEsc] = useStateV({});
    const [vres, setVres] = useStateV('all');
    const [vgrade, setVgrade] = useStateV('all');
    const [toast, setToast] = useStateV({
      msg: '',
      on: false
    });
    const showToast = msg => {
      setToast({
        msg,
        on: true
      });
      setTimeout(() => setToast(t => ({
        ...t,
        on: false
      })), 2200);
    };
    const assign = (caseId, key, label) => {
      setEsc(s => ({
        ...s,
        [caseId]: key
      }));
      showToast(label + ' 조치로 배정 (데모)');
    };
    return /*#__PURE__*/React.createElement("div", {
      className: "page"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pagehead"
    }, /*#__PURE__*/React.createElement("h1", null, "\uCF00\uC5B4 \uC131\uACFC \xB7 \uC0AC\uD6C4\uAD00\uB9AC"), /*#__PURE__*/React.createElement("p", null, "\uCF00\uC5B4 \uC561\uC158\uC774 \uC2E4\uC81C\uB85C \uC704\uD5D8\uC744 \uB0AE\uCDC4\uB294\uC9C0 \uC804\uD6C4\uB85C \uD655\uC778\uD558\uACE0, \uAC1C\uC120\uB418\uC9C0 \uC54A\uC740 \uCF00\uC774\uC2A4\uB294 \uB2E4\uC74C \uC870\uCE58\uB85C \uC5F0\uACC4\uD569\uB2C8\uB2E4. \uBAA8\uB378 \uC131\uB2A5\uB3C4 \uD568\uAED8 \uC810\uAC80\uD569\uB2C8\uB2E4.")), /*#__PURE__*/React.createElement("div", {
      className: "ckpis vf-kpis"
    }, /*#__PURE__*/React.createElement(Kpi, {
      label: "\uAC1C\uC785 \uCF00\uC774\uC2A4",
      value: intervened,
      unit: "\uAC74",
      meta: "\uCD5C\uADFC 90\uC77C"
    }), /*#__PURE__*/React.createElement(Kpi, {
      label: "\uAC1C\uC120",
      value: better,
      unit: "\uAC74",
      meta: Math.round(better / intervened * 100) + '% 개선',
      tone: "good"
    }), /*#__PURE__*/React.createElement(Kpi, {
      label: "\uC9C4\uD589 \uC911",
      value: progress,
      unit: "\uAC74",
      meta: "\uC0C1\uB2F4 \uC9C4\uD589 \uB2E8\uACC4"
    }), /*#__PURE__*/React.createElement(Kpi, {
      label: "\uBBF8\uAC1C\uC120",
      value: worse,
      unit: "\uAC74",
      meta: "\uC5D0\uC2A4\uCEEC\uB808\uC774\uC158 \uB300\uC0C1",
      tone: "danger"
    }), /*#__PURE__*/React.createElement(Kpi, {
      label: "\uD3C9\uADE0 \uC704\uD5D8\uC810\uC218 \uBCC0\uD654",
      value: (avgChange > 0 ? '+' : '') + avgChange,
      meta: "\uAC1C\uC785 \uC804 \uB300\uBE44",
      tone: avgChange < 0 ? 'good' : 'warn'
    }), /*#__PURE__*/React.createElement(Kpi, {
      label: "\uBAA8\uB378 AUC",
      value: "0.86",
      meta: "\uC870\uAE30\uACBD\uBCF4 \uD310\uBCC4\uB825"
    })), /*#__PURE__*/React.createElement("div", {
      className: "vf-grid"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card vf-table-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "vf-card-top"
    }, /*#__PURE__*/React.createElement("div", {
      className: "vf-card-h"
    }, "\uCF00\uC774\uC2A4\uBCC4 \uC804\uD6C4 \uC704\uD5D8\uC810\uC218 ", /*#__PURE__*/React.createElement("span", {
      className: "vf-card-cnt"
    }, rows.filter(r => (vres === 'all' || r.pp.result === vres) && (vgrade === 'all' || r.b.grade === vgrade)).length, "\uAC74")), /*#__PURE__*/React.createElement("div", {
      className: "vf-filterbar"
    }, /*#__PURE__*/React.createElement("div", {
      className: "vf-fgroup"
    }, [['all', '전체'], ['better', '개선'], ['progress', '진행 중'], ['worse', '미개선']].map(f => /*#__PURE__*/React.createElement("button", {
      type: "button",
      key: f[0],
      className: 'vf-fbtn' + (vres === f[0] ? ' on' : ''),
      onClick: () => setVres(f[0])
    }, f[1]))), /*#__PURE__*/React.createElement("div", {
      className: "vf-fgroup"
    }, [['all', '전등급'], ['D', 'D'], ['C', 'C'], ['B', 'B'], ['A', 'A']].map(f => /*#__PURE__*/React.createElement("button", {
      type: "button",
      key: f[0],
      className: 'vf-fbtn sm' + (vgrade === f[0] ? ' on' : ''),
      onClick: () => setVgrade(f[0])
    }, f[1]))))), /*#__PURE__*/React.createElement("div", {
      className: "vf-table"
    }, /*#__PURE__*/React.createElement("div", {
      className: "vf-thead"
    }, /*#__PURE__*/React.createElement("span", null, "\uACE0\uAC1D \xB7 \uB4F1\uAE09"), /*#__PURE__*/React.createElement("span", {
      className: "vf-c"
    }, "\uAC1C\uC785 \uC804"), /*#__PURE__*/React.createElement("span", {
      className: "vf-c"
    }, "\uD604\uC7AC"), /*#__PURE__*/React.createElement("span", {
      className: "vf-c"
    }, "\uBCC0\uD654"), /*#__PURE__*/React.createElement("span", {
      className: "vf-c"
    }, "\uACB0\uACFC"), /*#__PURE__*/React.createElement("span", null, "\uB2E4\uC74C \uC870\uCE58")), (() => {
      const toneOf = s => CDV().GRADE_META[CDV().gradeOf(s)].tone;
      const shownRows = rows.filter(r => (vres === 'all' || r.pp.result === vres) && (vgrade === 'all' || r.b.grade === vgrade));
      return shownRows.length ? shownRows.map(r => {
        const ch = r.pp.after - r.pp.before,
          rm = RESULT_META[r.pp.result];
        return /*#__PURE__*/React.createElement("div", {
          className: "vf-trow",
          key: r.b.id
        }, /*#__PURE__*/React.createElement("div", {
          className: "vf-cust"
        }, /*#__PURE__*/React.createElement("span", {
          className: "vf-sig"
        }, /*#__PURE__*/React.createElement(SignalV, {
          grade: r.b.grade
        })), /*#__PURE__*/React.createElement("div", {
          className: "vf-cust-n"
        }, r.b.name)), /*#__PURE__*/React.createElement("span", {
          className: "vf-c vf-num"
        }, /*#__PURE__*/React.createElement("i", {
          className: 'vf-ndot t-' + toneOf(r.pp.before)
        }), r.pp.before), /*#__PURE__*/React.createElement("span", {
          className: "vf-c vf-num"
        }, /*#__PURE__*/React.createElement("i", {
          className: 'vf-ndot t-' + toneOf(r.pp.after)
        }), r.pp.after), /*#__PURE__*/React.createElement("span", {
          className: 'vf-c vf-chg ' + (ch < 0 ? 'down' : ch > 0 ? 'up' : 'flat')
        }, ch < 0 ? '▼' : ch > 0 ? '▲' : '±', Math.abs(ch)), /*#__PURE__*/React.createElement("span", {
          className: "vf-c"
        }, /*#__PURE__*/React.createElement("span", {
          className: 'vf-rbadge g-' + rm.tone
        }, rm.label)), /*#__PURE__*/React.createElement("span", {
          className: "vf-next"
        }, esc[r.b.id] ? '→ ' + {
          recall: '재상담',
          face: '대면 상담',
          debt: '채무조정',
          restart: '재기지원'
        }[esc[r.b.id]] + ' 배정됨' : rm.next));
      }) : /*#__PURE__*/React.createElement("div", {
        className: "vf-noresult"
      }, "\uD574\uB2F9 \uC870\uAC74\uC758 \uCF00\uC774\uC2A4\uAC00 \uC5C6\uC5B4\uC694.");
    })())), /*#__PURE__*/React.createElement("aside", {
      className: "vf-side"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card vf-esc"
    }, /*#__PURE__*/React.createElement("div", {
      className: "vf-card-h"
    }, "\uBBF8\uAC1C\uC120 \uCF00\uC774\uC2A4 \uC5D0\uC2A4\uCEEC\uB808\uC774\uC158"), /*#__PURE__*/React.createElement("div", {
      className: "vf-esc-sub"
    }, worse, "\uAC74\uC774 \uAC1C\uC785 \uD6C4\uC5D0\uB3C4 \uC704\uD5D8\uC774 \uB0AE\uC544\uC9C0\uC9C0 \uC54A\uC558\uC5B4\uC694. \uB2E4\uC74C \uB2E8\uACC4\uB85C \uC5F0\uACC4\uD558\uC138\uC694."), worseRows.map(r => /*#__PURE__*/React.createElement("div", {
      className: "vf-esc-case",
      key: r.b.id
    }, /*#__PURE__*/React.createElement("div", {
      className: "vf-esc-cust"
    }, /*#__PURE__*/React.createElement("span", {
      className: "vf-esc-name"
    }, r.b.name), /*#__PURE__*/React.createElement("span", {
      className: "vf-esc-chg"
    }, "\uAC1C\uC785 \uC804 ", r.pp.before, " \u2192 \uD604\uC7AC ", r.pp.after)), /*#__PURE__*/React.createElement("div", {
      className: "vf-esc-opts"
    }, ESCALATION.map(e => /*#__PURE__*/React.createElement("button", {
      type: "button",
      key: e.key,
      className: 'vf-esc-btn' + (esc[r.b.id] === e.key ? ' on' : ''),
      onClick: () => assign(r.b.id, e.key, e.title)
    }, e.title)))))), /*#__PURE__*/React.createElement("div", {
      className: "card vf-ladder"
    }, /*#__PURE__*/React.createElement("div", {
      className: "vf-card-h"
    }, "\uC5D0\uC2A4\uCEEC\uB808\uC774\uC158 \uB2E8\uACC4"), ESCALATION.map(e => /*#__PURE__*/React.createElement("div", {
      className: "vf-ladder-row",
      key: e.key
    }, /*#__PURE__*/React.createElement("span", {
      className: "vf-ladder-num"
    }, e.step), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      className: "vf-ladder-t"
    }, e.title), /*#__PURE__*/React.createElement("div", {
      className: "vf-ladder-d"
    }, e.desc))))))), /*#__PURE__*/React.createElement("div", {
      className: 'toast' + (toast.on ? ' on' : ''),
      role: "status",
      "aria-live": "polite"
    }, toast.msg));
  }
  (function () {
    let root = null;
    function doMount(el) {
      if (!el) return;
      if (!root) root = ReactDOM.createRoot(el);
      root.render(/*#__PURE__*/React.createElement(App, null));
    }
    window.MIRIVerification = {
      mount: doMount,
      unmount: function () {
        if (root) {
          root.unmount();
          root = null;
        }
      },
      __ready: true
    };
    var existing = document.getElementById('verification-mount');
    if (existing && existing.parentNode) {
      var fresh = document.createElement('div');
      fresh.id = 'verification-mount';
      fresh.className = existing.className;
      existing.parentNode.replaceChild(fresh, existing);
      doMount(fresh);
    }
  })();
})();
})(); } catch (e) { __ds_ns.__errors.push({ path: "verification.app.js", error: String((e && e.message) || e) }); }

__ds_ns.Button = __ds_scope.Button;

__ds_ns.EvidenceChip = __ds_scope.EvidenceChip;

__ds_ns.SignalBadge = __ds_scope.SignalBadge;

__ds_ns.BottomSheet = __ds_scope.BottomSheet;

__ds_ns.SignalCard = __ds_scope.SignalCard;

__ds_ns.DataTable = __ds_scope.DataTable;

__ds_ns.FormField = __ds_scope.FormField;

__ds_ns.Modal = __ds_scope.Modal;

__ds_ns.SearchInput = __ds_scope.SearchInput;

__ds_ns.Select = __ds_scope.Select;

__ds_ns.TextInput = __ds_scope.TextInput;

__ds_ns.Textarea = __ds_scope.Textarea;

__ds_ns.ApprovalStatus = __ds_scope.ApprovalStatus;

__ds_ns.Delta = __ds_scope.Delta;

__ds_ns.DonutChart = __ds_scope.DonutChart;

__ds_ns.KpiCard = __ds_scope.KpiCard;

__ds_ns.QueueRow = __ds_scope.QueueRow;

__ds_ns.RegionMap = __ds_scope.RegionMap;

__ds_ns.SignalDot = __ds_scope.SignalDot;

__ds_ns.StepFlow = __ds_scope.StepFlow;

__ds_ns.TrendLine = __ds_scope.TrendLine;

})();
