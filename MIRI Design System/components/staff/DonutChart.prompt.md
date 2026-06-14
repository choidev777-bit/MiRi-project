# DonutChart — 사용 프롬프트

등급/구성 분포 도넛. **가운데 큰 숫자 + 그 아래 작은 라벨** — 범례는 도넛 안에 넣지 않고 밖에서 행으로(SignalDot + 숫자).

```jsx
<DonutChart size={140} centerValue={90} centerLabel="담당 차주"
  segments={[{ value: 40, tone: 'safe' }, { value: 29, tone: 'watch' }, { value: 16, tone: 'caution' }, { value: 5, tone: 'risk' }]} />
```

규칙: 지름 120–170px(작으면 가운데 숫자가 답답해짐) · 틴트 아님 — 신호색 순색 채움은 차트라서 허용.
