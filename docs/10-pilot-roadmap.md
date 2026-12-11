# 10 · Pilot rollout and roadmap

How Oviyam goes from a seeded build to twelve verified studios in and around Salem, and
what comes next.

## தமிழ்ச் சுருக்கம்

- முதல் கட்டம்: 12 சரிபார்க்கப்பட்ட ஸ்டுடியோக்கள், ஒரு டிசைனர், ஒரு பிரிண்ட் பார்ட்னர், ஒரு டெலிவரி பார்ட்னர்.
- இரண்டாம் கட்டம்: மேலும் ஸ்டுடியோக்கள், தமிழ் மொழி இடைமுகம், கட்டணம் மற்றும் விலைப்பட்டியல்.
- மூன்றாம் கட்டம்: பிற மாவட்டங்கள், மொபைல் ஆப், முன்னறிவிப்பு அமைப்புகள்.
- அளவீடுகள்: முன்பதிவு ஏற்பு விகிதம், ப்ரூஃப் காலம், திருத்தச் சுற்றுகள், முழுமையான ஆல்பங்கள்.

## Phase 0 — Ready the pilot (week 0)

| Task | Owner | Done when |
| --- | --- | --- |
| Deploy API + client on HTTPS with a first-party cookie | Engineering | Login works on the public origin |
| Create the real admin account; remove demo accounts | Engineering | Only staff logins exist |
| Add Cloudinary + Resend keys | Engineering | A proof upload and a proof-ready email both land |
| Give the 12 verified Salem studios real portfolios | Partnerships | Every studio has ≥ 6 photographs |
| Confirm the designer and print partner on one album | Operations | One album reaches printing end to end |

## Phase 1 — Twelve verified studios (weeks 1–4)

- Onboard studios in person: portfolio, packages, availability, and an album
  capability decision (design, print, both, or neither).
- Train each studio on the two rules: proof approval blocks printing, and receipt
  confirmation belongs to the customer.
- Run every album through the app, even when the print happens outside it; the
  journey record is the value.
- Weekly review: requests, accept rate, proof turnaround, revisions, delivered albums.

Exit criteria: 12 verified studios, 15 booking requests a week, 70% acceptance,
3 complete albums with receipt confirmed.

## Phase 2 — Tamil-first and money (weeks 5–10)

| Item | Why it is next | Shape |
| --- | --- | --- |
| Tamil interface toggle | The pilot's customers read Tamil; English is a barrier at the booking step | A locale provider with the same keys, Tamil labels for statuses and CTAs, Noto Sans Tamil already loaded |
| Payments and invoices | Studios currently chase advances on the phone | Razorpay/UPI collection at booking, commission invoice per completed job, GST fields on the studio profile |
| WhatsApp notifications | Email is checked weekly; WhatsApp is checked hourly | Template messages on request, acceptance, proof ready and delivery |
| Studio analytics | Studios want to know what converts | Views per profile, request-to-accept rate, average package value, repeat customers |
| Customer album sharing | Families want the album link | Read-only share link with a printable cover page |

## Phase 3 — Beyond Salem (months 3–6)

- **Districts:** Erode, Namakkal, Coimbatore with per-city discovery and partner coverage.
- **Studio operations:** staff seats per studio, calendar sync, advance tracking.
- **Album automation:** automatic photo selection from a studio gallery, designer
  workload balancing, printer SLA tracking with automatic escalation.
- **Learning:** customer reviews tied to confirmed deliveries; category-level price
  guidance for studios.
- **Mobile:** a thin Expo/React Native client for delivery partners first (the
  queue, proof upload and handover are the highest-frequency jobs off-desk).

## Metrics that decide the next phase

| Metric | Pilot target | Signal if missed |
| --- | --- | --- |
| Request → accepted | ≥ 70% | Studios are too slow; add response-time ranking |
| Proof turnaround | ≤ 4 working days | Designer capacity or brief quality |
| Revisions per album | ≤ 1.5 | Brief templates and proof guidance needed |
| Album completion (receipt confirmed) | ≥ 5 / month | Delivery and receipt nudges |
| Studio retention (active 30 days) | ≥ 80% | Onboarding is too heavy |
| Support contacts per album | ≤ 1 | Journey copy is not answering the question |

## Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Studios keep album work off-platform | The differentiator disappears | Make the journey the customer-facing value; commission only on platform albums |
| Designers are the bottleneck | Turnaround slips | Assign two designers early; queue ordered by due date, revisions first |
| Print quality complaints | Refund pressure | Quality-check stage with photo proof; partner on-time rate visible to admin |
| Delivery disputes | Receipt confirmation stalls | Handover photo, tracking code and failed-attempt record in the queue |
| Personal data in proofs | Privacy exposure | Private media by default, owner-scoped serving, no public proof URLs |
| Single-person operations key | Knowledge lock-in | This document pack, the seed script and the test suite are the handover |

## What "done" looks like

A Salem bride books a studio on Oviyam, follows her album through proof and revision,
gets a tracking code the day it ships, taps "Confirm album received", and the studio
sees a completed, settled job — with every step written down in the audit log.
