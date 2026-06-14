# MIRI Relationship Banking AI — Design System

> **은행 안의 AI, AI처럼 튀는 은행이 아님.**
> MIRI looks, to a small-business owner inside the Jeonbuk Bank app, like a calm in-app **store coach** (가게 코치); and to a bank employee, like an evidence-driven **relationship-banking control room** (관계금융 관제실) for JB Financial Group. AI judgements always appear with their source, consent scope, and staff-approval state.

This is the **top-level source of truth** for building MIRI screens, decks, and prototypes. The **confirmed, implemented token values live in `tokens/*.css`** — that is the single source of truth. The original machine-readable brief at `uploads/miri_design.md` is now **legacy** (an earlier draft with looser values); where it disagrees with `tokens/*.css`, the tokens win.

### Confirmed values (source of truth = `tokens/*.css`)

| Decision | Confirmed value | Was (legacy brief) |
|---|---|---|
| Customer app ground | `#FFFFFF` (white) | `#F4F6FA` warm-cool |
| Staff console ground | `#F1F2F4` (back-office gray) | `#F3F5F8` |
| Customer card radius | `12px` (`--radius-xl`) | `20px` |
| Customer CTA radius | `10px` (`--radius-lg`) | `16px` |
| Staff card / panel radius | `8px` (`--radius-md`) | `16px` |
| Signal: watch / caution | `#ECA400` / `#F4731E` | `#B77900` / `#D85F00` |
| Numerics | Pretendard + `tabular-nums` | (earlier: SF Pro) |

If you need to change a value, change it in `tokens/*.css` first, then reconcile this README and the demos.

---

## Sources given

- `uploads/miri_design.md` — the **original brief** (legacy). Useful for rationale and copy guidance, but its token values (warm `#F4F6FA` ground, 8/12/16/20 radius, muted signal hues) are **superseded** by `tokens/*.css`. Do not lift values from it.
- The spec references an external companion guide at `07 Outputs/MIRI/design-system/README.md` (captures + rationale) — **not provided to this project**. If you have it, treat it as supplementary; this design system stands on its own.
- No codebase or Figma was attached. There are no real Jeonbuk Bank / JB Financial assets here by design — the brief explicitly says to *borrow the color, density and trust feel only*, never to copy their UI.

---

## What's in this system (index / manifest)

| Path | What it is |
|---|---|
| `styles.css` | Entry point — `@import` manifest only. Consumers link this. |
| `tokens/colors.css` | Brand blues, surfaces, text, hairlines, 4-state signal palette + semantic aliases. |
| `tokens/typography.css` | Pretendard scale, numeric/KPI families, `.miri-*` utility classes. |
| `tokens/spacing.css` | Spacing, radius, elevation, layout sizes. |
| `tokens/interaction.css` | Focus ring + `.miri-focusable` utility, reduced-motion, loading spinner, sr-only helper. |
| `tokens/fonts.css` | Pretendard `@font-face` (jsDelivr CDN). |
| `guidelines/*.card.html` | Foundation specimen cards (Colors, Type, Spacing, Brand) + `channel-matrix` (Channels: channel UX standard & review checklists) + **Patterns**: `pattern-compose` (잠긴 화면 구조를 실제 컴포넌트로 조립) · `pattern-dosdonts` (도·돈트 — 라벨·고객 risk·점수·CTA). |
| `components/core/` | `Button`, `SignalBadge`, `EvidenceChip`. |
| `components/customer/` | `SignalCard` — fixed customer recommendation card. |
| `components/staff/` | `KpiCard`, `QueueRow`, `ApprovalStatus`, `SignalDot`, `Delta`, `StepFlow`, `DonutChart`, `TrendLine`, `RegionMap`. |
| `components/forms/` | `FormField`, `TextInput`, `Select`, `SearchInput`, `Textarea`, `Modal`, `DataTable` — staff-console form & table primitives. |
| `ui_kits/customer-app/` | Mobile 가게 코치 click-through (C0–C6). |
| `ui_kits/staff-dashboard/` | Desktop 관계금융 관제실 (E1–E6). |
| `assets/` | MIRI wordmark + mark (SVG). |
| `SKILL.md` | Agent-Skill front-matter for download into Claude Code. |

**Components:** Button · SignalBadge · EvidenceChip · SignalCard · KpiCard · QueueRow · ApprovalStatus · SignalDot · Delta · StepFlow · DonutChart · TrendLine · RegionMap · FormField · TextInput · Select · SearchInput · Textarea · Modal · DataTable.
**UI kits:** customer-app (mobile) · staff-dashboard (desktop — E1–E6, **legacy reference**; 살아있는 표준은 `MIRI 직원 데모.html`).

### Staff console v2 rules (2026-06-10 — 직원 데모에서 확정)
상세 스펙시먼: `guidelines/staff-console-rules.card.html` (DS 탭 → Staff Dashboard). 요약:

1. **틴트 배경 금지(시스템 전체)** — 고객앱·직원 콘솔 모두, 칩·배지·안내 상자·아이콘 뒤에 옅은 색 면을 깔지 않는다. 상태는 점+라벨, 강조는 외곽선, **선택은 파랑 레일 + 1px 링**(틴트 아님). 신호 `-bg` 틴트는 **차트 채움·진행 막대 전용**.
2. **테두리 역할 분리** — 강조·선택·핵심 영역은 항상 파랑(`--miri-border-emphasis`); 신호색 테두리는 상태 표현에만.
3. **A–D 등급 공식화** — A 안정 · B 양호 · C 주의 · D 우선 케어 = safe/watch/caution/risk의 별칭 토큰(`--miri-grade-*`). 밀집 영역 표기는 `SignalDot`(신호등 원), 고객 화면 노출 금지.
4. **변화량은 항상 색** — ▲▼ 숫자는 `Delta` (악화 빨강 · 개선 초록 · 0은 회색).
5. **단계 바는 `StepFlow`** — 최상단 중앙 sticky, 상태는 진행중/대기 둘뿐(초록 완료 없음).
6. **볼드 절제** — 이름·핵심 숫자만 700+; 사유 태그는 배경 없는 색 텍스트(600).
7. **차트 규약** — 도넛은 가운데 숫자+라벨(지름 120–170px); 추이 차트는 Y축 숫자 없이 기준선(D·C 점선)만, X축은 월 단위, **높이는 너비의 40% 이상**(≈2.2:1, 기본 340×150) — 납작하면 변화가 안 보인다; 지역 지도는 320×300, 해당 없는 구역 dim + 지역명은 호버 툴팁. 구현체: `DonutChart` · `TrendLine` · `RegionMap`(경계 데이터 `region-maps.js`).
8. **예시 데이터 규약** — 주 타겟 외식업 소상공인(상호는 음식점만) · 담당 ≈90곳 · 고객 문의는 은행 업무 말투(상환 유예·수수료·대환) · 상담 메모는 날짜+합의+후속 약속 형식.

### Component state matrix (P1)
Each interactive component ships explicit states — design and review against these, not just the happy path:

| Component | States |
|---|---|
| `Button` | default · hover · pressed · focus-visible · disabled · `loading` |
| `SignalDot` | grade A/B/C/D (= safe/watch/caution/risk) × 라벨/`dotOnly`(자동 aria-label) |
| `Delta` | ▲ 악화(red) · ▼ 개선(green) · ± 0(회색); `goodWhenUp`으로 반전 |
| `StepFlow` | 단계별 진행중(파랑)/대기(회색) 2상태 · sticky |
| `DonutChart` / `TrendLine` / `RegionMap` | 관제실 차트 규약 구현체 — 비율·축·호버 규칙 내장 |
| `SignalBadge` | safe / watch / caution / risk × audience (customer outlined-pill vs staff dot+label); customer `risk` reframes to bank-blue "상담으로 확인" |
| `SignalCard` | default · `compact` · `empty` · `stale` · `consentMissing` · `approvalPending` |
| `QueueRow` | default · hover · `selected` (rail+tint) · focus · `unread` · `disabled` |
| `ApprovalStatus` | draft · pending · needs-review · approved · rejected · auto-blocked · held · sent — `variant` plain (dot+label) / outline (squared) |
| `TextInput` / `Select` / `Textarea` | default · focus (ring) · invalid (risk) · disabled; `Textarea` adds char count |
| `SearchInput` | with leading glyph · clear button · Enter submit · Esc clear |
| `FormField` | label · required · hint · helper · error (dot + text) · disabled — auto-wires aria |
| `Modal` | open/close · Esc · scrim-click · focus-in · scroll-lock; sizes sm/md/lg |
| `DataTable` | default · `loading` (skeleton) · `empty` · `error` (+retry) · `stale` (banner); sort · select (rail+tint) · row focus |

### Staff console — forms & tables (rules)
- **Inputs always live in a `FormField`** — label, required mark, helper/error are not optional chrome; error is a dot + text (never color alone) and wired via aria.
- **States are mandatory:** every field ships default / focus / invalid / disabled; every table ships loading / empty / error / stale, not just the happy path.
- **Keyboard first:** native `<select>` and checkboxes, Enter/Esc on search, Enter on focusable rows, visible focus ring everywhere.
- **Status stays dot + label** in tables — never a pill; selection is a left rail + tint (shared with QueueRow).
- **Approval = evidence + comment together:** a `Modal` review shows the EVIDENCE and a `Textarea` comment in the body, approve/hold in the footer — no action without its reason on screen, nothing auto-sends before approval.
- **QueueRow vs DataTable:** QueueRow = the triage "why look now" queue; DataTable = managing / browsing / comparing / history. They share selection · focus · dot+label, but don't merge them.
- **Density without crowding:** 40px controls, 8px radius, tabular-nums on numeric columns, hairlines over fills.
- **Modal is staff-only;** the customer app uses a BottomSheet (next pass).

---

## CONTENT FUNDAMENTALS — how MIRI writes

MIRI speaks in **two registers from one personality**. Korean, polite, plain. No hype, no fear.

### Customer voice — 가게 코치 (the store coach)
- **Tone:** reassuring, on the owner's side. "도와드릴 게 있어요," never "당신은 위험합니다."
- **Person:** addresses the owner as **사장님**; MIRI refers to itself by name, not "I/AI." Verbs end in soft `-요` (해요체): "살펴봤어요", "알려드릴게요".
- **Sentences are short and broken up.** One idea per line. Numbers are contextualized ("지난주보다 12% 적어요"), never dumped raw.
- **Forbidden words on customer screens:** 위험, 부실, 연체, 경고, 회수, 한도 축소, 대출 거절, 신용등급 하락, 위험 차주.
- **Softened replacements:** risk → "도움 필요 신호" / "상담으로 확인"; warning → "살펴볼 점"; this-week → "이번 주 확인"; support → "도움받을 수 있는 지원"; the business → "가게 흐름".
- **Examples:**
  - "이번 주 가게 흐름이 대체로 안정적이에요"
  - "저녁 시간 주문이 조금 줄었어요. 같이 확인해 볼까요?"
  - "신청 전 전북은행 직원이 함께 확인해 드려요."

### Staff voice — 관계금융 관제실 (the control room)
- **Tone:** calm, operational, evidence-first. Reads like a banker's working note, not an alarm.
- **Vocabulary:** 관찰 · 주의 · 우선 개입 · 선제 연락 · 근거 확인 · 승인 대기 · 자금 공백. Internal "risk" classification is allowed here, never in customer-facing copy.
- **Every row earns its place with a "왜 먼저 봐야 하는지" one-liner** — reasons, not bare scores: "6/14 자금 공백 예상, 리뷰 부정 키워드 2주 연속 증가".
- **The approval gate is stated plainly:** "직원 검토 전 자동 실행 없음", "고객 연락은 승인 전 자동 실행되지 않습니다."

### Shared rules
- Color badges **always** carry a text label.
- Risk scores **always** pair with a change amount + reason.
- Consent and data usage are surfaced as **trust features**, not hidden fine print.
- No emoji. No exclamation-heavy marketing. Unicode glyphs (◇ ✓ ✦ ↻) stand in for small inline icons, kept monochrome and quiet.

---

## VISUAL FOUNDATIONS

### Color
- **Brand blues** carry meaning by context: `primary #1769E0` (customer CTA / active), `primary-strong #0A31A8` (JB trust — dashboard headers, emphasis, accent KPI), `primary-bank #005EB0` (bank chrome / official), `primary-action #118CCF` (links, small desktop buttons), `accent-sky #00B2FF` (chart selection only).
- **Surfaces** set the register: `surface-warm #FFFFFF` grounds the *customer* mobile app (white; sections separated by hairlines + hierarchy, never colored panels); `surface-cool #F1F2F4` grounds the *staff* dashboard (back-office gray) and fills source/consent chips; `dashboard-navy #17233C` is the staff sidebar/chrome; white cards sit on both.
- **Signal palette** is a deliberate, low-saturation 4-step (safe/watch/caution/risk), each with `-bg` / `-text` / base. It is an **assistive** layer — never the only signal, never a full-bleed red alarm on customer screens.
- **Imagery vibe:** there is essentially no photography. The mood is made from blue + cool-neutral surfaces and generous whitespace. Cool, clean, institutional-but-kind. No gradients beyond flat fills.

### Type
- **Pretendard** for everything Korean/Latin (variable weight 45–920). Fallback: `-apple-system, BlinkMacSystemFont, 'Noto Sans KR', 'Segoe UI', sans-serif`.
- Display/H1/H2 are **700 with tight negative tracking** (-0.02 → -0.01em) — confident, never shouty.
- Body sits at 16/24 with slightly negative tracking; staff tables at 14/21.
- **Numbers** (money, scores, KPIs) use **Pretendard** like the rest of the UI, always with `tabular-nums` so digits align in tables and KPI rows. (Earlier drafts preferred SF Pro Display; the system is now unified on Pretendard for consistent cross-platform rendering.)

### Spacing & layout
- Scale: 4 / 8 / 16 / 24 / 32 / 48.
- **Customer mobile:** 20px page padding, 16px card gap, ≥52px CTA, 4 bottom tabs (시그널 · 대시보드 · 금융 · 내정보). First glance flows **status → reason → next action**.
- **Staff desktop:** 240px navy sidebar, content max ~1440px, 24px card gap, 56–64px table rows, 360–420px detail panel. Default sort = "악화 속도 + 자금 공백 임박순".

### Shape & radius
- Customer cards **12px** (xl), customer CTA **10px** (lg) — softer, friendlier.
- Staff cards/panels **8px** (md); desktop buttons/filters **6–8px** — tidier, denser.
- Badges/chips are full **pill**. Tables/panels are intentionally *not* very round.
- Rule of thumb: **"친절하지만 은행답게"** — customer softer, staff crisper.

### Focus & accessibility (`tokens/interaction.css`)
- **Visible focus** on everything interactive: add `class="miri-focusable"` (or `miri-focusable--inset` for dense rows) — keyboard focus shows a 2px `--focus-ring` (primary blue), mouse clicks stay quiet.
- **Clickable rows are real buttons**: `role="button"`, `tabIndex=0`, Enter/Space handlers, `aria-pressed` for selection, a composed `aria-label`. `QueueRow` ships this by default.
- **Color is never the only signal**: every signal/approval dot pairs with a text label (`aria-hidden` on the dot).
- **Reduced motion** is honoured (`prefers-reduced-motion` kills the entrance rise and the button spinner).

### Surface rules — Customer app vs Employee console
The two products share tokens but **must not share layout aesthetics**. Keep them distinct:

**Customer app (전북은행 소상공인 지원 — mobile)**
- White ground (`--surface-warm: #FFFFFF`); sections separated by hairlines + hierarchy, **never colored panels**.
- Flat cards, `radius 10–14`, no shadow; tight padding (16–18px) and gaps (12–16px).
- Home is a **summary dashboard**, not a stack of long cards: compact signal card + 3 signal tiles + one strong CTA above the fold.
- **One** strong blue filled CTA per screen; everything else is `secondary`/`text`. No floating chatbot button.
- Small consent **pill** badges (동의됨/선택) are allowed here.
- Copy is signal-led: *무엇이 변했는지 · 왜 중요한지 · 지금 할 수 있는 행동*. No long paragraphs on summary screens.

**Employee console (관계금융 관제실 — desktop)**
- **Light-gray work surface** (`#F1F2F4`) carrying **white** list/detail cards — the JB-group console look.
- Table/list-first, denser; left = 차주 list, right = detail/approval card.
- High-contrast type: primary work text `#111827` / `#1F2937`, meta no lighter than `#6B7280`.
- **Signal/risk status is `dot + label`** — never a pill, halo, or color-filled chip. The HITL **approval** state may use a thin *squared* outline (`ApprovalStatus variant="outline"`, radius-sm) for emphasis in the detail panel, but defaults to a bare dot + label in queue rows.
- **Selection** is a left rail + pale-blue tint on the row, not a pill.
- Blue is reserved for active tab, selected row, and the main approval CTA. Signal colors stay small.


- **Flat-first.** Cards are white + a 1px hairline, **no shadow** (`--shadow-card`/`--shadow-panel` resolve to `none`). Separation comes from borders, spacing, and type hierarchy — like a real bank app, not a floating-SaaS stack. `--shadow-float` is reserved for modals / bottom sheets / detail overlays only; `--shadow-action` is `none` (CTAs are color-led, not raised).
- **No glassmorphism, no warm background washes.** The customer app ground is white (`--surface-warm: #FFFFFF`); risk is never communicated by heavy shadow or motion.

### Borders & lines
- 1px `hairline #E5E5E5` everywhere — card edges, table dividers, section rules. `hairline-strong #D4D9E0` for inputs / secondary button outlines.

### Motion
- Minimal and functional. 120–160ms ease on hover/press; the detail panel uses a soft float shadow rather than a bouncy slide. **No infinite/decorative loops.** Nothing animates to create urgency.

### Hover / press states
- Hover: subtle background tint (`surface-cool` on rows) or `brightness(0.94–0.96)` on filled buttons. Links/ghost shift to `primary-action`.
- Press: a small `scale(0.985)` on primary buttons; filled buttons darken slightly. **Selection uses a 2–3px `primary` left rail + 1px primary ring — no tint fill** (2026-06-10).

### Transparency & blur
- Used sparingly: only inside the navy sidebar (`rgba(255,255,255,0.05–0.22)` for nav-active and the trust note). No backdrop blur anywhere.

---

## ICONOGRAPHY

MIRI is deliberately **icon-light**. There is no proprietary icon font and no decorative illustration set.

- **Brand marks:** `assets/miri-wordmark.svg` and `assets/miri-mark.svg` — a blue rounded square with a concentric "watchful dot" (the coach/observer motif). Recreated in CSS in-app so they scale with the layout.
- **Inline glyphs:** small quiet Unicode characters stand in for icons — `◇` source, `✓` consent, `✦` AI/근거, `↻` updated, `◎ ◧ ₩ ◔ ▤` for nav/tabs. Monochrome, low-emphasis, paired with text labels.
- **No emoji**, ever. No multicolor icon sets, no line-icon zoo.
- **If you need a richer icon set:** substitute a calm, single-weight outline set (e.g. **Lucide**, 1.5–2px stroke) from CDN and keep it monochrome in `ink-soft`/`primary-action`. Flag the substitution — it is not part of the original spec.

---

## CHANNEL STANDARDS

MIRI is not just a UI kit — it carries **per-channel UX judgement**. Full matrix (purpose · user state · density · tone · CTA rules · signal expression · forbidden patterns · review questions) and the Claude-Design review checklists live in **`guidelines/channel-matrix.card.html`** (Design System tab → *Channels*). The deeper customer-app design language (brand principles · token rules · 5-state system · copy do/don't · forbidden patterns · a Claude-Design **review rubric** with re-prompt examples · per-screen mapping for C1–C4·empty·error·상담) lives in **`guidelines/customer-design-language.card.html`** (also *Channels*) — use it to grade a generated customer screen and write the fix prompt. The non-negotiables:

**Five channels** — each has its own density and tone; never mix them:
1. **고객앱** (가게 코치 · mobile) — low density, 해요체, 1 strong CTA. Ground white.
2. **직원콘솔** (관계금융 관제실 · desktop) — high density, evidence-first, dot+label. Ground `#F1F2F4`.
3. **상담/콜센터** (상담원 · desktop) — left context / right script; two tones (staff note + softened read-aloud copy).
4. **알림** (문자/카카오/푸시/인앱) — minimal: 1 line + 1 deep-linked action; text only, no color badges; customer tone.
5. **관리자/리포트** (운영·감독) — very high density, neutral/quantitative, chart + number summary, every metric defined.

**Two locked screen structures** (do not improvise the order):
- **Customer:** `STATUS → REASON → NEXT ACTION` — one-line status (softened) → 2–3 plain reasons + source/consent → one primary action + HITL note. One screen, one decision, top-down.
- **Staff:** `PRIORITY QUEUE → EVIDENCE → APPROVAL/ACTION` — sorted queue with a "why look now" line + dot+label + score(Δ) → drivers/source/consent on select → draft → review → approve → contact. **No action without evidence.**

When reviewing a generated screen: classify the channel first, check it against that channel's column + the two structures, then run the matching checklist in the card.

---

## Do / Don't (carried from the spec)

**Do** — write customer copy in a "도와드릴 게 있어요" tone · translate internal `risk` to "도움 필요 신호"/"상담으로 확인" · show evidence, source, explainability and the approval gate on staff screens · pair every color badge with text · attach change + reason to every score · surface consent as trust · tie everything back to "AI로 관계금융을 규모화한다".

**Don't** — never show customers "부실 위험 고객 / 회수 위험 / 한도 축소 / 대출 거절 / 신용등급 하락 / 위험 차주" · never imply AI auto-contacts or auto-decides before staff approval · no full-screen red alarms on customer side · no meaningless fake metrics · don't clone Jeonbuk/JB UI · no glassmorphism, rainbow gradients, emoji spam, or generic SaaS card-dumps.

---

## Using the components

In a `@dsCard` HTML file, load the compiled bundle and read components off the namespace:

```html
<link rel="stylesheet" href="../../styles.css" />
<script src="https://unpkg.com/react@18.3.1/umd/react.development.js" integrity="sha384-hD6/rw4ppMLGNu3tX5cjIb+uRZ7UkRJ6BPkLpg4hAu/6onKUg4lLsHAs9EBPT82L" crossorigin="anonymous"></script>
<script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.development.js" integrity="sha384-u6aeetuaXnQ38mYT8rp6sbXaQe3NL9t+IBXmnYxwkUI2Hw4bsp2Wvmx4yRQF1uAm" crossorigin="anonymous"></script>
<script src="https://unpkg.com/@babel/standalone@7.29.0/babel.min.js" integrity="sha384-m08KidiNqLdpJqLq95G/LEi8Qvjl/xUYll3QILypMoQ65QorJ9Lvtp2RXYGBFj1y" crossorigin="anonymous"></script>
<script src="../../_ds_bundle.js"></script>
<script type="text/babel">
  const { Button, SignalCard, QueueRow } = window.MIRIDesignSystem_eb0ed5;
  // …render
</script>
```

> The UI kits in `ui_kits/` are authored **standalone** (token-styled inline primitives) so they run anywhere — including when exported as artifacts. The reusable, contract-backed primitives live in `components/`.
