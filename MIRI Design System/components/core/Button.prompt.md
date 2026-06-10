Primary action button for MIRI — use for the single most important action on a screen (상담 연결, 지원책 확인, 신청 시작, 직원 승인).

```jsx
<Button variant="primary" size="lg" fullWidth onClick={connect}>
  상담 연결하기
</Button>
```

Variants: `primary` (customer CTA blue), `strong` (JB trust navy-blue, dashboard headers), `secondary` (white + hairline, "나중에 보기"), `ghost` (text link action), `dashboard` (40px staff button). Sizes: `lg` 52px / `md` 40px / `sm` 32px. Pass `iconLeft` / `iconRight` for icons. One primary per screen — never use a danger style for customer risk flows.

States: default · hover (brightness) · pressed (scale) · focus-visible (2px keyboard ring) · `disabled` · `loading` (spinner + `aria-busy`, blocks clicks). Prefer a visible text label over icon-only; if icon-only is unavoidable, pass `aria-label`.
