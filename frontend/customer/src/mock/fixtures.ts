/* 미리(Miri) 고객 앱 mock 픽스처 — 박진철(정읍 한식당) 히어로 기준.
   §2 예시 응답은 "API명세_고객화면_v1.md" 그대로,
   홈 전용 데이터(HOME_SUMMARY)·AI 추천 질문(ASSISTANT_FAQ)·상담 선택지(CONSULT_OPTIONS)는
   "MIRI 고객앱 데모.html"의 데이터와 일치시켰다.
   ⚠️ 고객 문안 금지어: 위험/부실/연체/경고/회수/한도 축소/등급 문자/숫자 점수. */

import type {
  AssistantContext,
  ConsentResponse,
  ConsultHistoryItem,
  ConsultMethod,
  ConsultPurpose,
  ConsultResponse,
  ConsultTime,
  CustomerMe,
  Diagnosis,
  HomeSignal,
  SupportResponse,
} from '@/api/types'

/* ===== ① 내 정보 ===== */
export const ME: CustomerMe = {
  store: {
    name: '정읍 한식당',
    owner: '박진철',
    biz: '한식',
    region: '전북 정읍시',
    since: '2019.03',
    bizNoMasked: '123-**-****',
    addrMasked: '전북 정읍시 수성동 ***',
  },
  loyalty: { years: 5, sinceYear: '2019' },
  connections: [
    { id: 'bank', name: '전북은행 대출·계좌 정보', desc: '대출·계좌·상환 정보', state: 'done' },
    { id: 'sales', name: '운영·매출 데이터', desc: '월매출·원가·순익 흐름', state: 'done' },
    { id: 'area', name: '상권·공공 데이터', desc: '상권·인구 변화', state: 'done' },
    { id: 'ext', name: '리뷰·채용 등 공개 운영 신호', desc: '공개 정보 있을 때만 참고', state: 'none' },
  ],
}

/* ===== ② 진단 ===== */
export const DIAGNOSIS: Diagnosis = {
  status: 'caution',
  statusLine: '부담이 커지기 전에 점검해볼 시점이에요',
  lead: '매출과 비용 흐름을 함께 점검해볼 시점이에요',
  summary:
    '지난달보다 매출은 낮아지고 고정비 부담은 조금 커졌어요. 다만 거래·상환 관계는 탄탄해서, 지금 점검하면 충분히 대비할 수 있어요.',
  assess: [
    { key: 'sales', name: '매출 흐름', state: 'watch', score: 64, desc: '최근 3개월 매출이 완만히 줄었어요.' },
    { key: 'tenure', name: '거래 지속성', state: 'safe', score: 88, desc: '전북은행과 5년째 거래를 이어오고 있어요.' },
    { key: 'repay', name: '상환 성실도', state: 'safe', score: 95, desc: '대출 상환을 한 번도 늦춘 적이 없어요.' },
    { key: 'cashflow', name: '현금흐름', state: 'caution', score: 56, desc: '고정비 부담이 늘어 여유가 조금 줄었어요.' },
  ],
  sales6: [
    { m: '1월', v: 1520 },
    { m: '2월', v: 1480 },
    { m: '3월', v: 1510 },
    { m: '4월', v: 1390 },
    { m: '5월', v: 1350 },
    { m: '6월', v: 1280 },
  ],
  salesUnit: '만원',
  areaCompare: [
    { k: '월매출 흐름', mine: '-8%', area: '-5%', note: '주변도 함께 둔화되는 흐름' },
    { k: '고정비 비중', mine: '38%', area: '31%', note: '내 매장이 조금 높은 편' },
    { k: '단골 재방문', mine: '41%', area: '36%', note: '단골이 탄탄한 편이에요' },
  ],
  areaScope: '정읍 · 한식 기준',
  why: [
    { tag: '매출', lead: '최근 6개월 완만히 감소', detail: '월 평균 약 3%씩 줄어들었어요.' },
    { tag: '고정비', lead: '비중이 늘어났어요', detail: '임대료·재료비 등이 매출 대비 높아졌어요.' },
    { tag: '상권', lead: '주변도 함께 둔화', detail: '인근 한식 상권이 전반적으로 완만한 흐름이에요.' },
  ],
  whyFoot: { evidence: '카드매출·정산·상권', scope: '매출·상권' },
}

/* ===== ③ 홈 신호 ===== */
export const HOME_SIGNAL: HomeSignal = {
  headsup: {
    label: '미리 챙기면 좋은 점',
    updatedAt: '오늘 09:20',
    title: '6월 넷째 주에 결제가 몰려 있어요',
    desc: '식자재·인건비·상환일이 같은 주에 겹쳐요. 미리 보면 부담을 줄일 수 있어요.',
  },
  signalSheet: {
    intro:
      '고정비와 결제일이 겹쳐 이번 주 현금흐름이 빡빡해질 수 있어요. 부담이 커지기 전에 함께 살펴보면 좋아요.',
    rows: [
      { k: '카드매출', v: '지난달 대비 -8%' },
      { k: '고정비', v: '부담 증가 · 6월 넷째 주 집중' },
      { k: '거래 신뢰', v: '5년 · 정산 지연 없음' },
    ],
    chips: { 출처: '카드매출·정산', '동의 범위': '운영·매출 분석', '최근 업데이트': '오늘 09:20' },
  },
}

/* ===== ④ 부담 줄이는 방법 ===== */
export const SUPPORT: SupportResponse = {
  lead: '상담 전에, 도움이 될 만한 방법을 먼저 모아봤어요',
  cards: [
    { purpose: '상환조정', title: '상환 일정 조정 상담', desc: '이번 달 상환 부담을 낮출 수 있는지 확인해요' },
    { purpose: '정책자금', title: '정책자금 가능성 확인', desc: '업종·지역 기준으로 신청 가능한 지원을 살펴봐요' },
    { purpose: '비용점검', title: '비용 구조 점검', desc: '임대료·재료비 부담 변화를 함께 정리해요' },
  ],
  note: '제안은 참고용이에요. 실제 도움은 상담에서 함께 정해요',
}

/* ===== ⑤ 상담 신청 — 명세 예시 응답 (mock postConsult의 골격) ===== */
export const CONSULT_RESPONSE_EXAMPLE: ConsultResponse = {
  ok: true,
  request: {
    id: 'REQ-20260610-001',
    purpose: '상환 일정 조정',
    method: '전화 상담',
    time: '내일 오전',
    status: 'received',
    contactBy: '내일 오전 중',
    createdAt: '오늘 09:31',
  },
  nextSteps: [
    { n: '1', title: '담당자 배정', desc: '전북은행 정읍지점 관계금융 담당이 배정돼요' },
    { n: '2', title: '연락', desc: '내일 오전 중 연락드릴 예정이에요' },
    { n: '3', title: '조건 확인', desc: '사장님 상황에 맞는 지원 방법을 함께 확인해요' },
  ],
}

/* ===== ⑥ 상담 내역 — 명세 예시 1건 (localStorage 누적분과 합쳐 반환) ===== */
export const CONSULT_HISTORY_SEED: ConsultHistoryItem[] = [
  {
    id: 'REQ-20260412',
    purpose: '비용절감 컨설팅',
    method: '지점 방문',
    date: '2026.04.12',
    status: 'done',
    statusLabel: '상담 완료',
  },
]

/** 상담 상태 enum → 고객 표시 라벨 */
export const CONSULT_STATUS_LABEL: Record<'received' | 'assigned' | 'done', string> = {
  received: '접수됨',
  assigned: '담당 배정',
  done: '상담 완료',
}

/* ===== ⑧ 동의·연결 ===== */
export const CONSENT: ConsentResponse = {
  groups: [
    {
      id: 'req',
      label: '필수 동의',
      required: true,
      agreed: true,
      items: [
        { id: 'req-tos', name: '서비스 이용약관', agreed: true },
        { id: 'req-privacy', name: '개인정보 수집·이용', agreed: true },
        { id: 'req-credit', name: '신용정보·사업자정보 활용', agreed: true },
      ],
    },
    {
      id: 'data',
      label: '데이터 연결 동의',
      required: true,
      agreed: true,
      items: [
        { id: 'data-sales', name: '매출·정산 데이터', agreed: true },
        { id: 'data-area', name: '상권·공공 데이터', agreed: true },
      ],
    },
    {
      id: 'opt',
      label: '선택 동의',
      required: false,
      agreed: true,
      items: [
        { id: 'opt-signal', name: '공개 운영 신호 참고', agreed: true },
        { id: 'opt-marketing', name: '혜택·마케팅 알림', agreed: false },
      ],
    },
  ],
}

/* ===== 홈 화면 전용 데이터 (명세 §3 — API 연동 계획 없음, 순수 mock) =====
   데모 HTML screenHome 데이터와 1:1 일치. */

export interface PayFeedItem {
  /** 결제 시각 (예: "오후 8:42") */
  time: string
  /** 상대 시각 (예: "방금 전") */
  rel: string
  /** 카드사 짧은 표기 (브랜드 아바타용) */
  brandShort: string
  /** 카드 이름 */
  card: string
  /** 카드사 브랜드 컬러 — 외부 브랜드 식별색(데이터)이며 DS 신호색 아님. JB는 var(--miri-primary-bank). */
  brandColor: string
  amount: number
  /** 방금 들어온 결제 강조 */
  fresh: boolean
}

export interface GoodNewsItem {
  k: string
  v: string
  desc: string
}

export interface HomeSummary {
  todaySales: {
    amount: number
    vsYesterdayPct: number
    count: number
    avgTicket: number
    /** 최근 7일 스파크 막대 (상대값) */
    spark: number[]
  }
  payFeed: PayFeedItem[]
  goodNews: GoodNewsItem[]
}

export const HOME_SUMMARY: HomeSummary = {
  todaySales: {
    amount: 874000,
    vsYesterdayPct: 12,
    count: 23,
    avgTicket: 38000,
    spark: [42, 55, 48, 61, 52, 67, 71],
  },
  payFeed: [
    { time: '오후 8:42', rel: '방금 전', brandShort: 'JB', card: '전북은행 체크', brandColor: 'var(--miri-primary-bank)', amount: 23000, fresh: true },
    { time: '오후 8:30', rel: '12분 전', brandShort: '신한', card: '신한카드', brandColor: '#1B4D9B', amount: 41500, fresh: false },
    { time: '오후 8:04', rel: '38분 전', brandShort: 'JB', card: '전북은행 BC카드', brandColor: 'var(--miri-primary-bank)', amount: 11000, fresh: false },
    { time: '오후 7:42', rel: '1시간 전', brandShort: '삼성', card: '삼성카드', brandColor: '#1428A0', amount: 9000, fresh: false },
  ],
  goodNews: [
    { k: '주변과 비교', v: '64%', desc: '동네 한식당 평균(52%)보다 높아요' },
    { k: '이번 주 결제 건수', v: '312건', desc: '지난주보다 18건 늘었어요' },
    { k: '점심 매출', v: '꾸준', desc: '최근 2주 안정적으로 유지돼요' },
  ],
}

/* ===== AI 도우미 추천 질문 + 답변 (⑦ mock) — 데모 HTML aiQuestions 일치 ===== */

export interface AssistantFaqItem {
  q: string
  answer: string
  evidence: string
  cta: { go: string; label: string }
}

export const ASSISTANT_FAQ: Record<AssistantContext, AssistantFaqItem[]> = {
  home: [
    {
      q: '이번 주 챙길 게 있어요?',
      answer:
        '이번 주는 부가세 납부일과 식자재 대금 결제일이 겹쳐요. 잠시 잔액 부담이 커질 수 있어, 상담 예약을 도와드릴게요.',
      evidence: '결제 일정 · 현금흐름',
      cta: { go: 'consult', label: '상담 예약 도와줘' },
    },
    {
      q: '오늘 상태가 무슨 뜻이에요?',
      answer:
        "매출이 지난달보다 조금 낮아지고 고정비 부담이 커진 시점이에요. 걱정보다는 '미리 점검' 안내로 봐주세요.",
      evidence: '월매출 · 고정비',
      cta: { go: 'diagnosis', label: '가게 흐름 보기' },
    },
    {
      q: '받을 수 있는 지원이 있어요?',
      answer:
        '새 대출보다 상환 부담을 줄이는 방법(만기연장·상환방식 조정)을 먼저 확인하면 좋아요. 상담으로 가능 여부를 봐드려요.',
      evidence: '상환 부담 · 지원 매칭',
      cta: { go: 'consult', label: '상담 신청하기' },
    },
  ],
  diagnosis: [
    {
      q: '매출이 줄어든 게 우리 가게만 그런가요?',
      answer:
        '최근 6개월 흐름을 보면 주변 한식 상권도 함께 완만히 둔화됐어요. 우리 가게만의 문제라기보다 상권 흐름이 같이 반영된 부분이 커요. 위치·시간대 강점을 살리는 쪽으로 함께 보면 좋아요.',
      evidence: '월매출 흐름 · 상권 비교',
      cta: { go: 'consult', label: '맞춤 상담 신청' },
    },
    {
      q: '고정비 부담을 어떻게 줄일 수 있어요?',
      answer:
        '임대료·인건비처럼 매달 나가는 비용을 먼저 점검하고, 상환 방식을 조정할 수 있는지 함께 보면 도움이 돼요. 새로 빌리기보다 지금 나가는 흐름을 가볍게 만드는 게 먼저예요.',
      evidence: '고정비 · 현금흐름',
      cta: { go: 'support', label: '부담 줄이는 방법 보기' },
    },
    {
      q: '상환일을 매출에 맞춰 옮길 수 있나요?',
      answer:
        '결제가 몰리는 주를 피해 상환일을 옮기거나 만기를 늘리는 방법을 상담에서 확인할 수 있어요. 사장님 상황에 맞춰 담당자가 함께 정리해 드려요.',
      evidence: '상환 부담 · 결제 일정',
      cta: { go: 'consult', label: '상담 신청하기' },
    },
  ],
  info: [
    {
      q: '지금 받을 수 있는 혜택이 있나요?',
      answer:
        '전북은행과 오래 거래해 주신 사장님께는 관계금융 우대 상담과 전담 담당자 연결을 안내드려요. 상담에서 사장님 상황에 맞는 지원도 함께 살펴봐요.',
      evidence: '거래 연차 · 우대 안내',
      cta: { go: 'consult', label: '상담 신청하기' },
    },
    {
      q: '상담은 어떻게 신청하나요?',
      answer:
        '상담 탭에서 도움이 필요한 내용과 방식(전화·방문·비대면), 희망 시간을 고르면 담당자가 검토 후 연락드려요. 자동으로 진행되는 건 없어요.',
      evidence: '상담 신청 안내',
      cta: { go: 'consult', label: '상담 신청하기' },
    },
    {
      q: '데이터 연결을 끄면 어떻게 되나요?',
      answer:
        '선택 동의는 동의 범위에서 항목별로 언제든 끄고 켤 수 있어요. 끄면 그 데이터는 더 이상 보지 않고, 필수 동의 범위 안에서만 살펴봐요.',
      evidence: '동의 범위 · 데이터 사용',
      cta: { go: 'info/consent', label: '동의 범위 보기' },
    },
  ],
  complete: [
    {
      q: '이제 뭐를 준비하면 돼요?',
      answer:
        '사업자등록증·최근 매출자료·입출금 내역을 미리 챙겨두시면 상담이 한결 빨라져요. 필수는 아니에요.',
      evidence: '상담 준비 안내',
      cta: { go: 'info', label: '상담 내역 보기' },
    },
    {
      q: '연락은 언제 와요?',
      answer:
        '희망하신 시간에 맞춰 정읍지점 담당자가 연락드려요. 일정이 바뀌면 알림으로 먼저 안내해 드려요.',
      evidence: '상담 일정 안내',
      cta: { go: 'home', label: '홈으로' },
    },
  ],
}

/* ===== 상담 선택지 카탈로그 (명세 §3 — 고정 enum + 표시 라벨, 데모 HTML 일치) ===== */

export const CONSULT_OPTIONS: {
  purposes: Array<{ id: ConsultPurpose; label: string; desc: string }>
  methods: Array<{ id: ConsultMethod; label: string }>
  times: ConsultTime[]
  /** 희망 시간 → 연락 예정 문구 */
  contactBy: Record<ConsultTime, string>
} = {
  purposes: [
    { id: '상환조정', label: '상환 일정 조정', desc: '이번 달 상환 부담을 낮출 수 있는지 확인해요' },
    { id: '정책자금', label: '정책자금·지원 확인', desc: '업종·지역 기준으로 신청 가능한 지원을 살펴봐요' },
    { id: '비용점검', label: '비용 구조 점검', desc: '임대료·재료비 부담 변화를 함께 정리해요' },
    { id: '운영자금', label: '운영자금 마련', desc: '재료비·인건비 등 단기 운영자금' },
    { id: '기타', label: '기타 상담', desc: '위에 없는 내용을 함께 상담하고 싶어요' },
  ],
  methods: [
    { id: '전화', label: '전화 상담' },
    { id: '지점', label: '지점 방문' },
    { id: '비대면', label: '비대면 상담' },
  ],
  times: ['오늘 오후', '내일 오전', '내일 오후', '이번 주 중'],
  contactBy: {
    '오늘 오후': '오늘 오후 6시 이전',
    '내일 오전': '내일 오전 중',
    '내일 오후': '내일 오후 중',
    '이번 주 중': '이번 주 안에',
  },
}
