# SignalDot — 사용 프롬프트

직원 콘솔의 밀도 높은 곳(고객 목록, 테이블 숫자 옆, 상세 헤더)에서 등급을 작게 표시할 때 쓴다.
배지(SignalBadge)보다 조용한 형태 — **신호등 원 + 라벨**.

```jsx
<SignalDot grade="D" />            // ● D 우선 케어
<SignalDot grade="C" label="주의" /> // ● 주의 (라벨 덮어쓰기)
<SignalDot state="risk" dotOnly />  // ● 점만 (자동 aria-label/title)
```

규칙:
- 목록 행·숫자 옆처럼 초밀집이면 `dotOnly` — 단, 같은 화면 어딘가에 라벨 있는 형태가 함께 있어야 한다.
- 색 단독 금지 — dotOnly여도 title/aria-label은 자동으로 붙는다.
- 등급 표기는 A 안정 · B 양호 · C 주의 · D 우선 케어 (고객 화면 노출 금지).
