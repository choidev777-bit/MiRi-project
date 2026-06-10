---
version: legacy-superseded
status: "LEGACY — original brief. Source of truth is now tokens/*.css. Do not lift token values from this file."
superseded_by: tokens/colors.css, tokens/spacing.css, tokens/typography.css
name: MIRI Relationship Banking AI
description: 전북은행 앱 안에서는 사장님을 안심시키는 가게 코치, 직원 화면에서는 JB금융그룹의 신뢰감 있는 선제 개입 관제실처럼 보이게 하는 디자인 언어.
colors:
  primary: "#1769E0"
  primary-strong: "#0A31A8"
  primary-bank: "#005EB0"
  primary-action: "#118CCF"
  primary-soft: "#EAF4FF"
  accent-sky: "#00B2FF"
  accent-mint: "#18A058"
  ink: "#1F2933"
  ink-soft: "#4B5563"
  muted: "#666666"
  hairline: "#E5E5E5"
  surface: "#FFFFFF"
  surface-warm: "#F4F6FA"
  surface-cool: "#F3F5F8"
  dashboard-navy: "#17233C"
  safe: "#18A058"
  safe-text: "#0B6B3A"
  safe-bg: "#EAF8F0"
  watch: "#B77900"
  watch-text: "#7A4B00"
  watch-bg: "#FFF7DB"
  caution: "#D85F00"
  caution-text: "#9A3F00"
  caution-bg: "#FFF0E5"
  risk: "#D93025"
  risk-text: "#A32018"
  risk-bg: "#FDECEC"
typography:
  display:
    fontFamily: Pretendard
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: "-0.02em"
  h1:
    fontFamily: Pretendard
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: "-0.015em"
  h2:
    fontFamily: Pretendard
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: "-0.01em"
  body:
    fontFamily: Pretendard
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: "-0.005em"
  body-small:
    fontFamily: Pretendard
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: "0em"
  caption:
    fontFamily: Pretendard
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: "0em"
  label:
    fontFamily: Pretendard
    fontSize: 12px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: "0.01em"
  table:
    fontFamily: Pretendard
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: "0em"
  number-large:
    fontFamily: Pretendard
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: "-0.02em"
  kpi:
    fontFamily: Pretendard
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: "-0.02em"
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  mobile-page: 20px
  dashboard-gap: 24px
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  pill: 999px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: 16px
    height: 52px
  button-primary-hover:
    backgroundColor: "{colors.primary-strong}"
    textColor: "#FFFFFF"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: 16px
    height: 52px
  button-dashboard:
    backgroundColor: "{colors.primary-strong}"
    textColor: "#FFFFFF"
    typography: "{typography.body-small}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  card-customer:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: 20px
  card-dashboard:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.table}"
    rounded: "{rounded.lg}"
    padding: 24px
  badge-safe:
    backgroundColor: "{colors.safe-bg}"
    textColor: "{colors.safe-text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px
  badge-watch:
    backgroundColor: "{colors.watch-bg}"
    textColor: "{colors.watch-text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px
  badge-caution:
    backgroundColor: "{colors.caution-bg}"
    textColor: "{colors.caution-text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px
  badge-risk:
    backgroundColor: "{colors.risk-bg}"
    textColor: "{colors.risk-text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px
  dashboard-sidebar:
    backgroundColor: "{colors.dashboard-navy}"
    textColor: "#FFFFFF"
    typography: "{typography.body-small}"
    width: 240px
  evidence-chip:
    backgroundColor: "{colors.surface-cool}"
    textColor: "{colors.ink-soft}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 8px
---

## Overview

> **⚠️ LEGACY — original brief.** This file is the first draft of the MIRI design
> language and is kept for rationale and copy guidance only. The **confirmed,
> implemented token values now live in `tokens/*.css`** and in `readme.md`; where
> this file disagrees, the tokens win. Known stale values here: `surface-warm
> #F4F6FA` (now `#FFFFFF`), `surface-cool #F3F5F8` (now `#F1F2F4`), radius
> `8/12/16/20` (now `6/8/10/12`), `watch #B77900` / `caution #D85F00` (now
> `#ECA400` / `#F4731E`). **Do not lift values from this file.**

MIRI는 “AI 금융 서비스”처럼 과시하지 않는다. 고객에게는 전북은행 앱 안의 작은 부가서비스처럼 자연스럽게 들어가고, 직원에게는 JB금융그룹의 신뢰감 있는 관제형 대시보드로 보인다.

핵심 문장: **은행 안의 AI, AI처럼 튀는 은행이 아님.**

- 고객단: 사장님이 매출·정산·리뷰·상권 신호를 이해하고 지원책을 찾는 “가게 코치”.
- 직원단: 위험 차주를 먼저 발견하고 근거를 검토한 뒤 선제 개입하는 “관계금융 관제실”.
- 공통: AI 판단은 항상 출처, 동의 범위, 직원 승인 상태와 함께 보여준다.

이 DESIGN.md는 Claude Design, Codex, Hemi 같은 에이전트가 MIRI 화면을 만들 때 먼저 읽는 기계가독형 디자인 언어다. 자세한 해설과 캡처 근거는 `07 Outputs/MIRI/design-system/README.md`를 따른다.

## Colors

### Brand blues

- **primary (#1769E0):** MIRI의 핵심 액션 블루. 고객 CTA, 주요 활성 상태, 데모 핵심 경로에 사용한다.
- **primary-strong (#0A31A8):** JB금융그룹 신뢰 블루. 직원 대시보드의 강한 헤더, 전략 메시지, 발표자료 강조에 사용한다.
- **primary-bank (#005EB0):** 전북은행 계열의 안정적 은행 블루. 금융 연결, 은행성, 공식 느낌이 필요한 영역에 사용한다.
- **primary-action (#118CCF):** 링크, 보조 CTA, 데스크탑 작은 버튼에 사용한다.
- **accent-sky (#00B2FF):** 차트 선택 상태와 보조 하이라이트에만 제한적으로 사용한다.

### Surfaces and text

- **surface (#FFFFFF):** 고객 카드와 대시보드 패널 기본면.
- **surface-warm (#F4F6FA):** 목업 배경, 모바일 고객단의 차분한 쿨 뉴트럴 바탕. (초기안 #FAF9F5 웜크림에서 변경 — 더 깨끗하고 은행다움)
- **surface-cool (#F3F5F8):** 직원 대시보드 바탕, 출처/동의 chip 배경.
- **ink (#1F2933):** 제목과 본문 핵심 텍스트.
- **ink-soft (#4B5563), muted (#666666):** 설명, 보조 정보, 메타 텍스트.
- **hairline (#E5E5E5):** 카드 경계와 테이블 구분선.

### Signal colors

신호 색상은 상태를 돕는 보조 장치다. 색상만으로 상태를 전달하지 말고 항상 텍스트 배지를 함께 쓴다.

- **safe:** 고객 문구 “좋아요”, 직원 문구 “정상”.
- **watch:** 고객 문구 “살펴볼 점”, 직원 문구 “관찰”.
- **caution:** 고객 문구 “이번 주 확인”, 직원 문구 “주의”.
- **risk:** 고객 문구 “도움 필요 신호”, 직원 문구 “우선 개입”.

고객단에서 빨강은 넓은 배경이나 큰 경고 타이틀로 쓰지 않는다. 고객 화면에는 `risk` 라벨을 직접 노출하지 않고 “도움 필요 신호”, “상담으로 확인” 같은 완충 문구로 변환한다. 직원단에서는 큐 정렬과 우선순위 표시에는 사용 가능하되, 고객 연락 문구에는 직접 노출하지 않는다.

## Typography

Pretendard를 기본으로 한다. 시스템에 Pretendard가 없으면 `-apple-system`, `BlinkMacSystemFont`, `Noto Sans KR`, `Segoe UI`, `sans-serif` 순서로 대체한다.

### Customer mobile

- **display:** 첫 화면의 상태 문구. 예: “이번 주 가게 흐름이 안정적이에요”.
- **h1/h2:** 화면 제목과 카드 제목.
- **body/body-small:** 설명과 코칭 문구. 고객 화면은 문장을 짧게 끊고 금융권 전문어를 줄인다.
- **caption:** 출처, 동의 범위, 주의 문구. 작지만 숨기지 않는다.
- **number-large:** 금액, 점수, 날짜 같은 핵심 숫자.

### Staff dashboard

- **kpi:** KPI 카드의 핵심 숫자.
- **table:** 주목 차주 큐, 필터, 행 설명.
- **label/caption:** 모델 근거, 데이터 출처, HITL 상태.

숫자(금액·점수·KPI)도 본문과 동일하게 Pretendard를 쓰며, 항상 `tabular-nums`(자릿수 정렬)을 적용한다. (초기안은 SF Pro Display를 우선했으나, 플랫폼 간 일관된 렌더를 위해 Pretendard로 통일했다.)

## Layout

### Customer mobile

- 기본 폭은 모바일 앱 임베드 기준으로 설계한다.
- 좌우 패딩은 20px.
- 카드 간격은 16px.
- 주요 CTA 높이는 52px 이상.
- 하단 탭은 4개: 시그널, 대시보드, 금융, 내정보.
- 한 화면의 첫 시선은 “상태 → 이유 → 다음 행동” 순서로 흐른다.

### Staff dashboard

- 데스크탑 웹 기준.
- 좌측 사이드바는 240px.
- 본문 최대 폭은 1280~1440px.
- 대시보드 카드 gap은 24px.
- 테이블 row는 56~64px.
- 상세 패널은 360~420px.
- 기본 정렬은 “악화 속도 + 자금 공백 임박순”.

## Elevation & Depth

MIRI는 과한 글래스모피즘이나 떠 있는 SaaS 카드 느낌을 피한다. 금융 서비스답게 얕고 안정적인 깊이를 쓴다.

- 고객 카드: 흰색 면, 1px hairline, 12px radius, 그림자 없음(얇은 경계만).
- 직원 카드: 더 낮은 radius와 더 명확한 경계. 데이터 밀도를 위해 그림자를 줄인다.
- 모달/상세 패널: 화면 맥락을 가리지 않는 floating depth만 사용한다.
- 위험 신호는 그림자나 애니메이션으로 겁주지 않는다.

## Shapes

- 모바일 고객 카드: 12px radius.
- 모바일 CTA: 10px radius.
- 데스크탑 버튼/필터: 6~8px radius.
- 배지/chip: pill radius.
- 테이블과 대시보드 패널은 지나치게 둥글지 않게 한다.

형태는 “친절하지만 은행답게”가 기준이다. 고객단은 더 부드럽고, 직원단은 더 단정하다.

## Components

### Primary button

상담 연결, 지원책 확인, 신청 시작, 직원 승인처럼 한 화면의 가장 중요한 행동에만 사용한다. 한 화면에 primary button은 원칙적으로 하나다.

### Secondary button

나중에 보기, 상세 보기, 문구 수정, 필터 열기 등에 사용한다. 고객단에서 위험 관련 흐름은 danger button이 아니라 secondary 또는 primary CTA로 “상담으로 확인”하게 만든다.

### Signal card

구조는 고정한다.

1. 상태 배지
2. 한 줄 판단
3. 쉬운 이유 2~3줄
4. 출처/동의 chip
5. 다음 행동 CTA

### Evidence chip

모든 AI 판단 카드 하단에 붙인다.

예시:

- `출처: 카드매출, 배달정산, 리뷰 24건`
- `동의 범위: 매출·리뷰 분석`
- `AI 설명: 직원 검토 전 자동 실행 없음`

### Staff queue row

행 안에 숫자만 나열하지 않는다. “왜 먼저 봐야 하는지” 한 줄 설명을 반드시 둔다.

예: `6/14 자금 공백 예상, 리뷰 부정 키워드 2주 연속 증가`

우선 개입 큐의 각 행에는 담당자, 승인 상태, 마지막 접촉일을 함께 표시한다. AI가 만든 개입 초안과 실제 고객 연락 사이에는 직원 승인 상태가 명확히 보여야 한다.

### Intervention panel

직원 화면의 개입 패널은 AI 초안, 직원 수정, 승인/보류 상태가 분리되어야 한다. 고객 연락은 직원 승인 전 자동 실행되지 않는다.

## Do's and Don'ts

### Do

- 고객 화면은 “도와드릴 게 있어요” 톤으로 쓴다.
- 고객 화면에서 내부 `risk` 상태는 “도움 필요 신호”, “상담으로 확인”으로 바꿔 표현한다.
- 직원 화면은 근거, 출처, 설명가능성, 승인 게이트를 명확히 보여준다.
- 색상 배지에는 항상 텍스트 라벨을 함께 쓴다.
- 위험 점수에는 변화량과 이유를 같이 붙인다.
- 동의와 데이터 사용 내역을 숨기지 말고 신뢰 요소로 전면화한다.
- 발표자료와 프로토타입 모두 “AI로 관계금융을 규모화한다”는 문장과 연결한다.

### Don't

- 고객에게 “부실 위험 고객”, “회수 위험”, “한도 축소 가능성”, “대출 거절 가능성”, “신용등급 하락” 같은 문구를 쓰지 않는다.
- 고객 예시에는 “위험 차주”를 쓰지 않는다. 이 표현은 직원 화면의 내부 분류나 설명 문맥에서만 제한적으로 사용한다.
- AI가 고객 연락, 금융 권유, 불이익 판단을 자동 실행하는 것처럼 보이게 하지 않는다.
- 고객단에서 빨강을 큰 경고 화면처럼 사용하지 않는다.
- 대시보드에 의미 없는 fake metric을 채우지 않는다.
- 전북은행/JB금융 레퍼런스를 그대로 복제하지 않는다. 색·밀도·신뢰감만 빌려 MIRI 고유 UI로 만든다.
- 글래스모피즘, 무지개 그라데이션, 과한 이모지, 범용 SaaS 카드 나열로 흐리지 않는다.
