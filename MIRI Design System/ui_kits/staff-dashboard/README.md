# MIRI Staff Dashboard — 관계금융 관제실 (E1–E6)

Desktop click-through of the employee side: an evidence-driven **relationship-banking control room**. Calm, dense, explainable, with a clear human-in-the-loop approval gate.

**Run:** open `index.html`. Click any queue row to open the detail + intervention panel.

## Surfaces (E1–E6 in one interactive view)
- **E1 · Overview** — KPI row (우선 개입, 승인 대기, 승인률, 안정화) + 주목 차주 큐.
- **E2 · Queue** (`queue.jsx`) — rows sorted by "악화 속도 + 자금 공백 임박순", each with a mandatory "왜 먼저 봐야 하는지" line, signal badge, score+delta, assignee, approval, last contact.
- **E3 · Borrower detail** (`detail.jsx`) — why-now, 근거 확인 drivers, evidence chips.
- **E4 · Evidence** — source / consent / updated chips expand the explainability of every judgement.
- **E5 · Intervention + approval** — AI draft → 문구 수정 (staff edit) → 승인 / 보류 → 선제 연락 보내기. Customer contact never auto-runs before approval.
- **E6 · Portfolio context** — top bar shows portfolio size + model-update time; sidebar nav scaffolds 상권 인사이트 / 리포트.

## Files
- `index.html` — React + Babel host.
- `primitives.jsx` — `SBadge`, `Approval`, `SChip`, `SButton`, `Kpi`.
- `data.jsx` — sample borrowers (honest, structured — no filler metrics).
- `queue.jsx` — `Queue` + `QRow`.
- `detail.jsx` — `DetailPanel` with the HITL intervention flow.
- `app.jsx` — navy sidebar, top bar, KPI grid, routing.

## Tone reminders
Staff register only here (관찰/주의/우선 개입/선제 연락). Internal "risk" classification is allowed but never leaks into customer-facing draft copy. The approval gate is always visible.
