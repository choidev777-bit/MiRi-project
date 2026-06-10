---
name: miri-design
description: Use this skill to generate well-branded interfaces and assets for MIRI Relationship Banking AI (전북은행/JB금융그룹 관계금융 AI), either for production or throwaway prototypes/mocks/etc. Contains essential design guidelines, colors, type, fonts, assets, and UI kit components for prototyping the customer 가게 코치 app and the staff 관계금융 관제실 dashboard.
user-invocable: true
---

Read the `readme.md` file within this skill first — it is the top-level design language (colors, type, spacing, tone, do/don'ts). Then explore the other available files:

- `styles.css` + `tokens/` — design tokens and Pretendard fonts. Link `styles.css` and use the CSS custom properties.
- `components/` — reusable primitives (Button, SignalBadge, EvidenceChip, SignalCard, KpiCard, QueueRow, ApprovalStatus) with `.d.ts` prop contracts and `.prompt.md` usage notes.
- `ui_kits/customer-app/` — mobile 가게 코치 click-through (C0–C6).
- `ui_kits/staff-dashboard/` — desktop 관계금융 관제실 (E1–E6).
- `assets/` — MIRI wordmark + mark.

If creating visual artifacts (slides, mocks, throwaway prototypes), copy the assets out and create static HTML files for the user to view, using the token system and the two voices. If working on production code, copy assets and read the rules here to become an expert in designing with this brand.

Non-negotiable brand rules:
- **은행 안의 AI, AI처럼 튀는 은행이 아님** — calm, trustworthy financial UX, never flashy SaaS/AI.
- **Customer (가게 코치):** reassuring 해요체 tone; never use 위험/부실/연체/경고/회수/한도 축소/대출 거절/신용등급 하락/위험 차주; soften risk to "도움 필요 신호"/"상담으로 확인".
- **Staff (관계금융 관제실):** calm operational tone (관찰/주의/우선 개입/선제 연락/근거 확인); every row has a "왜 먼저 봐야 하는지" reason.
- AI judgements always show source, consent scope, and staff-approval state. AI never auto-contacts or auto-decides before staff approval.
- Color badges always carry a text label. No glassmorphism, rainbow gradients, emoji, or generic SaaS card-dumps.

If the user invokes this skill without other guidance, ask what they want to build (customer app? staff dashboard? deck?), ask a few focused questions, then act as an expert designer who outputs HTML artifacts or production code, depending on the need.
