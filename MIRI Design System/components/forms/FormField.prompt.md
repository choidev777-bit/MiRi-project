Labelled wrapper for staff-console inputs — owns the label, required mark, hint, and helper/error line, and auto-wires `id` / `aria-invalid` / `aria-describedby` / `disabled` onto its child input.

```jsx
<FormField label="차주명" required helper="등록된 사업자명과 동일하게">
  <TextInput value={name} onChange={e => setName(e.target.value)} />
</FormField>
<FormField label="연락처" error="숫자 11자리를 입력해 주세요">
  <TextInput value={tel} onChange={...} />
</FormField>
```

One input per field. Error switches the field to the invalid tone (dot + text — never color alone). Pass `hint` for a right-aligned "선택"/"자동 배정" label.
