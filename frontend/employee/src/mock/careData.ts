/* MIRI 관계금융 케어 — 차주 포트폴리오 데이터 + 파생 엔진 (care-data.js TS 이식)
   컴팩트한 seed(고정 40명 = 데모 36 + 히어로 정렬 4) + 아키타입 기반으로
   등급/3·6·12개월 전망/점수추이/SHAP 위험요인/근거(매출·상권·금융행태)/AI요약/
   맞춤 금융지원(대출·정부지원·만기연장·재기지원)을 결정론적으로 파생한다.
   "감시"가 아니라 "조기 발견 → 케어 + 은행 수익기회" 톤. 자동 판정 아님.
   ※ 모든 파생은 순수 함수(난수 없음) — 빌드/세션마다 동일 데이터. */

import type {
  AppRequest,
  Arche,
  BorrowerDetail,
  BorrowerSeed,
  BorrowerSummary,
  CareAction,
  ChecklistItem,
  Evidence,
  FinanceRec,
  FinanceType,
  Forecast,
  Grade,
  PrepRecord,
  PrimaryAction,
  Product,
  ScriptResponse,
  ShapFactor,
} from '@/api/types'

// ---- 차주 seed (score: 위험점수 0~100, 높을수록 위험 / delta: 최근 1개월 변화, +면 악화) ----
const FIXED_SEED: BorrowerSeed[] = [
  // D — 우선 케어 대상
  // 앵커 차주(박진철·B-HERO-001): 백엔드 모델 산출과 정합 — D·점수≈90(0.90×100)·현금경색(cashgap)·RM 최연준
  { id: 'park', name: '정읍 한식당', owner: '박진철', store: '정읍 본점', biz: '외식업', region: '정읍', score: 90, delta: 6, rm: '최연준', arche: 'cashgap', status: 'preparing' },
  { id: 'haeng', name: '행복분식', owner: '오해숙', store: '전주 덕진점', biz: '외식업', region: '전주', score: 86, delta: 14, rm: '박과장', arche: 'cashgap', status: 'new' },
  { id: 'baram', name: '바람커피', owner: '신우람', store: '익산 모현점', biz: '외식업', region: '익산', score: 82, delta: 9, rm: '이주임', arche: 'sales', status: 'new' },
  { id: 'eunyoung', name: '은영치킨', owner: '최은영', store: '전주 효자점', biz: '외식업', region: '전주', score: 80, delta: 9, rm: '김상담', arche: 'sales', status: 'new' },
  { id: 'narae', name: '나래국밥', owner: '문나래', store: '군산 수송점', biz: '외식업', region: '군산', score: 78, delta: 7, rm: '박과장', arche: 'cost', status: 'reopen' },
  { id: 'sol', name: '솔밭삼겹살', owner: '한정수', store: '정읍 시내점', biz: '외식업', region: '정읍', score: 76, delta: 5, rm: '정대리', arche: 'settle', status: 'preparing' },
  // C — 주의
  { id: 'min', name: '민들레칼국수', owner: '강민들', store: '군산 수송점', biz: '외식업', region: '군산', score: 70, delta: 8, rm: '박과장', arche: 'seasonal', status: 'new' },
  { id: 'doori', name: '두리김밥', owner: '서두리', store: '김제 요촌점', biz: '외식업', region: '김제', score: 67, delta: 4, rm: '이주임', arche: 'card', status: 'confirmed' },
  { id: 'seo', name: '서가커피', owner: '서가람', store: '익산 영등점', biz: '외식업', region: '익산', score: 63, delta: 5, rm: '이주임', arche: 'newstore', status: 'new' },
  { id: 'minseo', name: '민서커피', owner: '김민서', store: '군산 나운점', biz: '외식업', region: '군산', score: 62, delta: 5, rm: '박과장', arche: 'seasonal', status: 'new' },
  { id: 'hanbit', name: '한빛해장국', owner: '윤한빛', store: '전주 효자점', biz: '외식업', region: '전주', score: 60, delta: 3, rm: '정대리', arche: 'sales', status: 'confirmed' },
  { id: 'onnuri', name: '온누리백반', owner: '배온누', store: '남원 도통점', biz: '외식업', region: '남원', score: 57, delta: 6, rm: '김상담', arche: 'seasonal', status: 'new' },
  { id: 'jang', name: '신시가지 카페', owner: '장미경', store: '전주 신시가지', biz: '외식업', region: '전주', score: 55, delta: 2, rm: '김상담', arche: 'cost', status: 'preparing' },
  // B — 양호
  { id: 'woori', name: '우리분식', owner: '조우리', store: '익산 영등점', biz: '외식업', region: '익산', score: 53, delta: 4, rm: '이주임', arche: 'card', status: 'new' },
  { id: 'jeonil', name: '전일식당', owner: '노전일', store: '군산 나운점', biz: '외식업', region: '군산', score: 51, delta: -2, rm: '박과장', arche: 'sales', status: 'confirmed' },
  { id: 'mirae', name: '미래순대국', owner: '천미래', store: '완주 봉동점', biz: '외식업', region: '완주', score: 49, delta: 3, rm: '정대리', arche: 'seasonal', status: 'new' },
  { id: 'sodam', name: '소담밥상', owner: '구소담', store: '전주 평화점', biz: '외식업', region: '전주', score: 47, delta: -3, rm: '김상담', arche: 'newstore', status: 'done' },
  { id: 'haerang', name: '해랑쌈밥', owner: '추해랑', store: '익산 부송점', biz: '외식업', region: '익산', score: 45, delta: 2, rm: '이주임', arche: 'sales', status: 'confirmed' },
  { id: 'sungho', name: '성호분식', owner: '이성호', store: '목포 하당점', biz: '외식업', region: '목포', score: 45, delta: 2, rm: '이주임', arche: 'sales', status: 'confirmed' },
  { id: 'pureun', name: '푸른초밥', owner: '엄푸른', store: '정읍 연지점', biz: '외식업', region: '정읍', score: 43, delta: 1, rm: '정대리', arche: 'stable', status: 'new' },
  { id: 'damyang', name: '담양국수', owner: '위담양', store: '남원 향단점', biz: '외식업', region: '남원', score: 41, delta: -1, rm: '김상담', arche: 'cost', status: 'confirmed' },
  { id: 'byeol', name: '별빛치킨', owner: '석별빛', store: '김제 신풍점', biz: '외식업', region: '김제', score: 40, delta: 2, rm: '박과장', arche: 'seasonal', status: 'new' },
  // A — 안정
  { id: 'kim', name: '효자동 분식', owner: '김영주', store: '정읍 효자점', biz: '외식업', region: '정읍', score: 38, delta: -3, rm: '김상담', arche: 'stable', status: 'done' },
  { id: 'good', name: '굿모닝브런치', owner: '남궁선', store: '전주 인후점', biz: '외식업', region: '전주', score: 35, delta: -2, rm: '이주임', arche: 'stable', status: 'confirmed' },
  { id: 'hangaram', name: '한가람갈비', owner: '유한가', store: '군산 미장점', biz: '외식업', region: '군산', score: 33, delta: 0, rm: '박과장', arche: 'stable', status: 'new' },
  { id: 'samjin', name: '삼진어묵분식', owner: '도삼진', store: '익산 어양점', biz: '외식업', region: '익산', score: 30, delta: -1, rm: '정대리', arche: 'stable', status: 'confirmed' },
  { id: 'dohyun', name: '도현스시', owner: '윤도현', store: '여수 여서점', biz: '외식업', region: '여수', score: 30, delta: -2, rm: '정대리', arche: 'stable', status: 'confirmed' },
  { id: 'maru', name: '마루국수', owner: '봉마루', store: '완주 이서점', biz: '외식업', region: '완주', score: 28, delta: -2, rm: '김상담', arche: 'stable', status: 'new' },
  { id: 'nuri', name: '누리돈까스', owner: '하누리', store: '전주 송천점', biz: '외식업', region: '전주', score: 25, delta: -1, rm: '이주임', arche: 'stable', status: 'confirmed' },
  { id: 'aram', name: '아람비빔밥', owner: '국아람', store: '남원 죽항점', biz: '외식업', region: '남원', score: 22, delta: -2, rm: '정대리', arche: 'stable', status: 'done' },
  // ── 추가 차주 (포트폴리오 확장) ──
  { id: 'soop', name: '숲길브런치', owner: '전소은', store: '전주 우아점', biz: '외식업', region: '전주', score: 77, delta: 8, rm: '정대리', arche: 'cashgap', status: 'new' },
  { id: 'bada', name: '바다회마을', owner: '남바다', store: '군산 비응항', biz: '외식업', region: '군산', score: 69, delta: 6, rm: '박과장', arche: 'seasonal', status: 'new' },
  { id: 'hwang', name: '황금족발', owner: '마황금', store: '정읍 수성점', biz: '외식업', region: '정읍', score: 64, delta: 4, rm: '김상담', arche: 'card', status: 'confirmed' },
  { id: 'teo', name: '터줏골식당', owner: '방터주', store: '김제 검산점', biz: '외식업', region: '김제', score: 58, delta: 5, rm: '이주임', arche: 'sales', status: 'new' },
  { id: 'naru', name: '나루칼국수', owner: '주나루', store: '완주 삼례점', biz: '외식업', region: '완주', score: 52, delta: 3, rm: '정대리', arche: 'newstore', status: 'new' },
  { id: 'dalbit', name: '달빛분식', owner: '표달빛', store: '익산 마동점', biz: '외식업', region: '익산', score: 48, delta: -2, rm: '이주임', arche: 'seasonal', status: 'confirmed' },
  { id: 'saem', name: '샘빛김밥', owner: '엄샘', store: '남원 왕정점', biz: '외식업', region: '남원', score: 44, delta: 2, rm: '김상담', arche: 'card', status: 'new' },
  { id: 'pung', name: '풍년국밥', owner: '고풍년', store: '정읍 상동점', biz: '외식업', region: '정읍', score: 39, delta: -1, rm: '박과장', arche: 'stable', status: 'confirmed' },
  { id: 'ondol', name: '온돌가마솥', owner: '탁온돌', store: '무주 읍내점', biz: '외식업', region: '무주', score: 34, delta: -2, rm: '정대리', arche: 'stable', status: 'new' },
  { id: 'chorok', name: '초록비빔밥', owner: '민초록', store: '진안 군상리', biz: '외식업', region: '진안', score: 27, delta: -1, rm: '김상담', arche: 'stable', status: 'confirmed' },
]

// ---- 포트폴리오 확장 — 실제 RM 관리 규모(약 90곳)에 맞춰 안정·양호 차주 보강 (결정론적, 난수 없음) ----
function buildGenerated(): BorrowerSeed[] {
  const PRE = ['새봄', '한울', '정다운', '푸르름', '해맑은', '솔향', '너른들', '달가람', '참존', '오름', '한솔', '다온', '가온', '너울', '반디', '늘봄', '하랑', '미르', '이든', '윤슬', '초롱', '단아', '보름달', '시나브로', '아토', '라온', '가람', '이레', '온새미', '도담']
  const KIND: Array<[string, string]> = [['식당', '외식업'], ['분식', '외식업'], ['국밥', '외식업'], ['칼국수', '외식업'], ['김밥', '외식업'], ['치킨', '외식업'], ['카페', '외식업'], ['돈까스', '외식업'], ['해장국', '외식업'], ['족발', '외식업'], ['갈비', '외식업'], ['초밥', '외식업'], ['순대국', '외식업'], ['브런치', '외식업']]
  const REG = ['전주', '익산', '군산', '정읍', '김제', '남원', '완주', '무주', '진안', '부안', '고창', '임실', '순창', '장수']
  const OWN = ['김도윤', '이서연', '박지우', '최하준', '정예린', '강시우', '조수아', '윤지호', '장지안', '임하린', '한도현', '오서윤', '서주원', '신유나', '권민준', '황지민', '안채원', '송하은', '전우진', '홍서아']
  const RM = ['김상담', '박과장', '이주임', '정대리']
  const CARCHE: Arche[] = ['sales', 'cost', 'seasonal', 'card']
  const out: BorrowerSeed[] = []
  for (let i = 0; i < 54; i++) {
    const k = KIND[i % KIND.length]
    const reg = REG[(i * 3) % REG.length]
    const band = i % 9
    const score = band < 5 ? 22 + (i * 7) % 17 : band < 8 ? 40 + (i * 5) % 13 : 56 + (i * 3) % 12
    const arche: Arche = score >= 55 ? CARCHE[i % CARCHE.length] : 'stable'
    out.push({ id: 'gen' + i, name: PRE[(i * 7) % PRE.length] + k[0], owner: OWN[i % OWN.length], store: reg + ' 지점', biz: k[1], region: reg, score, delta: (i % 5) - 2, rm: RM[i % RM.length], arche, status: 'new' })
  }
  return out
}

export const SEED: BorrowerSeed[] = [...FIXED_SEED, ...buildGenerated()]

// ---- 등급 임계값 (시뮬레이션에서 D 임계값을 조정) ----
export const DEFAULTS = { dThresh: 75, cThresh: 55, bThresh: 40 }

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// 등급: D(우선 케어)·C(주의)·B(양호)·A(안정)
export function gradeOf(score: number, dThresh?: number, cThresh?: number, bThresh?: number): Grade {
  if (dThresh == null) dThresh = DEFAULTS.dThresh
  if (cThresh == null) cThresh = DEFAULTS.cThresh
  if (bThresh == null) bThresh = DEFAULTS.bThresh
  if (score >= dThresh) return 'D'
  if (score >= cThresh) return 'C'
  if (score >= bThresh) return 'B'
  return 'A'
}

// 3·6·12개월 위험 전망 (현재 점수 + 추세 delta로 외삽)
export function forecast(b: BorrowerSeed): Forecast {
  const risky = (b.arche === 'cashgap' || b.arche === 'sales' || b.arche === 'cost') ? 2 : 0
  const protectv = (b.arche === 'stable') ? -2 : 0
  return {
    m3: Math.round(clamp(b.score + b.delta * 0.5 + risky * 0.5 + protectv, 8, 97)),
    m6: Math.round(clamp(b.score + b.delta * 1.0 + risky + protectv, 8, 98)),
    m12: Math.round(clamp(b.score + b.delta * 1.7 + risky * 1.5 + protectv * 1.5, 8, 99)),
  }
}

// 최근 12개월 위험점수 추이 (결정론적; 현재 점수로 수렴)
export function trend12(b: BorrowerSeed): number[] {
  const end = b.score
  const slope = b.delta
  const h = hash(b.id)
  const start = clamp(end - slope * 4 - 5, 10, 92)
  const arr: number[] = []
  for (let i = 0; i < 12; i++) {
    const t = i / 11
    const base = start + (end - start) * Math.pow(t, 1.18)
    const wig = ((h >> (i % 16)) & 7) - 3.5
    arr.push(Math.round(clamp(base + wig * 0.7, 8, 96)))
  }
  arr[11] = end
  return arr
}

// 예상 위험(부실) 시점 — 점수·추세 기반의 업무 가늠선 (확정 아님)
export function riskHorizon(b: BorrowerSeed): string {
  const g = gradeOf(b.score)
  if (g === 'A') return '징후 없음'
  if (b.arche === 'cashgap') return '4~6주 내'
  if (g === 'D') return b.delta >= 8 ? '2~3개월 내' : '3~4개월 내'
  if (g === 'C') return b.delta >= 6 ? '5~7개월 내' : '6~9개월 내'
  return '9~12개월 내'
}

// ---- SHAP 위험 요인 Top5 (아키타입별 · impact 0~100, dir up=위험↑ / down=보호) ----
const FACTORS: Record<Arche, Array<[string, number, 'up' | 'down']>> = {
  cashgap: [['결제·상환 집중 (자금 공백)', 88, 'up'], ['카드매출 단기 급감', 74, 'up'], ['정산 입금 지연', 58, 'up'], ['업종 상권 둔화', 41, 'up'], ['거래 지속기간', 33, 'down']],
  sales: [['카드매출 추세 하락', 82, 'up'], ['저녁·주말 매출 비중 감소', 63, 'up'], ['리뷰 부정 신호', 47, 'up'], ['업종 평균 대비 매출', 39, 'up'], ['단골 재방문율', 36, 'down']],
  cost: [['고정비(임대·인건비) 비중', 79, 'up'], ['임대 갱신 임박', 61, 'up'], ['매출 대비 이익여력 축소', 52, 'up'], ['카드 한도 사용률', 38, 'up'], ['거래 지속기간', 35, 'down']],
  settle: [['정산 입금 지연 빈도', 80, 'up'], ['현금흐름 변동성', 60, 'up'], ['매출 추세 둔화', 45, 'up'], ['상환 일정 근접', 40, 'up'], ['담보·보증 여력', 30, 'down']],
  seasonal: [['계절 매출 둔화', 71, 'up'], ['비수기 진입', 55, 'up'], ['카드 한도 사용률 상승', 44, 'up'], ['고정비 비중', 37, 'up'], ['연간 매출 안정성', 34, 'down']],
  card: [['카드 한도 사용률 근접', 76, 'up'], ['단기 차입 의존도', 57, 'up'], ['매출 변동성', 43, 'up'], ['상환 이력', 31, 'down'], ['거래 지속기간', 29, 'down']],
  newstore: [['개업 초기 매출 변동성', 68, 'up'], ['상권 경쟁 밀집', 52, 'up'], ['고정비 비중', 40, 'up'], ['초기 운전자금 소진 속도', 38, 'up'], ['신규 고객 유입', 33, 'down']],
  stable: [['거래 지속기간', 64, 'down'], ['정산 입금 안정성', 55, 'down'], ['매출 추세 양호', 48, 'down'], ['상환 이력 양호', 42, 'down'], ['업종 평균 대비 매출', 22, 'up']],
}

export function shap(b: BorrowerSeed): ShapFactor[] {
  return (FACTORS[b.arche] || FACTORS.stable).map((f) => ({ name: f[0], impact: f[1], dir: f[2] }))
}

// ---- 핵심 위험 사유 (카드용 1~2줄) ----
export function reasons(b: BorrowerSeed): string[] {
  const R: Record<Arche, string[]> = {
    cashgap: ['결제·상환이 특정 주에 겹쳐 단기 자금 공백 임박', '카드매출 ' + b.delta + 'p 악화 · 정산 지연 동반'],
    sales: ['카드매출 추세 하락(전월 −' + Math.max(6, b.delta) + '%)', '저녁·주말 매출 비중 감소'],
    cost: ['고정비(임대·인건비) 비중 상승으로 이익여력 축소', '임대 갱신 시점 임박'],
    settle: ['정산 입금 지연이 반복되어 현금흐름 변동 확대', '상환 일정과 근접'],
    seasonal: ['계절·비수기 진입으로 매출 둔화', '카드 한도 사용률 상승'],
    card: ['카드 한도 사용률이 한도에 근접', '단기 차입 의존도 상승'],
    newstore: ['개업 초기 매출 변동성 큼', '상권 경쟁 밀집으로 안착 관찰 필요'],
    stable: ['거래·정산 흐름이 안정적으로 유지', '특이 위험 신호 없음'],
  }
  return R[b.arche] || R.stable
}

// ---- 근거: 매출 / 상권 / 금융행태 ----
export function evidence(b: BorrowerSeed): Evidence {
  const down = b.delta >= 0
  return {
    sales: [
      ['월 카드매출', (down ? '전월 −' + Math.max(4, b.delta) + '%' : '전월 +' + Math.abs(b.delta) + '%'), '카드매출 데이터'],
      ['시간대 구성', b.biz === '외식업' ? '저녁 비중 감소' : '주말 비중 감소', '결제 시간대 분석'],
      ['객단가', b.score >= 60 ? '소폭 하락' : '유지', '결제 단가 추이'],
    ],
    market: [
      ['상권 매출지수', b.region + ' ' + (b.score >= 60 ? '둔화' : '보합'), '상권정보 데이터'],
      ['동종업종 비교', b.score >= 55 ? '평균 이하' : '평균 수준', b.biz + ' 평균 대비'],
      ['경쟁 밀집도', b.arche === 'newstore' ? '높음' : '보통', '반경 500m 동종'],
    ],
    finance: [
      ['정산 입금', b.arche === 'settle' || b.arche === 'cashgap' ? '지연 발생' : '지연 없음', '입금·정산 패턴'],
      ['카드 한도 사용률', (b.arche === 'card' ? '82%' : b.score >= 60 ? '64%' : '41%'), '카드 사용 패턴'],
      ['상환 이력', b.score >= 78 ? '최근 1건 지연' : '지연 없음', '상환 이력'],
    ],
  }
}

// ---- AI 해석 요약 (케어 톤) ----
export function aiSummary(b: BorrowerSeed): string {
  const g = gradeOf(b.score)
  if (g === 'A') return b.owner + ' 사장님은 거래·정산 흐름이 안정적입니다. 정기 안부 연락으로 관계를 이어가면 충분합니다.'
  const head: Partial<Record<Arche, string>> = {
    cashgap: '결제와 상환이 특정 주에 몰려 단기 자금 공백이 예상됩니다. 일시적 흐름 문제로 보이며, 운영자금·상환일 조정으로 충분히 넘길 수 있는 구간입니다.',
    sales: '매출 추세가 완만히 내려오고 있습니다. 매출 회복 관점의 관리와 함께 부담을 덜 수 있는 금융지원을 같이 검토하면 좋겠습니다.',
    cost: '거래는 견조하나 고정비 부담이 커지며 이익여력이 좁아졌습니다. 비용 구조 점검과 만기연장·정책자금으로 숨통을 틔울 여지가 있습니다.',
    settle: '정산 지연이 반복되며 현금흐름 변동이 커졌습니다. 입금 흐름을 함께 점검하고 상환 일정을 조정하는 선제 관리가 필요합니다.',
    seasonal: '계절적 비수기에 진입했습니다. 일시적 둔화일 가능성이 높아, 이자비용 지원과 운영자금으로 비수기를 넘기도록 돕는 것이 좋습니다.',
    card: '카드 한도 사용률이 높아 단기 차입 의존이 커지고 있습니다. 한도·상환 구조를 함께 정리하면 부담을 낮출 수 있습니다.',
    newstore: '개업 초기로 매출 변동성이 큽니다. 초기 운전자금과 매출 안착 관리를 통해 흐름을 잡아가는 단계입니다.',
  }
  return (head[b.arche] || head.cost) + ' 점수보다 맥락을 함께 보는 것이 중요합니다.'
}

// ---- 금융상품 카탈로그 (대출·정부지원·만기연장·재기지원) ----
// 은행 운영 이유 = 관계·수익 / 고객 = 부담 완화. 핵심 기능. (API명세 §3 — 프론트 상수)
export const PRODUCT: Record<string, Product> = {
  sangsaeng: { type: 'loan', title: 'JB소상공인 상생대출', tag: '운영자금', org: '전북은행', limit: '최대 5,000만원', rate: '연 3.9%~', term: '12~60개월', terms: ['보증서 담보 가능', '중도상환수수료 면제', '매출연동 한도 산정'], note: '저금리 운영자금으로 매출 둔화 구간을 넘기는 주력 상품' },
  bridge: { type: 'loan', title: 'JB윈윈 브릿지론', tag: '단기 자금', org: '전북은행', limit: '최대 2,000만원', rate: '연 4.5%~', term: '3~12개월', terms: ['결제 집중 주 대응', '만기 일시상환', '자동 한도 심사'], note: '단기 자금 공백을 메우는 브릿지 자금' },
  extend: { type: 'extend', title: '기존 대출 만기연장 · 거치 전환', tag: '만기연장', org: '전북은행', limit: '기존 잔액 유지', rate: '기존 금리 유지', term: '6~12개월 거치', terms: ['원금 거치로 월 부담 축소', '연체 전 선제 연장', '약정서 재작성'], note: '상환 부담을 낮춰 관계를 이어가는 선제 조치' },
  policy: { type: 'gov', title: '소상공인 경영안정자금', tag: '정책자금', org: '중소벤처기업부 · 소진공', limit: '최대 7,000만원', rate: '연 2.0%대(정책)', term: '5년(2년 거치)', terms: ['소진공 직접대출/대리대출', '업종·매출 요건 확인', '정책 우대금리'], note: '정부 정책자금으로 고객 이자 부담을 크게 완화' },
  interest: { type: 'gov', title: '전북 소상공인 이자비용 지원', tag: '지자체', org: '전라북도', limit: '연 최대 200만원', rate: '이자 차액 지원', term: '1년 단위', terms: ['도내 사업자 대상', '대출 실행 후 신청', '이자 일부 환급'], note: '비수기·고정비 부담 구간의 월 상환 체감 부담 완화' },
  guarantee: { type: 'gov', title: '지역신용보증재단 보증 연계', tag: '보증 연계', org: '전북신용보증재단', limit: '보증한도 90%', rate: '보증료 연 0.8%', term: '대출 기간 연동', terms: ['담보 부족분 보증', '한도 여력 확보', '재단 심사 병행'], note: '담보 여력이 부족할 때 한도를 틔워주는 보증' },
  restart: { type: 'restart', title: '새출발기금 채무조정 연계', tag: '재기지원', org: '캠코 · 금융위', limit: '원금 조정 검토', rate: '저리 장기분할', term: '최장 10년', terms: ['연체·부실 우려 대상', '원금·이자 조정', '신용회복 병행'], note: '악화가 지속될 때 재기를 돕는 채무조정 연계' },
  consult: { type: 'restart', title: '소상공인 재기지원 컨설팅', tag: '재기지원', org: '소진공', limit: '무료 컨설팅', rate: '—', term: '4~8주 과정', terms: ['경영 진단·재기 설계', '재창업 패키지 연계', '전문가 1:1'], note: '경영 정상화·재기 설계를 함께하는 비금융 지원' },
}

export function financeRecs(b: BorrowerSeed): FinanceRec[] {
  const g = gradeOf(b.score)
  const out: FinanceRec[] = []
  const add = (k: string, reason: string, lead?: boolean) => {
    const p = PRODUCT[k]
    out.push({ key: k, type: p.type, title: p.title, tag: p.tag, reason, lead: !!lead })
  }
  if (g === 'A') {
    add('policy', b.biz + '·' + b.region + ' 기준 신청 가능한 정책자금 안내')
    return out
  }
  // D 등급 게이트 — 백엔드 triage_gate(fail-closed)와 정합: 일반 신규대출 차단, 부담완화 우선
  if (g === 'D') {
    add('extend', 'D 구간 · 신규대출 대신 만기연장·거치 전환으로 월 부담 축소', true)
    add('policy', '정책자금으로 이자 부담 완화 · 운영 숨통 확보')
    if (b.score >= 82) add('restart', '악화 지속 시 채무조정·재기지원 연계 검토')
    return out
  }
  switch (b.arche) {
    case 'cashgap':
      add('bridge', '자금 공백 ' + riskHorizon(b) + ' 예상 · 단기 브릿지로 메움', true)
      add('extend', '상환일을 결제 집중 주 이후로 이동 검토')
      add('policy', '경영안정자금으로 운영자금 추가 확보')
      break
    case 'sales':
      add('sangsaeng', '매출 둔화 구간 운영자금 · 저금리 상생대출', true)
      add('interest', '이자비용 지원으로 월 상환 부담 완화')
      break
    case 'cost':
      add('extend', '고정비 부담 구간 · 만기연장으로 월 부담 축소', true)
      add('policy', '경영안정자금으로 비용 구조 숨통 확보')
      break
    case 'settle':
      add('bridge', '정산 지연에 따른 단기 자금 공백 대응', true)
      add('guarantee', '보증 연계로 한도 여력 확보')
      break
    case 'seasonal':
      add('interest', '비수기 진입 · 이자비용 지원으로 부담 완화', true)
      add('sangsaeng', '비수기 운영자금 상생대출')
      break
    case 'card':
      add('extend', '한도·상환 구조 재정비 · 만기연장 검토', true)
      add('guarantee', '보증 연계로 단기 차입 의존 완화')
      break
    case 'newstore':
      add('sangsaeng', '개업 초기 운전자금 상생대출', true)
      add('policy', '창업 초기 정책자금 매칭')
      break
    default:
      add('policy', b.biz + '·' + b.region + ' 정책자금 매칭', true)
  }
  return out
}

// ---- AI 추천 케어 액션 (관계·관리 행동 — 금융상품과 별개) ----
export function careActions(b: BorrowerSeed): CareAction[] {
  const g = gradeOf(b.score)
  const hz = riskHorizon(b)
  const out: CareAction[] = []
  out.push({ key: 'schedule', title: '상담 일정 제안', desc: (b.arche === 'cashgap' ? '결제 집중 주 이전' : '이번 주 내') + ' 전화 또는 방문 상담을 제안합니다.', basis: hz + ' 위험 예상 · 선제 접촉 권장', on: true })
  if (b.arche === 'cashgap' || b.arche === 'settle') out.push({ key: 'reschedule', title: '상환 일정 조정 검토', desc: '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봅니다.', basis: '결제·상환 집중 구간 근접', on: true })
  if (b.arche === 'sales' || b.arche === 'seasonal' || b.arche === 'cost' || b.arche === 'newstore') out.push({ key: 'recover', title: '매출 회복 관리 포인트 정리', desc: '시간대·메뉴·재방문 등 매출 회복 여지를 함께 정리해 전달합니다.', basis: '매출 추세 둔화 · 회복 여지 점검', on: true })
  if (b.arche === 'cost') out.push({ key: 'cost', title: '비용 구조 점검', desc: '고정비(임대·인건비) 비중과 이익여력을 같이 점검합니다.', basis: '고정비 비중 상승 · 임대 갱신 임박', on: true })
  if (b.arche === 'card') out.push({ key: 'card', title: '카드 한도·상환 관리', desc: '한도 근접 상태를 확인하고 상환·한도 구조 조정을 검토합니다.', basis: '카드 한도 사용률 높음', on: true })
  if (g === 'D' && b.score >= 82) out.push({ key: 'escalate', title: '대면 상담 · 채무조정 에스컬레이션', desc: '악화가 지속되면 대면 상담 후 채무조정·재기지원으로 연계합니다.', basis: 'D 고위험 · 악화 지속', on: false })
  return out
}

// ---- 검증 체크리스트 (HITL — 승인 전 확인) ----
export function verifyChecklist(b: BorrowerSeed): ChecklistItem[] {
  return [
    { key: 'consent', text: '고객 동의 범위(' + (b.arche === 'cost' || b.arche === 'newstore' ? '운영·매출·상권' : '운영·매출') + ' 분석) 내에서 활용했습니다.' },
    { key: 'manual', text: '추천은 보조 자료이며, 연락·제안은 담당자가 직접 진행합니다.' },
    { key: 'eligible', text: '추천 대출·정부지원의 자격 요건을 상담에서 확인하겠습니다.' },
    { key: 'nostigma', text: '위험 점수는 자동 판정이 아닌 케어 우선순위 지표임을 인지했습니다.' },
  ]
}

// ---- 상담 문구 초안 (고객 대상, 케어 톤) ----
export function draftMessage(b: BorrowerSeed): string {
  const body: Record<Arche, string> = {
    cashgap: '다음 달 결제가 한 주에 몰리는 것 같아 자금 흐름을 함께 살펴보면 좋겠습니다. 상환일 조정이나 단기 운영자금으로 부담을 덜 수 있는 방법을 준비해 두었어요.',
    sales: '최근 매출 흐름을 함께 보고, 부담을 덜 수 있는 운영자금과 이자비용 지원을 안내드리려 합니다. 매출 회복에 도움이 될 부분도 같이 정리했어요.',
    cost: '임대 갱신 시점이 가까워 비용 구조를 함께 점검해보면 좋겠습니다. 만기연장이나 정책자금으로 월 부담을 낮출 방법을 준비했어요.',
    settle: '정산 입금이 조금씩 미뤄지는 것 같아 자금 흐름을 함께 확인하려 합니다. 상환 일정 조정과 보증 연계로 여력을 만들 방법을 봐두었어요.',
    seasonal: '비수기에 접어들며 부담이 커질 수 있어, 이자비용 지원과 운영자금을 미리 안내드리려 합니다. 편하신 시간에 짧게 통화하면 좋겠어요.',
    card: '카드 한도 사용이 늘어난 것 같아 상환·한도 구조를 함께 정리하려 합니다. 부담을 낮출 수 있는 방법을 준비해 두었어요.',
    newstore: '개업 초기라 매출 변동이 있을 수 있어, 초기 운영자금과 정책자금을 안내드리려 합니다. 운영 흐름이 자리 잡도록 함께 살펴볼게요.',
    stable: '늘 성실히 거래해 주셔서 감사합니다. 도움이 될 만한 지원이 있어 정기 점검 차 안내드리려 합니다.',
  }
  return b.owner + ' 사장님, 안녕하세요. 전북은행 ' + b.rm + '입니다. ' + (body[b.arche] || body.cost) + ' 편하신 시간에 연락 주시면 자세히 안내드리겠습니다.'
}

// 카드에 노출할 1차 추천 케어 액션
export function primaryAction(b: BorrowerSeed): PrimaryAction {
  const g = gradeOf(b.score)
  if (g === 'A') return { key: 'monitor', label: '정기 점검' }
  if (g === 'D' && b.score >= 82) return { key: 'restart', label: '재기지원 검토' }
  if (b.arche === 'cost' || b.arche === 'card') return { key: 'extend', label: '만기연장 검토' }
  if (b.arche === 'cashgap' || b.arche === 'sales' || b.arche === 'newstore') return { key: 'loan', label: '맞춤 금융지원' }
  if (b.arche === 'seasonal') return { key: 'gov', label: '정부지원 안내' }
  return { key: 'prep', label: '상담 준비' }
}

// ---- 요약/상세 변환 ----
export function toSummary(b: BorrowerSeed, dThresh?: number): BorrowerSummary {
  return {
    id: b.id,
    name: b.name,
    owner: b.owner,
    store: b.store,
    biz: b.biz,
    region: b.region,
    rm: b.rm,
    score: b.score,
    delta: b.delta,
    grade: gradeOf(b.score, dThresh),
    arche: b.arche,
    status: b.status,
    reasonLead: b.id === 'park' ? HERO_PARK.reasonLead! : reasons(b)[0],
    action: primaryAction(b),
  }
}

// ── 앵커 차주(박진철·B-HERO-001) 정밀 정합 오버라이드 ──
// 백엔드 앵커월(2025-10) 모델 산출과 일치: SHAP top3 = 고정비 미납 4건 · 리뷰 양·메뉴 축소 · 평잔 55만원,
// 예상시점 3개월 내(모델 expected_default_time 어휘). tryApi 폴백 시에도 백엔드와 같은 화면이 나오도록.
const HERO_PARK: Partial<BorrowerDetail> = {
  horizon: '3개월 내',
  reasonLead: '주계좌 평잔 55만원 · 고정비 미납 4건 (현금여력 소진)',
  reasons: ['주계좌 평잔 55만원 · 고정비 미납 4건 (현금여력 소진)', '월매출 920만원 · 동네평균 대비 -54%'],
  shap: [
    { name: '고정비 미납 4건', impact: 84, dir: 'up' },
    { name: '리뷰: 양·메뉴 축소 (현금경색 신호)', impact: 79, dir: 'up' },
    { name: '주계좌 평잔 55만원 (현금여력)', impact: 78, dir: 'up' },
    { name: '동네평균 대비 매출 -54%', impact: 33, dir: 'up' },
    { name: '거래 지속기간 (업력 5년)', impact: 28, dir: 'down' },
  ],
}

export function enrich(b: BorrowerSeed, dThresh?: number): BorrowerDetail {
  const d: BorrowerDetail = {
    ...toSummary(b, dThresh),
    forecast: forecast(b),
    trend: trend12(b),
    horizon: riskHorizon(b),
    shap: shap(b),
    reasons: reasons(b),
    evidence: evidence(b),
    ai: aiSummary(b),
    finance: financeRecs(b),
    careActions: careActions(b),
    draft: draftMessage(b),
    checklist: verifyChecklist(b),
  }
  return b.id === 'park' ? { ...d, ...HERO_PARK } : d
}

export function list(dThresh?: number): BorrowerDetail[] {
  return SEED.map((b) => enrich(b, dThresh))
}

export function byId(id: string, dThresh?: number): BorrowerDetail | null {
  const b = SEED.find((x) => x.id === id)
  return b ? enrich(b, dThresh) : null
}

// ---- AI 상담 대본 생성 (⑤ mock — 선택된 금융지원·케어 반영) ----
export function buildScript(d: BorrowerDetail, financeKeys: string[], careKeys: string[]): ScriptResponse {
  const fins = financeKeys.map((k) => PRODUCT[k]).filter((p): p is Product => !!p)
  const cares = d.careActions.filter((c) => careKeys.includes(c.key))
  const lines: string[] = []
  lines.push('① 인사 · 최근 흐름 공유 — "' + d.owner + ' 사장님, 최근 가게 흐름을 함께 살펴봤습니다."')
  lines.push('② 상황 짚기 — ' + d.reasons[0])
  if (fins.length > 0) {
    lines.push('③ 금융지원 제안 (핵심) —')
    fins.forEach((p, i) => {
      lines.push('   ③-' + (i + 1) + ' ' + p.tag + ' · ' + p.title + ' — 한도 ' + p.limit + ' / ' + p.rate + ' / ' + p.term)
    })
  }
  cares.forEach((c, i) => {
    lines.push('④-' + (i + 1) + ' 케어 — ' + c.title + ': ' + c.desc)
  })
  lines.push('⑤ 마무리 — 후속 연락 일정 합의 · 필요 서류 안내')
  return { script: lines.join('\n'), draft: d.draft }
}

// ---- 고객앱에서 들어온 상담 신청 (앱 ↔ 관제실 연결) ----
export const APP_REQUESTS: AppRequest[] = [
  { borrowerId: 'park', at: '오늘 09:31', topic: '상환 일정 조정 문의', msg: '이번 달 결제가 몰려서 상환 일정을 조금 조정할 수 있을지 문의드립니다.' },
  { borrowerId: 'seo', at: '오늘 09:03', topic: '중도상환 수수료 문의', msg: '중도상환 시 수수료가 어떻게 되는지 문의드립니다.' },
  { borrowerId: 'haeng', at: '오늘 08:12', topic: '상환 유예 문의', msg: '원금 상환 유예와 연체 이자 관련해서 문의드려요.' },
  { borrowerId: 'min', at: '어제 18:40', topic: '대환 대출 문의', msg: '지금 대출을 다른 상품으로 갈아탈 수 있을까요?' },
  { borrowerId: 'baram', at: '오늘 10:05', topic: '운영자금 지원 문의', msg: '재료비가 올라서 운영자금 지원을 받을 수 있는지 궁금해요.' },
  { borrowerId: 'narae', at: '오늘 08:47', topic: '상환액 조정 문의', msg: '겨울철 매출이 줄어서 월 상환액을 조금 줄일 수 있을까요?' },
  { borrowerId: 'doori', at: '어제 17:22', topic: '카드 정산 지연 문의', msg: '카드 정산이 늦어져서 자금이 잠깐 막혔는데 방법이 있을까요?' },
  { borrowerId: 'hanbit', at: '어제 14:10', topic: '금리 인하 요구 문의', msg: '거래 실적이 늘었는데 금리 인하를 신청할 수 있나요?' },
  { borrowerId: 'jang', at: '어제 11:35', topic: '상환일 변경 문의', msg: '급여일이 바뀌어서 매월 상환일을 옮기고 싶습니다.' },
]

// ---- 상담 준비 완료 기록 — 최초 1회 시드 (저장소 관리는 api/staff.ts) ----
export function seedPrepRecords(): PrepRecord[] {
  const now = Date.now()
  return [
    {
      // 백엔드 seed.py rec_demo_hero 미러 — 값 변경 시 backend/app/db/seed.py와 동시 협의
      id: 'rec_seed_park', caseId: 'park', name: '정읍 한식당', owner: '박진철', region: '정읍', biz: '외식업', rm: '최연준',
      grade: 'D', score: 83, horizon: '3개월 내',
      reasons: ['주계좌 평잔 부담 가중 · 고정비 미납'],
      actions: ['상담 일정 제안', '상환 일정 조정 검토'],
      finance: [
        { title: '개인사업자대출119', type: 'extend', org: '서민금융진흥원', limit: '기존 잔액 유지', rate: '저리 전환', term: '6~12개월', reason: '현금경색 구간 부담완화 · 신규대출 아님', lead: true },
      ],
      script: '① 인사 · 흐름 공유\n② 상황 짚기 — 결제 집중으로 단기 자금 공백\n③ 부담완화 안내\n④ 마무리',
      draft: '박진철 사장님, 안녕하세요. 전북은행 최연준입니다. 결제가 한 주에 몰리는 시점이라 함께 살펴보면 좋겠습니다.',
      memo: '', status: 'ready', completedAt: now - 1000 * 60 * 26,
    },
    {
      id: 'rec_seed_doori', caseId: 'doori', name: '두리김밥', owner: '서두리', region: '김제', biz: '외식업', rm: '이주임',
      grade: 'C', score: 67, horizon: '6~9개월 내',
      reasons: ['카드 한도 사용률이 한도에 근접', '단기 차입 의존도 상승'],
      actions: ['카드 한도·상환 관리', '상담 일정 제안'],
      finance: [
        { title: '기존 대출 만기연장 · 거치 전환', type: 'extend', org: '전북은행', limit: '기존 잔액 유지', rate: '기존 금리 유지', term: '6~12개월 거치', reason: '한도·상환 구조 재정비 · 만기연장 검토', lead: true },
      ],
      script: '① 인사 · 흐름 공유\n② 상황 짚기 — 카드 한도 사용률 근접\n③ 금융지원 제안 — 만기연장\n④ 마무리',
      draft: '서두리 사장님, 안녕하세요. 전북은행 이주임입니다. 카드 한도 사용이 늘어난 것 같아 상환·한도 구조를 함께 정리하려 합니다.',
      memo: '6/9 14:10 통화. 만기연장 안내드리니 긍정적. 거치 전환으로 월 상환 부담 줄이는 쪽 선호하심.\n- 카드 한도는 다음 정산일(6/15) 이후 다시 확인하기로\n- 필요 서류(사업자등록증·최근 3개월 매출) 문자로 안내함\n- 6/16 재통화 약속', status: 'done', completedAt: now - 1000 * 60 * 60 * 5,
    },
  ]
}

// ---- 데이터 기반 추천 룰 (recommend.js 흡수) ----
// 케어 큐가 점수화하는 것과 같은 종류의 신호를 규칙으로 풀어 추천+사유를 만든다.
export interface BorrowerSignals {
  biz: string
  region: string
  cashGapDate: string | null
  cashGapDays: number | null
  repayDate: string
  repayNearPayPeak: boolean
  salesTrendPct: number
  settlementDelays: number
  cardUtilPct: number
  seasonalDip: boolean
  leaseRenewal?: boolean
  newStore?: boolean
}

export interface SignalRecommendation {
  key: string
  title: string
  desc: string
  reason: string
  priority: number
}

export const SIGNALS: Record<string, BorrowerSignals> = {
  park: { biz: '외식업', region: '정읍', cashGapDate: '6/14', cashGapDays: 9, repayDate: '6/25', repayNearPayPeak: true, salesTrendPct: -30, settlementDelays: 0, cardUtilPct: 58, seasonalDip: false },
  haeng: { biz: '외식업', region: '전주', cashGapDate: '6/10', cashGapDays: 5, repayDate: '6/20', repayNearPayPeak: true, salesTrendPct: -16, settlementDelays: 2, cardUtilPct: 71, seasonalDip: false },
  min: { biz: '서비스업', region: '군산', cashGapDate: null, cashGapDays: null, repayDate: '6/28', repayNearPayPeak: false, salesTrendPct: -7, settlementDelays: 0, cardUtilPct: 83, seasonalDip: true },
  woori: { biz: '소매업', region: '익산', cashGapDate: null, cashGapDays: null, repayDate: '6/30', repayNearPayPeak: false, salesTrendPct: -4, settlementDelays: 0, cardUtilPct: 49, seasonalDip: false },
  jang: { biz: '외식업', region: '전주', cashGapDate: null, cashGapDays: null, repayDate: '7/05', repayNearPayPeak: false, salesTrendPct: 2, settlementDelays: 0, cardUtilPct: 52, seasonalDip: false, leaseRenewal: true },
  seo: { biz: '외식업', region: '익산', cashGapDate: null, cashGapDays: null, repayDate: '7/02', repayNearPayPeak: false, salesTrendPct: -3, settlementDelays: 0, cardUtilPct: 60, seasonalDip: false, newStore: true },
  kim: { biz: '외식업', region: '정읍', cashGapDate: null, cashGapDays: null, repayDate: '7/10', repayNearPayPeak: false, salesTrendPct: 2, settlementDelays: 0, cardUtilPct: 38, seasonalDip: false },
  han: { biz: '서비스업', region: '정읍', cashGapDate: null, cashGapDays: null, repayDate: '7/12', repayNearPayPeak: false, salesTrendPct: 1, settlementDelays: 0, cardUtilPct: 35, seasonalDip: false },
}

export function recommendFromSignals(s: BorrowerSignals | null): SignalRecommendation[] {
  if (!s) return []
  const recs: SignalRecommendation[] = []
  if (s.cashGapDays != null) {
    recs.push({
      key: 'cash', title: '운영자금 상담',
      desc: '결제 집중 시기의 단기 자금 공백을 메울 수 있는지 함께 확인해요.',
      reason: '자금 공백 ' + s.cashGapDate + ' 예상 · ' + s.cashGapDays + '일 내',
      priority: s.cashGapDays <= 7 ? 100 : 80,
    })
  }
  if (s.settlementDelays > 0) {
    recs.push({
      key: 'settle', title: '정산 지연 점검',
      desc: '입금이 미뤄진 건을 확인하고 자금 흐름에 미치는 영향을 점검해요.',
      reason: '정산 지연 ' + s.settlementDelays + '건 · 입금 흐름 확인',
      priority: 92,
    })
  }
  if (s.repayNearPayPeak) {
    recs.push({
      key: 'calendar', title: '상환 일정 조정 검토',
      desc: '월말 상환일을 결제가 몰리는 주 이후로 옮길 수 있는지 살펴봐요.',
      reason: '상환일 ' + s.repayDate + ' · 결제 집중 주와 근접',
      priority: 85,
    })
  }
  if (s.cardUtilPct >= 70) {
    recs.push({
      key: 'card', title: '카드 한도 · 상환 관리',
      desc: '한도 근접 상태를 확인하고 상환·한도 구조를 조정할 수 있는지 봐요.',
      reason: '카드 사용률 ' + s.cardUtilPct + '% · 한도 근접',
      priority: 78,
    })
  }
  if (s.leaseRenewal) {
    recs.push({
      key: 'chart', title: '비용 구조 점검',
      desc: '임대 갱신 시점을 앞두고 고정비 부담 변화를 같이 정리해요.',
      reason: '임대 갱신 임박 · 고정비 비중 점검',
      priority: 74,
    })
  }
  if (s.seasonalDip || s.salesTrendPct <= -10) {
    recs.push({
      key: 'chart', title: '비용 구조 점검',
      desc: '고정비 비중과 매출 흐름을 같이 정리해 부담을 낮출 여지를 찾아요.',
      reason: (s.seasonalDip ? '계절 매출 둔화' : '매출 ' + s.salesTrendPct + '%') + ' · 고정비 비중 점검',
      priority: 70,
    })
  }
  if (s.newStore) {
    recs.push({
      key: 'chart', title: '매출 변동성 점검',
      desc: '개업 초기 매출 변동을 함께 보고 안정적인 운영 흐름을 잡아요.',
      reason: '신규 개업 · 매출 변동성 관찰',
      priority: 68,
    })
  }
  recs.push({
    key: 'doc', title: '소상공인 지원 프로그램',
    desc: '업종·지역 기준으로 신청 가능한 정책 지원을 안내해요.',
    reason: s.biz + '·' + s.region + ' · 신청 가능 정책 매칭',
    priority: 40,
  })
  // de-dup by title (keep highest priority), then sort
  const seen: Record<string, 1> = {}
  const out: SignalRecommendation[] = []
  recs.sort((a, b) => b.priority - a.priority)
  recs.forEach((r) => {
    if (!seen[r.title]) {
      seen[r.title] = 1
      out.push(r)
    }
  })
  return out
}

export function signalsFor(id: string): BorrowerSignals | null {
  return SIGNALS[id] || null
}

export function recommendFor(id: string): SignalRecommendation[] {
  return recommendFromSignals(signalsFor(id))
}

// 타입 재노출 편의 (mock만 import하는 화면용)
export type { FinanceType }
