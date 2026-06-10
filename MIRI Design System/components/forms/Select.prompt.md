Styled **native** `<select>` — full keyboard + screen-reader support, quiet chevron, same focus/invalid/disabled treatment as TextInput.

```jsx
<FormField label="업종" required>
  <Select value={biz} onChange={e => setBiz(e.target.value)} placeholder="선택"
    options={[{ value:'food', label:'외식업' }, { value:'retail', label:'소매업' }]} />
</FormField>
```

`options` accepts `{value,label}` or plain strings. `placeholder` renders a disabled first option. Prefer this over a custom dropdown for accessibility.
