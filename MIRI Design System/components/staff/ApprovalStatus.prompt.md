HITL status indicator for staff screens — shows where an intervention sits between AI draft and approved customer contact.

```jsx
{/* default = plain dot + label (control-room rule: no pill in dense rows) */}
<ApprovalStatus status="pending" assignee="김상담" />
{/* outline = thin SQUARED tag for emphasis in the approval panel */}
<ApprovalStatus status="approved" variant="outline" />
```

`status`: draft (초안) / pending (승인 대기) / needs-review (검토 필요) / approved (승인 완료) / rejected (반려) / auto-blocked (자동 차단) / held (보류) / sent (연락 완료).

`variant`: `plain` (default — bare dot + label, for queue rows) / `outline` (thin 1px squared outline, radius-sm — NOT a pill). Never render this as a color-filled pill on the staff console; the approval gate is a core trust signal but reads quiet.
