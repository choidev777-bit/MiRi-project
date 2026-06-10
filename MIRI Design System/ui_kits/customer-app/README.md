# MIRI Customer App — 가게 코치 (C0–C6)

Mobile click-through of the customer side: an in-app **store coach** embedded in the Jeonbuk Bank app. Calm, reassuring, evidence-backed.

**Run:** open `index.html`.

## Screens
- **C0 · Onboarding / consent** (`ScreenOnboard`) — what MIRI looks at, framed as trust; explicit "직원 검토 전 자동 실행 없음".
- **C1 · Signal home** (`ScreenSignal`) — greeting → status → SignalCards (safe + watch). The 시그널 tab.
- **C2 · Store flow** (`ScreenFlow`) — weekly card-sales bar chart + 살펴볼 점. The 대시보드 tab.
- **C4 · Support** (`ScreenSupport`) — 도움받을 수 있는 지원, every item routes to "상담으로 확인". The 금융 tab.
- **C5 · Consultation** (`ScreenConsult`) — pick a time; staff reviews before contact.
- **C6 · Consent** (`ScreenConsent`) — data scope toggles + 안심 안내. The 내정보 tab.

## Files
- `index.html` — React + Babel host, phone frame.
- `primitives.jsx` — `CBadge`, `CChip`, `CButton`, `CCard`, `CSignalCard` (token-styled mirrors of the canonical components).
- `screens.jsx` — the six screens + inline `WeekBars` chart.
- `app.jsx` — phone shell, 전북은행 top bar, 4 bottom tabs, routing.

## Tone reminders
Forbidden customer words (위험/부실/연체/경고…) never appear; internal risk is shown as "도움 필요 신호"/"상담으로 확인". One primary CTA per screen. Every AI card ends with source/consent chips.
