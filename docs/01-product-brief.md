# 01 · Product brief

Oviyam is photography discovery, booking and album fulfilment for Salem and the
nearby districts, built for a Tamil-speaking market that still runs most wedding
photography on WhatsApp voice notes and printed proofs.

## தமிழ்ச் சுருக்கம்

- ஓவியம் என்பது சேலம் மற்றும் அருகிலுள்ள மாவட்டங்களுக்கான புகைப்படக் கலைஞர் தேடல், முன்பதிவு மற்றும் ஆல்பம் சேவை.
- ஒரு இடத்தில் முன்பதிவு, ஆல்பம் முன்னேற்றம், டெலிவரி மற்றும் ரசீது உறுதி ஆகிய அனைத்தையும் பார்க்கலாம்.
- ஒவ்வொரு ஸ்டுடியோவும் நிர்வாகியால் சரிபார்க்கப்பட்ட பிறகே பொதுமக்களுக்குக் காட்டப்படும்.
- வாடிக்கையாளர் ஆல்பம் ப்ரூஃபை அங்கீகரிக்கும் வரை அச்சு தொடங்காது; "டெலிவரி" என்பதும் "ரசீது உறுதி" என்பதும் தனித்தனி நிலைகள்.

## The problem

1. **Discovery is word of mouth.** Couples ask relatives for a studio, then judge
   work from compressed WhatsApp forwards. Prices are quoted differently per caller.
2. **The booking is a chat thread.** Dates, advance payments and the shot list live
   in three places, and nobody can tell who agreed to what.
3. **The album disappears for weeks.** After the shoot, a customer hands over a photo
   selection and then waits with no visibility. Prints come back wrong, and nobody
   can prove what was approved.
4. **Studios lose money on album logistics.** Coordination with a designer and a
   printer happens on phone calls; a single missed proof review delays delivery.

## Who it is for

| Person | What they need | What Oviyam gives them |
| --- | --- | --- |
| Customer | Choose a studio they trust, book a date, see the album move | Verified discovery, one booking record, a live album journey with approve/revision, delivery tracking, receipt confirmation |
| Photographer / studio | Win better-fit enquiries and manage shoots and albums | A studio workspace: requests, packages, portfolio, album handover, earnings, admin-reviewed profile changes |
| Album designer | A clear queue and revision notes | A design queue with proof upload, revision notes and print lock until approval |
| Delivery partner | Today's pickups and handovers | A delivery queue with tracking codes, handover and delivery proof |
| Oviyam admin | Control over what goes public and where money moves | Verification queue, field-by-field profile diffs, all orders, partner performance, audit log |

## What the pilot covers

- **Geography:** Salem city and the surrounding belt — Yercaud, Attur, Erode,
  Namakkal, Mettur, Sankagiri; a few Coimbatore and Madurai studios for range.
- **Categories:** wedding, pre-wedding, baby & maternity, events, fashion & portfolio.
- **Album model:** Oviyam-managed albums (designer + printer partners) and
  studio-made albums, both on the same tracking skeleton.
- **Language:** English interface with Tamil market signals (place names in Tamil,
  Tamil-capable typography), built for a Tamil-first follow-up release.

## Principles the product is built on

1. **Nothing is public until it is verified.** A studio application and every
   identity-field change needs an admin decision.
2. **The album is a contract, not a file transfer.** Proofs, revisions and approvals
   are recorded with the actor and the time.
3. **Printing never starts before the customer approves the proof.** This is enforced
   in the state machine, not just in copy.
4. **"Delivered" and "receipt confirmed" are different facts.** Only the customer can
   close the loop.
5. **Every consequential action is auditable.** Admin publish, assignment, price
   change and stage move all land in the audit log.

## Success signals for the pilot

| Signal | Target after 8 weeks |
| --- | --- |
| Verified studios live | 12 verified of 14 seeded profiles → 20 verified |
| Booking requests per week | 15 |
| Request → accepted rate | ≥ 70% |
| Albums reaching receipt confirmed | ≥ 5 per month |
| Median proof turnaround (assigned → proof ready) | ≤ 4 working days |
| Revision rounds per album | ≤ 1.5 |
| Support messages about "where is my album" | → 0 |

## What this release is not

- No online payments. Oviyam charges the studio commission on confirmed jobs,
  invoices are handled outside the app for the pilot.
- No native mobile app. The web app is responsive and installable as a shortcut.
- No multi-tenant branding. One Oviyam instance serves the pilot.
