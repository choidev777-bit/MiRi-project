# 직원콘솔 Form/Input/Modal/DataTable 패스 — 변경 요약 (2026-06-08)

Channel Matrix 기준 위에 직원콘솔 업무 UI 컴포넌트 세트를 추가했다. 목표: 직원이
검색 → 필터 → 근거 확인 → 코멘트 → 승인/보류까지 안정적으로 처리하는 업무 UI.

## 추가한 컴포넌트 (`components/forms/`)
| 컴포넌트 | 핵심 |
|---|---|
| `FormField` | label·required·hint·helper·error(dot+text)·disabled. 자식 input에 `id`/`aria-invalid`/`aria-describedby`/`disabled` 자동 주입 |
| `TextInput` | 흰 surface·hairline·낮은 radius·차분한 focus ring(무효 시 risk). iconLeft/rightSlot/size |
| `Select` | 스타일된 **native `<select>`**(키보드·SR 기본) + chevron, invalid/disabled |
| `SearchInput` | search glyph + clear(✕), Enter 제출 / Esc 클리어 |
| `Textarea` | 메모·승인 코멘트용, char count(한계 근접 시 risk 톤) |
| `Modal` | 직원 dialog: scrim·Esc·scrim-click·focus-in·scroll-lock, `role=dialog`+aria, sizes sm/md/lg |
| `DataTable` | sort·select(rail+tint)·row focus + 상태 매트릭스 `default/loading(skeleton)/empty/error(+retry)/stale(banner)` |

각 컴포넌트: `.jsx` + `.d.ts` 계약 + `.prompt.md` 사용 규칙.

## 원칙 (readme에 명문화)
- 입력은 **항상 FormField 안**, 에러는 dot+text(색 단독 금지), aria 자동 연결.
- 필드는 default/focus/invalid/disabled, 테이블은 loading/empty/error/stale **상태 필수**.
- 키보드 우선(native select·checkbox, Enter/Esc, 포커스 가능 행, focus ring).
- 테이블 status는 **dot+label**(pill 금지), 선택은 **left rail + tint**(QueueRow와 공유).
- **승인 = 근거 + 코멘트 동반**: Modal 본문에 근거 + 코멘트, footer에 승인/보류 — 근거 없는 액션 없음, 승인 전 자동 발송 없음.
- **QueueRow ↔ DataTable 분리**: 큐(왜 먼저 봐야 하나) vs 관리·조회·비교·이력. 선택/focus/dot+label만 공유.
- **직원 = Modal**, 고객 = BottomSheet(다음 패스).

## 지원 변경
- `tokens/interaction.css`: DataTable skeleton용 `@keyframes miri-skel` + reduced-motion 가드.
- guideline 카드: `components/forms/forms.card.html`(inputs + 승인 Modal), `tables.card.html`(DataTable 상태 토글) — DS 탭 *Forms*.
- `readme.md`: 매니페스트·컴포넌트 목록·상태 매트릭스·직원 form/table 기준 추가.

## 다음 패스 (예정)
- 고객앱 **BottomSheet** + 모바일 입력 변형.
- 직원 데모 HTML에 새 컴포넌트로 검색·필터·승인 Modal 실제 연결.
- 직원 데모 아이콘 세트(ic 헬퍼) 동일 기준 정리.
