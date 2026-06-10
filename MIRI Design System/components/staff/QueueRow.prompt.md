A row in the staff attention queue (주목 차주 큐). Pairs the score with a mandatory "why look now" sentence and the HITL approval state.

```jsx
<QueueRow
  name="행복분식"
  segment="외식업 · 전주 덕진"
  state="caution"
  reason="6/14 자금 공백 예상, 리뷰 부정 키워드 2주 연속 증가"
  score={64}
  scoreDelta={9}
  assignee="김상담"
  approval="pending"
  lastContact="5/28"
  selected={id === sel}
  unread
  onClick={() => openDetail()}
/>
```

Never render numbers alone — the `reason` line is required. Default sort across rows is "악화 속도 + 자금 공백 임박순".

Accessible by default: rendered as `role="button"` with Tab focus, Enter/Space activation, a visible focus ring, `aria-pressed` for the selected state, and a composed `aria-label`. Extra states: `selected` (left rail + soft tint, never a pill), `unread` (leading marker), `disabled` (locked, non-interactive). Status uses dot + label (SignalBadge staff register) — no color-filled chips.
