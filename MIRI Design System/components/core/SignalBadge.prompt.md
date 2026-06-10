State badge that always shows a text label alongside its color — used on every signal card and staff queue row.

```jsx
<SignalBadge state="watch" audience="customer" />  {/* 살펴볼 점 */}
<SignalBadge state="risk" audience="staff" />      {/* 우선 개입 */}
```

`state`: safe / watch / caution / risk. `audience` also changes the **visual treatment**: customer renders a gentle outlined pill (soft store-coach UI); staff renders a clean dot+ring+label status indicator with no container (tidy in dense control-room tables). Customer copy is gentle (좋아요·살펴볼 점·이번 주 확인·도움 필요 신호); staff is operational (정상·관찰·주의·우선 개입). Never expose raw "risk" wording on customer screens — the component handles the softening for you.
