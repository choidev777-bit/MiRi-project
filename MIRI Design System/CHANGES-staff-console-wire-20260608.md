# 직원 콘솔 — 컴포넌트 실제 연결 패스 (2026-06-08)

`components/forms/`의 Form/Input/Modal/DataTable을 실제 직원 업무 흐름으로 연결한
**React 직원 콘솔 데모**를 신규 작성했다. (기존 `MIRI 직원 데모.html`은 vanilla JS라
React 번들 컴포넌트를 얹을 수 없어 별도 컴포넌트 구동 데모로 구성.)

## 산출물
- `MIRI 직원 콘솔.html` + `staff-console-app.jsx` — 번들(`_ds_bundle.js`) 컴포넌트로 구동.
  Staff Dashboard 시작점으로 등록.

## 화면 = 주목 차주 관리 (검색 → 필터 → 테이블 → 근거 → 승인)
| 요청 | 연결 |
|---|---|
| SearchInput | 상단 툴바, 차주명·사업자·업종·지역 검색, Enter 제출 / clear / **검색 결과 없음 = empty 상태** |
| Select | 상태 필터 + 담당 필터(native), 모달 내 **담당 재배정** Select, 현재 담당은 disabled |
| DataTable | 목록형 업무는 DataTable(QueueRow와 분리). 정렬(차주·관찰점수), 선택(**rail+tint**, pill 아님), 상태 셀 **dot+label**(SignalBadge staff). **데모 상태 토글**(정상/로딩/오류/지연) + 검색 빈결과로 전 상태 확인 |
| Modal | 행 클릭 → 승인 dialog. **근거 확인 + EvidenceChip(동의·업데이트) + 코멘트** 동반. "승인 전 자동 발송 없음" 명시. Esc·scrim·focus 동작 |
| Textarea | 검토 코멘트, maxLength 200 + char count, **빈 코멘트 승인 차단**(에러 표시) |
| FormField/TextInput | 모달 내 담당 폼 — label·required·hint·helper·**error**·disabled·aria 실제 노출 |

승인 시: 행 승인 상태 갱신(예: 승인 대기 → 승인 완료) + 상단 승인 대기 카운트 감소 + 토스트.
보류/일괄 보류도 동작(데모).

## 디자인 원칙 반영
절제된 블루, 흰 카드, 명확한 테이블, 근거 중심. status는 dot+label, 선택은 rail+tint.
승인/보류는 **사람이 최종 확인**(자동 승인·자동 발송 없음). 직원=Modal(고객=BottomSheet는 다음).

## 컴포넌트 보강
- `Select.jsx`: placeholder 옵션의 `disabled` 제거 — 빈 값일 때 첫 옵션이 아니라 placeholder("상태 전체")가 보이도록 수정(브라우저가 disabled 옵션을 선택 표시하지 못하는 이슈). 필터에선 placeholder 선택 = "전체".

## 검증
- `check_design_system` 통과(14 컴포넌트, 카드 20, 시작점에 MIRI 직원 콘솔 등록, 이슈 0).
- 흐름 확인(스크린샷): 검색·필터·정렬·선택, 승인 모달(근거+코멘트), 빈 코멘트 차단, 코멘트 후 승인→상태 갱신, 빈 결과 상태.
- Forms/Tables guideline 카드 fresh 번들로 정상 렌더 확인.

## 다음 패스 후보
- 고객앱 **BottomSheet** + 모바일 입력 변형.
- 직원 데모(vanilla) 아이콘 세트(ic) 동일 기준 정리, 또는 vanilla 데모를 컴포넌트 콘솔로 점진 대체.
