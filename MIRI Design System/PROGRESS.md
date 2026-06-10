# MIRI 디자인 시스템 — 진행 상태 (2026-06-08 기준)

다음 세션이 이어받기 위한 요약. 상세 변경은 `CHANGES-*.md` 참고.

## 최종 산출물 (데모 2개)
- **`MIRI 고객앱 데모.html`** — 모바일 고객앱(온보딩 → 홈 신호 → 지원/상담/내역). vanilla JS.
- **`MIRI 직원 데모.html`** + **`staff-care.app.js`·`report.app.js`·`prep.app.js`·`record.app.js`** — 사이드바 셸
  (고객 케어 / 고객 리포트 / 상담 준비 / 상담 기록). **4화면 모두 React island(DS 컴포넌트)로 구동.**
  고객 케어 = 상단 KPI 요약 카드 4장(KpiCard, 승인 대기 = 네이비 accent) + 큐 DataTable + 승인 Modal.

## 디자인 시스템
- 토큰: `tokens/*.css` (colors·typography·spacing·interaction). SoT = tokens.
- 컴포넌트(15): Button·SignalBadge·EvidenceChip·SignalCard·KpiCard·QueueRow·ApprovalStatus·
  FormField·TextInput·Select·SearchInput·Textarea·Modal·DataTable·**BottomSheet**.
  각 `.jsx` + `.d.ts` + (대부분) `.prompt.md`.
- 카드(DS 탭): Colors·Type·Spacing·Brand·Components(core/customer/staff/forms/**sheets**)·
  Channels(channel-matrix, customer-design-language).
- `readme.md` = 원칙·보이스·채널 표준·상태 매트릭스.

## 완료된 패스
1. 토큰 단일화·상태·접근성·컴포넌트 매트릭스
2. Channel Matrix + Claude Design 검수 체크리스트
3. 직원콘솔 Form/Input/Modal/DataTable 세트
4. 고객앱 다듬기(CTA·체크·로딩·아이콘·로고)
5. 직원 데모 통합(2데모로) + topbar 슬림화 + 로고/아이콘/"고객 케어" 용어
6. 고객앱 디자인 언어 + 리뷰 루브릭 카드
7. BottomSheet 컴포넌트 + 시연 카드(sheets.card.html) ✓

## ✅ 해결됨 — 고객앱 시트는 정상 작동
`eval_js_user_view` 실측 결과: 신호카드 탭 → `#sheet` 가 `class="sheet on"` + `innerHTML.length=963`
으로 **정상 열림**. 안 보였던 원인은 **스크린샷 도구(html-to-image)가 `transform: translateY`
슬라이드 시트를 못 그린 것** (실제 환경은 정상). 신호카드 → BottomSheet 연결 = 완료.
(검증 팁: 슬라이드/transform UI는 save_screenshot 대신 `eval_js_user_view`로 상태값을 측정.)

## (과거 기록) 시트 디버그 경위 — 고객앱 vanilla 시트
**증상:** `MIRI 고객앱 데모.html`에서 바텀시트(`#sheet`)가 열리지 않음.
- 홈 신호 카드 `.hcard[data-action="sig-open"]` 탭 → `openSignalSheet()` → 안 뜸.
- **기존 FAB(미리 도우미) 시트(`ai-open`→`openAI()`)도 안 뜸** → 내가 추가한 코드만의 문제 아님.
- `#sheet`에 직접 `classList.add('on')` + innerHTML 설정해도 안 보임.
- 콘솔 에러 없음. CSS는 정상으로 보임:
  - `.sheet { position:absolute; bottom:0; transform:translateY(102%); z-index:41; }`
  - `.sheet.on { transform:translateY(0); }` / `.scrim.on { opacity:1; }`
- 시트/스크림은 `#device`(position:relative) 직속 자식. 라우터 click = `el("device").addEventListener`.

**의심 후보(다음 세션에서 eval_js / getComputedStyle로 확인):**
1. **내 캡처 도구(html-to-image)의 transform 한계** — 실제로는 열리는데 스크린샷만 못 그렸을 수 있음.
   → `getComputedStyle(document.getElementById('sheet')).transform` 값으로 확정. (translateY(0)이면 실제 작동)
2. 실제 메커니즘 버그라면: `.device` overflow/transform, 다른 요소가 시트를 가림(z-index),
   또는 `el()` 함수가 `#sheet`를 못 찾는지(`el` 정의 확인) 점검.

**연결 코드 위치(MIRI 고객앱 데모.html):**
- 신호 카드: `screenHome()` 안 `var signal` (data-action="sig-open" + .hcard-more "자세히 보기").
- `openSignalSheet()` / `sigRow()` / `sigChip()` 함수 (closeAI 근처).
- 라우터: `if (action === "sig-open") { openSignalSheet(); return; }` (device click 핸들러).
- CSS: `.hcard-more / .sigrow / .sigchip / .signote` (.qbtn 규칙 다음).
- 시트 디자인: 핸들 → 제목 "이번 주 살펴볼 점" → 근거 rows → sigchips(출처/동의/업데이트) → HITL note → primary "상담으로 같이 확인".

## 다음 할 일 (순서)
2. **2번 — 직원 데모 화면 컴포넌트화 ✅ 완료** (4화면 모두 React island, DS 컴포넌트 구동):
   - 고객 케어 `staff-care.app.js` · 고객 리포트 `report.app.js` · 상담 준비 `prep.app.js` · 상담 기록 `record.app.js`
   - 각 `#*-mount`, `window.MIRI*` (`__ready`, fresh-node swap), 라우터 분기 + `mount*` + `<script src>` 로드.
   - 기존 vanilla CSS 클래스 재사용, 상태/근거/액션만 SignalBadge·EvidenceChip·Button 등으로.
   - (정리 후보) 미사용이 된 vanilla `screenReport/screenPrep/screenRecord` 함수 — 라우터 폴백
     `screens[current] || screenReport` 외엔 호출 안 됨. 지우려면 폴백을 `screenCare`로 바꾸고 제거.
3. **고객앱 모바일 디테일** (진행 중):
   - ✅ `.device` **폭 기준 고정**(`min(402px, 100vw-16)`) — 높이 스케일로 폭이 줄어 폰트가 커 보이던
     문제(텍스트 줄바꿈) 근본 해결.
   - ✅ 동의 화면(onboard3) 컴팩트(`.agree-list .agree-row` min-height 92→66, `.arc` padding 16→11).
   - ✅ 데이터 연결(onboard4) 문구 쉼표 뒤 `<br>` 줄바꿈. ✅ `CLAUDE.md`에 쉼표 줄바꿈 규칙 기록.
   - ✅ copilot(`.fab`) 파란 배경 + 흰 미리 로고(흰 원 + 파란 점).
   - ✅ 홈/appbar/온보딩 로고를 `brandMark(variant)` **단일 슬롯**으로 중앙화(3곳 → 한 함수). `data-logo-slot` 표시.
     실제 마크는 함수 내부 '<i><b></b></i>'만 `assets/miri-mark.svg` 등으로 교체하면 3곳 일괄 반영(보류: 사용자가 마크 확정 후).
   - ✅ onboard4 "연결" outline 배지 / "필수 데이터 N/3 연결" 진행 칩 + 노트 `white-space:nowrap`
     (`.cb-label` flex:none, `.cb-note` 우측 ellipsis, `.cbtn`/`.cref`/`.cdone` nowrap) — 한 줄 정렬 확정.
   - ✅ onboard3 "이전 단계" 버튼 — `obHead`에 4단계 진행 점(`.ob-steps`, 현재 단계 `.on`) 렌더 +
     ‹ aria-label "이전 단계"로 변경. 상단 ‹가 흐름 내 단계 이동으로 읽히게 함(JB STEP 언어). 모든 onboard 1~4 적용.
4. **3번 — 가이드 카드 보강 ✅ 완료** — `guidelines/` 에 "Patterns" 그룹 2장(실제 DS 컴포넌트 구동):
   - `pattern-compose.card.html` — 잠긴 화면 구조 조립 레시피(고객 STATUS→REASON→ACTION = SignalCard /
     직원 QUEUE→EVIDENCE→APPROVAL = QueueRow→EvidenceChip→ApprovalStatus→검토 패널). 세로 스택, 직원 섹션 전폭(QueueRow는 ~600px+ 필요).
   - `pattern-dosdonts.card.html` — 도·돈트 4쌍(라벨/고객 risk 파란 상담/점수 변화+이유/CTA 하나). Good=실제 컴포넌트, Bad=핸드빌드.
   - readme `guidelines` 매니페스트 행에 Patterns 카드 명시.
5. **(정리) 미사용 vanilla `screenReport/screenPrep/screenRecord` 제거 ✅ 완료** — 3개 함수 +
   전용 헬퍼(fact/fitem/kp/needRow/barChart/lineChart, qrow/supcard/miriGlyph, summaryRow/tlitem) 제거(약 16KB↓).
   `screens` 객체 삭제, 폴백 `screenCare()`로 변경. **주의(교훈):** `go(id)` 가드가 `screens[id]`를 써서
   제거 직후 네비게이션이 깨진다 → `SCREENS.some(s=>s.id===id)`로 교체해 복구. 4화면 React 마운트 정상 확인.
   (공유 badge/chip/ic · 상태변수 qchecked/msgState · data-q/msg-* 핸들러는 유지—무해한 잔존.)

## 다음 할 일
- **고객앱 폰 위치 + 온보딩 CTA ✅ 완료**:
  - 폰 목업을 **상단-중앙 고정**으로 변경(`body` grid-center → `position:relative`, `.device`
    `position:absolute; top:18px; left:50%; transform-origin:top center; translateX(-50%) scale(s)`).
    fit(): `s=min((vw-24)/402,(vh-32)/874,1)`. 항상 위쪽에 붙고 하단 CTA가 일관 위치(.onbcta는 이미 absolute bottom).
  - **뒤로가기 = 하단 분할 버튼** — 상단 ‹ 화살표 제거(obHead), onboard2/3/4 CTA를 `.ctarow`(이전 1/3·다음 2/3).
    `.btn--back` = 흰 배경+회색 테두리/글자(다음보다 덜 눈에 띔). `obBack()` 헬퍼.
- **직원 데모 추가 ✅ 완료**:
  - 리포트 관계금융 상태 **칩 → 일반 텍스트**(`.statusmeta`: 출처·동의 범위·업데이트).
  - 상담 준비 **제안 가능한 지원에 추천 근거 라인**(`.srec`, P_SUP 4번째 요소) — 데이터→추천 느낌.
  - 상담 준비 **'상담 후 할 일' 섹션 추가**(`.afterwrap` 2열): 후속 연락 일정 칩(단일 선택) +
    필요 서류 체크리스트(체크박스, n/3 카운트). React state(followup/docs).
- (완료) '미리 추천' 데이터→추천 로직 연동 + **3화면 일관화** — 8차 참고.

## 옛 작업 — 14차 (디자인 토큰 통합 — DS를 단일 출처로)
- **목적**: 두 데모가 브랜드/시그널 색을 하드코딩(복붙)해 드리프트·버그(예: --safe-bg 미정의) 발생 →
  `tokens/colors.css`(`--miri-*`)를 단일 출처로 삼고, 데모 단축명을 `var(--miri-*)`로 alias.
- **`tokens/colors.css`**: `--miri-consult-bg: #E4EEF8` 추가(데모가 쓰던 값 → DS로 승격).
- **고객앱 데모**: 원래 standalone(스타일 링크 없음) → `<link rel="stylesheet" href="styles.css">` 추가 후
  `:root`의 브랜드·시그널·radius를 `var(--miri-*)`로 alias. 앱 고유값만 로컬 유지(--surface-cool #F6F7F9·
  --muted #6B7280·--hairline #E8E8E6 = 흰 모바일 그라운드용). typography/interaction.css는 변수·.miri-* 클래스만이라 부작용 없음.
- **직원 데모**(이미 styles.css 링크): 브랜드 블루 4개 → `var(--miri-primary)`. 시그널/잉크/표면은 데스크톱 회색
  그라운드용 튜닝이라 로컬 유지(정당한 per-surface 테마). `--miri-primary-bank/-strong: #1769E0` 오버라이드는
  DS 컴포넌트 재테마용으로 유지.
- **효과**: 브랜드 색 변경 = `--miri-primary` 한 줄. 시그널 -bg 미정의 버그 클래스 원천 차단.
  검증: 두 데모 픽셀 동일 렌더 + `check_design_system` 이슈 없음(토큰 116).

## 옛 작업 — 13차 (알약/투명배경 제거 + 앱투어 셀렉터 픽스)
- **알약·틴트 배경 제거** — 홈 실시간·+12% pill 배경 제거(초록 텍스트만), gn-ic/gr-check 틴트 배경 제거.
  내정보 로열티 히어로 rgba 반투명 pill(since·perks·emblem) 제거 → 그라데이션 위 흰 텍스트+체크 플랫화.
- **앱 둘러보기 투어 버그픽스** — 홈 재구성으로 `.hcard`·`.tiles`가 사라졌는데 투어 `isHome()`/STEPS가 옛 셀렉터 참조 →
  버튼 눌러도 `open()`이 `isHome() false`로 바로 return(작동 안 함). `isHome()` → `#app .todaysale`,
  STEPS 1·2 → `.todaysale`(오늘 매출)·`.payfeed`(방금 들어온 결제)로 교체. 4스텝 하이라이트 정상 확인.

## 옛 작업 — 12차 (고객앱 홈 디테일 다듬기, 사용자 피드백)
- **이모지 제거** — 이번 주 잘하고 계세요의 👏 → 초록 사각 칩 안 트렌드업 라인 아이콘(`.gn-ic`).
- **인사/이름/부제 간격** — greet margin-bottom 7px, sub margin-top 8px(라인 호흡 확보).
- **부제 카피 교체** — "오늘 가게, 순조롭게 돌아가고 있어요" → "오늘 가게 흐름, 미리가 함께 보고 있어요"(제품 가치·안심).
- **어제比 +12% 크게** — `.ts-up` 12.5→14px/800, 화살표 SVG 12→14.
- **실시간 크게** — `.live` 11→12.5px + 초록 pill 배경(존재감↑).
- **방금 들어온 결제 고도화** — payRow에 실제 시각(오후 8:42) + 상대시간 동시 표기, 가장 최근 행 시간 파랑(`.fresh`).
  브랜드 배지 36→40px·inset shadow로 입체감, 카드명 15px/700, 금액 16px/800 + '원' 작게 muted.
- (부수) 시트 카피 오타 '겠쳐'→'겹쳐' 수정.
- **버그픽스(검증)** — 고객앱 `--safe-bg`(및 watch/caution/consult-bg) 토큰이 정의 안 돼 초록 pill이 투명하게 렌더되던 것 →
  `:root` 시그널 토큰 블록에 `-bg` 틴트 4종 추가(safe #E6F4EC 등). 실시간·+12% pill·gn-ic·gr-check 정상 채워짐.

## 옛 작업 — 11차 (리포트 비교 카드 다듬기, 사용자 피드백)
- **도넛 교체·확대** — 고정비 구성 %(직원에게 불필요) → **매출 구성(점심46/저녁35/배달·포장19)** 시간대 비중.
  `R_SALES_MIX`, `Donut`에 c1/c2 props. .donut-svg 130→168px, 범례 폰트↑.
- **최근 흐름 요약 카드 배경** — `.block`(투명) → `.card`(흰 배경 + padding 20/22). gray .fitem이 흰 카드 위라 잘 보임.
- **잔액 흐름 숫자 가로 늘어남 수정** — `preserveAspectRatio="none"` SVG 안의 `<text>`가 가로로 늘어나던 것 →
  `.barea-wrap` 래퍼 + HTML `.barea-tag`(left/top %로 포인트 위 배치, transform translate). 왜곡 없음.
- **'이익 여력' 표현 수정** — 막대 라벨 '여력'→'여유', 푸터 "이익 여력이…"→"매출과 고정비의 차이가 240 → 60만원으로 좁아졌어요."

## 옛 작업 — 10차 (고객앱 홈 긍정 재구성 + 사이드바 색, 사용자 피드백)
- **홈 화면 긍정 우선 재구성** (`screenHome`) — 앱 열자마자 부정 지표만 깔리던 것 개선:
  - **이름 크게** — `.home-appbar h1` 27→**32px/800**, greeting 14.5px/700.
  - **오늘 매출 hero**(`.todaysale`) — 874,000원 + 실시간 배지 + 어제比 +12% + 7일 스파크. 사장님이 가장 보고 싶은 정보 최상단.
  - **방금 들어온 결제**(`.payfeed`) — 카드사 색 배지 + 시각·카드·금액(+23,000원 등) 실시간 피드.
  - **이번 주 잘하고 계세요**(`.goodnews`) — 단골 재방문 64%·손님 312명·점심 매출 꾸준 (강점을 칭찬조로).
  - **미리 챙기면 좋은 점**(`.headsup`) — 위험을 '도움 신호'로 차분히 재구성(맨 아래, 부드러운 톤).
- **사이드바 색 = 고객앱 버튼** — **픽셀 측정으로 확정**: 둘 다 #1769E0(rgb 23,105,224)로 코드상 동일.
  사용자가 다르게 본 건 **큰 면적 동시대비 착시**(넓은 파랑이 더 밝아 보임). 해결: `.side` 배경을
  **linear-gradient(#1769E0 → #1153BC)**로 — 상단은 버튼과 똑같은 색, 아래로 살짝 딥해져 패널 전체가 버튼처럼 진하게 보임.

## 옛 작업 — 9차 (리포트 그래프 고도화, 사용자 피드백)
- **리포트 레이아웃 재배치** — 프로필 → **관계금융 상태(점수)** → 그래프 순서로(점수를 이름 바로 밑).
- **수입 vs 지출** — 기존 회색 막대 2개 분리 → **그룹 막대**(매출=파랑 var(--primary), 고정비=주황 var(--watch))
  를 월별로 나란히. 막대 위 값 + '여력 N'(이익 여력) + 푸터 카피로 격차 좁아짐을 한눈에. `GroupedBars` 컴포넌트.
- **잔액 흐름** — 작은 라인 → **큰 그라데이션 영역 차트**(`BalanceArea`, 132px). 시작 780 / 현재 470 라벨,
  −40% 트렌드 배지, 끝점 강조 원.
- **동종업종·상권 비교 신설** — `CompareRow`(가로 막대: 내 값 채움 + 한식당 평균 눈금 tick + 강점/높음 톤)
  4지표(월매출·고정비 비중·재방문율·객단가) + `Donut`(고정비 구성 식자재42/인건비33/임대18/기타7).
  데이터 R_PEER / R_COST_MIX. 정읍 한식당 18곳 평균 대비.
- **사이드바 색 = 고객앱 버튼** — 측정 결과 **이미 동일**(둘 다 rgb(23,105,224)=#1769E0). 변경 없음.
  (사용자 인식 차이는 큰 면적의 동시대비 효과. 필요 시 사이드바만 살짝 딥하게 옵션 제시.)

## 옛 작업 — 8차 (추천 엔진 공용화)
- **`recommend.js`**(plain script, `window.MIRIRecommend`) 신설 — care 큐 id별 `SIGNALS` +
  `recommend(id)` / `recommendFromSignals(s)` 규칙엔진. `<script src="recommend.js">`를 React island보다 먼저 로드.
- **care 승인 Modal** — 근거 아래 `추천 지원`(.recbox) 섹션: 상위 3개, 1순위 '우선' 배지 + 데이터 근거.
- **report 주요 니즈** — 하드코딩 → `window.MIRIRecommend.recommend('park')` 상위 3개(.needrow-why에 근거).
- **prep** — 자체 `recommendSupports` → 공용 `recommendFromSignals(biz/region 머지)`로 라우팅.
- 검증: care 모달·report·engine(park) **완전 일치**. prep 3고객 근거 정상(undefined 버그 수정 = biz/region 머지).
  민들레꽃집 biz 서비스업으로 통일.

## 옆 작업 — 7차 (직원 데모, 사용자 피드백)
- **담당 필터** native Select → 상태 필터와 동일한 커스텀 `FilterDropdown`(StatusDropdown 일반화, dot 옵션).
- **selbar** 개발자 노트 텍스트("선택은 좌측 rail+tint…") 제거.
- **테이블 헤더 흰색** — `#care-mount thead th` 배경 surface(흰색) + 하단 2px hairline-strong만.
- **투어 하이라이트 박스** — 각 edge를 뷰포트에 독립 클램프(`doPlace`): 사이드바 우측 overhang 제거(right=235),
  바닥 edge 화면 안에 표시, step9 topbar 위로 타이트(top=6). padX/padY tall·상단요소 축소.
- **투어 페이지 전환 큐** — 다른 화면 이동 시 중앙에 "○○ → ○○" 점프(`#tour-jump`, `.jumping` 클래스).
  로컬 `SCREEN_META`(메인 SCREENS는 스코프 밖). rAF 금지(프리뷰 throttle) → setTimeout으로 클래스 제거.
- **미리 추천 = 데이터→추천 엔진 ✅** — `prep.app.js`에 `BORROWER_PROFILES`(3인 signals) + `recommendSupports()` 규칙엔진
  (자금공백·정산지연·상환근접·카드사용률·계절둔화·정책 → 우선순위 정렬, 근거는 데이터에서 생성). 상단 고객 전환 탭,
  요약·추천이 고객별 동적. 박진설=상환조정 우선 / 행복분식=운영자금 우선+정산점검 / 민들레꽃집=카드한도+비용점검.
  ⚠️ 투어 검증은 transition:none 주입 후 eval 측정(프리뷰가 box-shadow/transition 멈춤).

## 옆 작업 — 6차 (고객앱 디테일, 사용자 피드백)
- **둘러보기 버튼** → 알림 벨 바로 왼쪽으로, **알약(pill) 제거**(`.tourlink` 텍스트형 + 눈 아이콘).
- **홈 인사말** — 이름 위 `greeting()`(시간대별: 좋은 아침/안녕하세요/편안한 저녁 등), `.appbar .greet` 파란 소제목.
- **홈 지표 타일 재설계** — 줄바꿈 어색 → 한 줄 값(매출 "지난달 -8%"·고정비 "부담 증가"·거래신뢰 "5년·양호"),
  라벨 옆 신호점, 값 굵게 nowrap(`.tile .tl`/`.ts` 재구성).
- **진단 '왜 이렇게 봤는지' 재설계** — 필/회색원 제거 → `whyItem(tag, lead, detail)` 위계
  (태그 매출/고정비/상권 + 굵은 lead + 회색 detail), 하단 `.whyfoot`에 근거·분석범위 텍스트.
- **상담 희망 시간** — flex-wrap 3+1 깨짐 → `.timechips` **2×2 그리드**(균형).
- **내정보 재구성**:
  - **장기고객 로열티 히어로**(`.loyal`) 최상단 — 파란 그라데이션 카드 + 엠블럼 + "전북은행과 5년째 함께" +
    우대 perk 2개(`loyaltyYears()`/`loyaltyHero()`). 오래된 고객 특별감.
  - **상담 내역 최상단**(히어로 다음)으로 이동.
  - **동의 범위 → 요약 링크카드**(`.linkcard`) + **하위 페이지** `screenConsentDetail`(라우터 등록, back).
    내정보 본문엔 "필수 6개 동의 · 선택 미동의" 요약만, 상세는 한 단계 들어가서.
- **투어 카드 위치 수정**(고객앱 step3 탭바 등) — '반대쪽 절반 고정' → **하이라이트 근처 배치**
  (하단 대상은 위에, 상단 대상은 아래, topSafe/botSafe 클램프). overlap 없음 검증.
  - ⚠️ **검증 주의**: 미리보기 하니스가 CSS transition 클럭을 멈춰서 `#atour-hl`이 1단계에 멈춘 듯 보임
    (inline top은 갱신됨). transition 끄고 측정하면 4스텝 전부 대상 일치·카드 비겹침 확인됨. 실제 브라우저는 정상.
- **사이드바 = #1769E0 풀필**(`.side` background var(--primary)) — '시작하기' 버튼과 동일 블루(네이비 폐기).
  스텝 동그라미 흰 테두리/흰 배경(visited=흰 바탕+블루 체크).
- **투어 위치 버그 수정** — step1·9 깨짐: ① 큰 대상(사이드바 등)은 팝오버를 화면 세로 중앙(`tall` 분기),
  ② 화면 전환 후 placement 재실행 안 되던 race → `seq`(렌더 시퀀스) 가드 + `navIv` 클리어로 stale 루프 차단.
- **투어 자동 스크롤** — `scrollIntoCenter()`로 대상을 스크롤 컨테이너 중앙에 맞춘 뒤 하이라이트(5·7번 등 접힌 영역 대응).
- **상담 완료 = 필 제거** → 초록 체크 아이콘 + 텍스트(`.donemark`).
- **JB 테마 강화** — 페이지 제목 28px/800 검정(`.pagehead h1`·`#care-mount .head h1`), 배경 #F4F6F8.
  (JB 앱 레퍼런스 확인: 흰/연회색 면 + 큰 굵은 검정 제목 + 단일 vivid 블루 CTA + 초록 체크.)
  - **블루 통일 + 사이드바 네이비** — 모든 액션/액티브/강조 = #1769E0(고객앱 '시작하기'). 큰 면인 **사이드바는
    `--side-navy: #16233C`** 깊은 네이비(밝기 호소 해결, MIRI '네이비 사이드바' 스펙). active nav = 흰 pill + 블루.
    고객앱도 `--primary-bank`#005EB0·`--primary-action`#118CCF → #1769E0로 단일화.
  - **둘러보기 아이콘 = 눈 모양**(양쪽 데모 상단).
  - **리포트 재구성** — 3개월 흐름을 **최상단 풀폭 hero**(차트 키움)로 이동, **관계금융 상태** = 점수 인라인
    컴팩트(72+배지+델타 한 줄, 72 아래 빈공간 제거), 차트·상태를 풀폭으로 빼서 **2열 균형**(좌488/우550).
  - **프로필 = 채운 인물 아이콘**(리포트·기록 '박' 텍스트 아님 확인).
  - **사이드바 = 진행 순서 플로우** — '상담 진행 순서' 라벨 + 번호 스텝(1~4), 방문 완료 ✓, 현재 흰 pill,
    이후 단계 외곽선. `visited` 추적, go()에서 현재≤idx 모두 visited. 전부 클릭 가능(데모).
  - **투어 = 4화면 전체**(9스텝, 중요 부분만): care(순서·KPI·큐) → report(3개월 흐름·관계금융 상태) →
    prep(질문·표현 가이드) → record(메시지 초안) → care(상단 둘러보기). 스텝에 `screen` 지정,
    `ensureScreen()`이 nav 클릭→island 마운트 polling 후 `placeWhenReady()`로 하이라이트.
  - **제안 가능한 지원 = '미리 추천' 배지**(데이터 기준 자동 추천·최종 판단 직원).
  - 확인됨(이미 정상): 질문 체크박스 전체 텍스트 중앙(delta 0), 상담준비 근거·동의범위 이미 일반 텍스트(필 아님).
  - ⚠️ 스크린샷(html-to-image)은 투어 box-shadow 스포트라이트 못 그림 → eval_js 실측으로 검증.
