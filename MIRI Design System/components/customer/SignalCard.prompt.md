Customer-facing recommendation card with MIRI's fixed structure — the heart of the 가게 코치 experience.

```jsx
<SignalCard
  state="watch"
  title="이번 주 저녁 주문이 조금 줄었어요"
  reasons={['지난주보다 저녁 6–9시 주문이 12% 적어요', '리뷰는 여전히 좋아요 (4.6점)']}
  evidence={[
    { kind: 'source', text: '카드매출, 배달정산, 리뷰 24건' },
    { kind: 'consent', text: '매출·리뷰 분석' },
  ]}
  ctaLabel="도움받을 수 있는 지원 보기"
  secondaryLabel="나중에"
/>
```

Structure is fixed: badge → one-line judgement → 2–3 reasons → evidence chips → CTA. Keep `title` short and reassuring; never expose raw risk wording.

States: `variant="compact"` (tighter, for signal tiles) · `empty` (calm "아직 살펴볼 신호가 없어요" placeholder) · `stale` + `staleNote` (quiet "업데이트 지연" note, never hidden) · `consentMissing` + `consentText` (soft consent ask replacing evidence, with a "동의하고 보기" CTA) · `approvalPending` (HITL note "신청 전 직원이 함께 확인"). The most-severe `state="risk"` still renders as a calm bank-blue "상담으로 확인", never a red alarm.
