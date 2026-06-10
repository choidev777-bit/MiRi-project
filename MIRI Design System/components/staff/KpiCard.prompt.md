Staff dashboard metric card — a number with a labeled change and a meta line. Never use fake filler metrics.

```jsx
<KpiCard label="이번 주 우선 개입" value="12" unit="건" delta="▲ 3" deltaTone="down" meta="전주 대비 · 자금 공백 임박" />
<KpiCard label="승인 대기" value="5" unit="건" accent />
```

`deltaTone`: up (safe green) / down (risk red) / neutral. `accent` fills the card navy for the one headline KPI. Keep `meta` honest — source or period, not decoration.
