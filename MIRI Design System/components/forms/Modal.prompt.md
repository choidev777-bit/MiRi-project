Staff-console dialog for approval / review / edit. Bank-flat white card + soft float shadow (no glass/blur); scrim dims context. Esc + scrim-click close, focus enters on open, body scroll locks.

```jsx
<Modal open={open} onClose={close}
  title="행복분식 · 선제 연락 검토" description="외식업 · 전주 덕진 · 점수 64 (▲9)"
  footer={<>
    <Button variant="secondary" size="md" onClick={hold}>보류</Button>
    <Button variant="primary" size="md" onClick={approve}>승인 후 연락 진행</Button>
  </>}>
  {/* evidence list */}
  <FormField label="검토 코멘트"><Textarea ... /></FormField>
</Modal>
```

**Approval rule:** put the EVIDENCE and the comment field in the body, actions in `footer` — never an action without its reason on screen. `size`: sm/md/lg. Staff = Modal; the customer app uses a BottomSheet instead.
