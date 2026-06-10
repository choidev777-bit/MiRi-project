Multi-line input for staff notes & **approval comments** (the CommentBox pattern). Optional live char count (turns risk-toned near the limit).

```jsx
<FormField label="검토 코멘트" hint="승인 기록에 남습니다">
  <Textarea value={c} onChange={e => setC(e.target.value)} maxLength={200} rows={3}
    placeholder="연락 사유·확인 사항을 적어주세요" />
</FormField>
```

In an approval flow, show this next to the evidence and the approve/hold actions — the comment is part of the record, never an afterthought.
