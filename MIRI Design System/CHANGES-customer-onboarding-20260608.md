# 고객앱 온보딩 화면 수정 — 변경 요약 (2026-06-08)

대상: `MIRI 고객앱 데모.html` · 화면 `screenOnboard2`(매장 확인) · `screenOnboard3`(정보 이용 동의) · `screenHome`(메인).
방향: "은행 안의 AI" 톤 유지 · glass/투명/blur/glow 금지 · 하단 CTA·진행바는 항상 불투명·선명.

## 바꾼 것

1. **하단 CTA 불투명화** — `[disabled]`가 `opacity:.42`로 pale blue가 되던 문제 제거. 활성 CTA는 `--primary` solid blue + 흰 텍스트 + radius 12 + shadow 없음. 비활성은 **중립 회색(#E5E7EB / 텍스트 #9AA1AB)** 으로 명확히 구분(연한 파랑 아님).
2. **진행 바 선명화** — track 연한 회색(#E5E7EB), active **solid blue**, 높이 6px. CTA와 간격(margin) 확보.
3. **매장 정보 카드 간격 정리** — 행 padding 12px 균일, label/value 한 줄·center baseline, 라벨 `nowrap`(줄바꿈 제거), divider 일정, 카드 vertical rhythm 축소(radius 12).
4. **동의 항목 공간 분할 재정리** — 각 항목을 `grid 46px / 1fr / 36px`(체크 / 내용 / chevron)로 고정, item 높이 통일(min 92px), divider를 content 기준 inset, title↔subtitle 7px.
5. **체크 아이콘 명확화** — unchecked = 22px 원형 outline(#D1D5DB) + 흰 fill, **흐릿한 회색 ✓ 제거**. checked = solid blue 원 + 흰 ✓. 전체 동의·개별 동의·매장 확인 체크 스타일 통일.
6. **선택 동의 배경 통일** — `.agree-group.opt`의 회색 배경 제거, 모든 항목 `#FFFFFF`. 필수/선택은 title 옆 작은 텍스트 라벨로만 구분.
7. **메인화면 도움 버튼 복구** — `render()`의 `fab.hidden = true`가 항상 숨기던 문제 수정 → 온보딩 외 화면에서 표시. 스타일은 **흰 배경 + 1px hairline(#DDE3EA) + 약한 shadow + 말풍선(도움) 아이콘** 으로 AI 과시 톤 제거. 52px, 우하단, 탭바 위 안착(하단 CTA 비간섭).
8. **전체 레이아웃 정리** — onbcta gradient/패딩 정돈, bottom fixed 영역과 본문 간격 확보.

## 유지한 것
- 전북은행 소상공인 지원 은행 톤, 파랑은 CTA·선택·브랜드에만, white card + 1px hairline + 낮은 radius, 그림자·그라데이션·glass·투명 버튼 금지, 고객 문구 완화 톤.

## 구현 메모
- 충돌하던 `.agree-*` 중복 CSS는 건드리지 않고, `<style>` 끝에 우선순위가 높은 **override 블록**으로 최종 의도를 고정(소스 순서 + 특이도로 승리). 직접 편집·유지보수에 안전.

## 다음 패스
- 직원콘솔 우선 Form/Input/Modal/DataTable 컴포넌트 세트 (QueueRow ↔ DataTable 분리, 직원=Modal·고객=BottomSheet).
