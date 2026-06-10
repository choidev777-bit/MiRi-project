/* MIRI staff-dashboard — sample borrower data (honest, structured; no filler). */
window.MIRI_BORROWERS = [
  {
    id: 'b1', name: '민들레꽃집', segment: '서비스 · 군산 수송동', state: 'risk',
    score: 81, delta: 14, assignee: '박과장', approval: 'approved', last: '6/05',
    reason: '정산 지연 2건 + 카드매출 급감, 6/14 자금 공백 임박',
    evidence: [
      { kind: 'source', text: '카드매출, 배달정산, 리뷰 18건' },
      { kind: 'consent', text: '매출·정산 분석' },
      { kind: 'updated', text: '오늘 08:40' },
    ],
    drivers: [
      ['카드매출 4주 추세', '-28%', 'down'],
      ['정산 지연', '2건 (5/30, 6/03)', 'flag'],
      ['예상 자금 공백', '6/14', 'flag'],
      ['리뷰 부정 키워드', '완만', 'mid'],
    ],
    draft: '안녕하세요 사장님, 전북은행 박과장입니다. 최근 정산 일정과 운영자금을 함께 점검해 보면 도움이 될 것 같아 연락드립니다. 편한 시간에 짧게 통화 가능하실까요?',
  },
  {
    id: 'b2', name: '행복분식', segment: '외식업 · 전주 덕진구', state: 'caution',
    score: 64, delta: 9, assignee: '김상담', approval: 'pending', last: '5/28',
    reason: '6/14 자금 공백 예상, 리뷰 부정 키워드 2주 연속 증가',
    evidence: [
      { kind: 'source', text: '카드매출, 배달정산, 리뷰 24건' },
      { kind: 'consent', text: '매출·리뷰 분석' },
      { kind: 'updated', text: '오늘 09:20' },
    ],
    drivers: [
      ['저녁 6–9시 주문', '-12%', 'down'],
      ['주간 카드매출', '유지', 'mid'],
      ['예상 자금 공백', '6/14', 'flag'],
      ['리뷰 부정 키워드', '2주 연속 ↑', 'flag'],
    ],
    draft: '사장님 안녕하세요, 전북은행 김상담입니다. 저녁 시간 매출 흐름과 맞는 단기 운영자금·수수료 절감 프로그램을 안내드리고 싶어 연락드립니다. 통화 가능하신 시간이 있을까요?',
  },
  {
    id: 'b3', name: '우리수퍼', segment: '소매업 · 익산 영등동', state: 'watch',
    score: 48, delta: 4, assignee: '이주임', approval: 'draft', last: '6/01',
    reason: '저녁 매출 3주 완만한 감소, 단골 재방문은 유지',
    evidence: [
      { kind: 'source', text: '카드매출, 배달정산' },
      { kind: 'consent', text: '매출 분석' },
      { kind: 'updated', text: '어제 18:10' },
    ],
    drivers: [
      ['저녁 매출 3주 추세', '-7%', 'down'],
      ['단골 재방문', '유지', 'mid'],
      ['정산 지연', '없음', 'safe'],
      ['예상 자금 공백', '관측 안 됨', 'safe'],
    ],
    draft: '사장님 안녕하세요, 전북은행 이주임입니다. 최근 저녁 매출 흐름을 같이 살펴보고 도움이 될 만한 정보를 안내드리려 합니다. 편하실 때 답장 주세요.',
  },
  {
    id: 'b4', name: '초록세탁소', segment: '서비스 · 전주 완산구', state: 'watch',
    score: 43, delta: -3, assignee: '이주임', approval: 'sent', last: '6/04',
    reason: '계절 요인으로 매출 변동, 직전 상담 후 안정화 관찰 중',
    evidence: [
      { kind: 'source', text: '카드매출' },
      { kind: 'consent', text: '매출 분석' },
      { kind: 'updated', text: '어제 12:00' },
    ],
    drivers: [
      ['주간 매출', '+3%', 'safe'],
      ['직전 상담', '6/04 완료', 'safe'],
      ['정산 지연', '없음', 'safe'],
      ['예상 자금 공백', '관측 안 됨', 'safe'],
    ],
    draft: '사장님 안녕하세요, 전북은행 이주임입니다. 지난번 상담 이후 가게 흐름이 안정적으로 보여 감사 인사 겸 안부 전합니다. 추가로 필요하신 점 있으면 알려주세요.',
  },
];
