Customer-app **bottom sheet** — the mobile counterpart to the staff `Modal`. Use it to show "신호 자세히 / 동의 범위 / 상담 신청 확인" without leaving the screen (keep context). Bank-calm: white surface, soft top radius, drag handle, quiet scrim — no glass/heavy shadow.

```jsx
<BottomSheet open={open} onClose={close}
  title="이번 주 살펴볼 점"
  description="연결된 데이터를 기준으로 살펴봤어요">
  {/* reasons + EvidenceChips */}
  <BottomSheet.note>신청 전 전북은행 직원이 함께 확인해 드려요.</BottomSheet.note>
  {/* footer holds the single primary action */}
</BottomSheet>
```

Rules:
- **Staff = Modal, customer = BottomSheet.** Don't put a centered modal in the customer app.
- One **primary** action in `footer`; secondary stays a text link. Risk flows route to "상담으로 같이 확인" — never a danger button.
- Drag the handle down, tap the scrim, or press Esc to close; focus enters on open and body scroll locks.
- Repeat trust metadata (출처·동의 범위·업데이트) with `EvidenceChip` inside the body, just like a SignalCard.
