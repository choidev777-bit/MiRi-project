Base staff text field. White surface, hairline, low radius, calm 2px focus ring (risk-toned when `invalid`). Always wrap in `FormField` for the label/error/aria wiring.

```jsx
<FormField label="차주명" required>
  <TextInput value={v} onChange={e => setV(e.target.value)} placeholder="이름" />
</FormField>
```

Props: `invalid`, `disabled`, `iconLeft`, `rightSlot`, `size` (`md` 40 / `sm` 34). Don't roll your own bare `<input>` — use this so focus/invalid/disabled stay consistent.
