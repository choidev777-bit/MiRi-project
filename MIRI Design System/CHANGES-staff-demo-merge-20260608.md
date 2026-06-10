# 직원 데모 통합 — 두 데모를 하나로 (2026-06-08)

## 배경 / 혼란 정리
직전 패스에서 "컴포넌트 실제 연결"을 위해 React 콘솔(`MIRI 직원 콘솔.html`)을
새로 만들면서, 기존 vanilla `MIRI 직원 데모.html`과 **직원용 데모가 2개**가 되어
혼란이 생겼다. 최종 목표는 **고객앱 데모 1 + 직원 데모 1**.

## 결정 — 두 데모의 장점을 합침
- **유지(이전 데모의 강점):** 왼쪽 파란 사이드바 셸 + 상단 작업바 + 4개 화면
  (주목 차주 / 고객 리포트 / 상담 준비 / 상담 기록).
- **흡수(새 콘솔의 강점):** "주목 차주" 화면을 실제 DS 컴포넌트로 구동
  (SearchInput · Select 필터 · DataTable 정렬/선택/상태 · 승인 Modal).

## 구현
- `MIRI 직원 데모.html`(셸)에 `styles.css` + React/ReactDOM/Babel + `_ds_bundle.js`
  + `staff-care.jsx` 로드.
- vanilla 라우터를 분기: `current === 'care'`면 `#view`에 `#care-mount`를 만들고
  `window.MIRICare.mount()`로 React 마운트, 다른 화면으로 가면 `unmount()`.
  Babel 트랜스파일 대기는 60ms 폴링으로 안전 처리. care는 한 번 마운트되면
  라우터 재렌더가 DOM을 날리지 않음.
- `staff-care.jsx` = 이전 React 콘솔 앱을 셸용으로 변형: 자체 topbar 제거(셸이 제공),
  요약 통계바(오늘 상담 신청 / 주의 이상 / 승인 대기) 추가, `mount/unmount` 노출.
- care 화면 클래스(.head/.qstat/.toolbar/.scen/.selbar/.foot/.evrow/.dl/.toast)는
  `#care-mount` 스코프로 셸 `<style>`에 추가, styles.css 토큰 기반.

## 삭제 (최종 2개 데모로)
- `MIRI 직원 콘솔.html`, `staff-console-app.jsx` 삭제.
- 남은 데모/시작점: **MIRI 고객앱 데모**(Customer App) · **MIRI 직원 데모**(Staff Dashboard).

## 결과
- 직원 데모 하나에서: 사이드바로 4화면 이동 + "주목 차주"는 검색·필터·정렬·선택·
  승인 Modal(근거+코멘트, 빈 코멘트 차단, 자동 발송 없음)이 실제 DS 컴포넌트로 동작.
- 리포트/상담 준비/상담 기록은 기존 vanilla 디자인 유지.
- `check_design_system` 이상 없음(14 컴포넌트, 카드 20, 시작점 정리됨, 토큰 115).

## 다음 패스 후보
- 고객앱 BottomSheet + 모바일 입력 변형.
- 직원 데모의 리포트/상담준비/기록도 점진적으로 DS 컴포넌트화(차트·체크리스트·메시지 승인).
