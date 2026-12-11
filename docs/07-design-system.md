# 07 · Design system

The interface has one job: make a paper album feel inevitable on screen. Warm bone
paper, deep pine ink, a saffron accent that only appears where money or attention is
deserved, and a Tamil-capable serif for the studio names.

## தமிழ்ச் சுருக்கம்

- நிறங்கள்: சூடான காகித நிறப் பின்னணி, ஆழ்ந்த பைன் பச்சை எழுத்து, குங்குமப்பூ சிறப்பு வண்ணம்.
- எழுத்துருக்கள்: தலைப்புகளுக்கு Fraunces, உரைக்கு Manrope, தமிழுக்கு Noto Sans Tamil.
- கூறுகள்: `Panel`, `Button`, `Field`, `Stat`, `Badge`, `StageRail`, `Avatar`, `Toast` ஆகியவை ஒரே கோப்பில் உள்ளன.
- அனைத்துத் திரைகளும் மொபைலில் இருந்து டெஸ்க்டாப் வரை சரியாக இயங்கும்; விசைப்பலகை கவனம் தெளிவாகத் தெரியும்.

## Tokens

Defined once in `client/src/styles/app.css` with Tailwind v4 `@theme`, so every
utility (`bg-paper`, `text-ink-2`, `border-line-strong`) is generated from them.

| Token | Value | Use |
| --- | --- | --- |
| `paper` | `#F3F0E4` | Page background |
| `paper-deep` | `#E9E5D5` | Recessed bands, empty states |
| `surface` | `#FFFDF6` | Panels, cards, inputs |
| `ink` | `#173B2E` | Headings, primary text, primary buttons |
| `ink-2` | `#3F5D4E` | Body copy |
| `ink-3` | `#5C7063` | Labels, metadata |
| `line` | `#DDD9C7` | Hairline dividers |
| `line-strong` | `#C5C2AC` | Input borders, rails |
| `marigold` | `#E2931F` | Accent, ratings, the current stage |
| `marigold-deep` | `#955B09` | Accent text on paper, focus rings |
| `marigold-soft` | `#FBECCF` | Accent backgrounds and notes |
| `marigold-bright` | `#EFA32F` | Gold button hover |
| `temple` | `#A83C2B` | Errors, destructive actions |
| `temple-soft` | `#F8E5DF` | Error backgrounds and notes |
| `temple-deep` | `#933426` | Destructive button hover |
| `leaf` | `#36734C` | Verified, success, completed stages |
| `leaf-soft` | `#E3EFE3` | Success backgrounds |
| `sage` | `#E7ECE0` | Neutral chips, quiet highlights, avatars |
| `sage-deep` | `#DBE5D4` | Sage button hover |

Radius scale: `8px` (chips, inputs), `14px` (panels), `22px` (hero media). Shadows are
`quiet` (1px, for cards), `lift` (panels over media) and `dialog` (modal elevation) —
no generic `0 0 0 .1` blur shadow anywhere.

The `@theme` block is the only place a colour literal may appear. Components use
the generated utilities; the palette test fails the suite if a hex, `rgb()`, or
`bg/text-white`-style class appears anywhere else in `client/src`.

One exception: the HTML in `server/src/services/mail.ts` cannot read CSS variables,
so it repeats token hexes. The same test fails if an email colour is not in the
palette, and checks `index.html`'s `theme-color` against `paper`.

## Type

| Role | Face | Setting |
| --- | --- | --- |
| Display | Fraunces Variable | `letter-spacing: -0.015em`, optical sizing on, 34–64px on marketing pages |
| Body | Manrope Variable | 13–15px, line-height 1.6, feature `ss01` |
| Tamil | Noto Sans Tamil | Applied to Tamil strings and place names so `சேலம்` never falls back to a Latin face |
| Numbers | Manrope tabular | Money and counts align in tables |

One family for display, one for body — no third face, no italic accents inside a
headline, no all-caps labels for decoration. Micro-labels carry information
("verified", "due 23 Nov"), never ornament.

## Layout

- Public pages: 1120px max, generous white space, media bleeding to the panel edge.
- Workspaces: persistent left rail (240px) on desktop, horizontal scroll tabs on
  mobile; content column 960px; one panel per job, not a grid of equal cards.
- Album detail: a two-column split — the journey rail and proofs on the left, order
  details and the two rules on the right. On mobile the rail becomes a vertical
  timeline above the details.
- Tables (admin) use hairline rules and a sticky header; row actions stay at the right
  edge and never wrap into the numbers.

## Workspace patterns

- **Account profile** (`/profile`): identity first, then a read-only role summary —
  workload for designers, delivery pipeline for partners — then the editable name and
  phone form. Email is read-only because it is the sign-in identity.
- **Filters** use `FilterChips`: counted pills with the active option drawn in ink and
  inactive options on a line border. Filters are client-side views, never mutations.
- **Due badges** use `DueBadge`: temple for overdue, marigold for due today or within
  three days, quiet paper for later dates. The label always states the fact; colour
  only reinforces it.
- **Customer rail**: from `lg` up, the customer menu is a left rail; below that the
  same four links collapse into the header's compact row. Staff keep the headers and
  their workspace sidebar.

## Components

`client/src/components/ui.tsx` — primitives:
`Button`, `ButtonLink`, `Field`, `Input`, `Textarea`, `Select`, `Panel`, `Pill`,
`SectionHeading`, `Avatar`, `Skeleton`, `EmptyState`, `FilterChips`, `Spinner`,
`Dialog`, `Tabs` (`TabsRoot`/`TabsList`/`Tab`/`TabPanel`), `ToastProvider`/`useToast`.

`client/src/components/domain.tsx` — product components:
`DueBadge`, `StatusPill`, `BookingSteps`, `StageTracker`, `PhotoFrame`,
`PhotographerCard`, `Kpi`, `UploadButton`, `ProofGallery`, `NotificationBell`.

Rules: a component takes data, not callbacks that rebuild presentation; a stage pill
always reads its label from `ALBUM_STAGE_LABELS`; money always renders through `Money`
so `₹8,000` is consistent everywhere.

## Motion

- Route changes fade the page body up 8px over 340ms; the header and rail stay put.
- One entrance: `rise` (14px, 620ms) for hero content; discovery and location cards
  stagger in at 45ms intervals (capped at 260ms).
- Menus and dialogs use `fade` / `menu` (180–260ms); toasts reuse `menu`.
- Only discovery and location cards lift on hover (3px, `shadow-lift`); no
  scroll-triggered animation chains.
- `prefers-reduced-motion` collapses durations and animation delays, so staggered
  cards appear immediately rather than waiting out their delay.

## Accessibility

- Focus ring: 2px `marigold-deep` with 2px offset on every interactive element.
- Contrast: ink on paper ≈ 10.8:1, ink-2 on paper ≈ 6.4:1, ink-3 on paper ≈ 4.7:1, marigold-deep on paper ≈ 4.9:1; ink on accent ≈ 5:1, white on leaf/temple ≈ 5.7:1/6.3:1.
- Radix primitives supply roles, focus traps and escape handling for dialogs/menus.
- Status changes announce through an `aria-live` toast region; stage rails are lists
  with the current stage marked `aria-current="step"`.
- Forms use real `<label for>` via `Field`, and errors are tied to the input with
  `aria-describedby`.

## Copy voice

Plain verbs, sentence case, no exclamation marks. The interface names what the person
is doing, not what the system is doing: "Approve the proof", "Send to printing",
"Mark delivered". Empties invite an action ("No proof has been shared yet. Upload the
spreads, then share them for review."). Errors state the fact and the fix ("Choose an
uploaded photograph before attaching delivery proof.").
