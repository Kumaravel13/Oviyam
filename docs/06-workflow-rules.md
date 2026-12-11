# 06 · Workflows and rules

The state machines are shared code (`shared/src/state-machines.ts`), so the UI, the
tests and the API cannot disagree about what is allowed.

## தமிழ்ச் சுருக்கம்

- ஒவ்வொரு நகர்வும் எந்தப் பங்கிற்கு அனுமதி என்பது நிலை இயந்திரத்தில் வரையறுக்கப்பட்டுள்ளது.
- வாடிக்கையாளர் ப்ரூஃபை அங்கீகரிக்கும் வரை அச்சு நிலைக்குச் செல்ல முடியாது.
- டெலிவரிக்குப் பிறகுதான் வாடிக்கையாளர் ரசீதை உறுதி செய்ய முடியும்; அதை நிர்வாகியோ டெலிவரி பார்ட்னரோ செய்ய முடியாது.
- தவறான நகர்வு முயற்சி சேவையகத்தில் `INVALID_TRANSITION` பிழையாக மறுக்கப்படும்.

## Booking lifecycle

```
requested ──accept(photographer)──► accepted ──schedule(photographer)──► scheduled
    │                                   │                                    │
    │ decline(photographer)             │ cancel(customer)                   │ complete(photographer)
    ▼                                   ▼                                    ▼
declined                            cancelled                        shoot_completed
    │
    └── cancel(customer) ──► cancelled
```

| From | To | Actor | Recorded as |
| --- | --- | --- | --- |
| requested | accepted | photographer | `booking.accepted` |
| requested | declined | photographer | `booking.declined` |
| requested / accepted | cancelled | customer | `booking.cancelled` |
| accepted | scheduled | photographer | `booking.scheduled` |
| scheduled | shoot_completed | photographer | `booking.completed` |

`shoot_completed` is the only gate to an album. Before it, `POST /bookings/:id/album-choice`
returns `INVALID_TRANSITION`.

## Album lifecycle — Oviyam-managed (`provider: "oviyam"`)

```
collecting ─assign(admin)─► design_assigned ─proof(designer)─► proof_ready
                                                                  │  ▲
                                          revision(customer) ◄────┘  │ proof(designer)
                                                                  ▼  │
                                                               revision
proof_ready ─approve(customer)─► approved ─print(admin)─► printing
printing ─quality_check(admin)─► quality_check ─ship(delivery)─► shipping
shipping ─deliver(delivery)─► delivered ─confirm_receipt(customer)─► receipt_confirmed
```

| From | To | Actor |
| --- | --- | --- |
| collecting | design_assigned | admin |
| design_assigned | proof_ready | designer |
| proof_ready | revision | customer |
| revision | proof_ready | designer |
| proof_ready | approved | customer |
| approved | printing | admin |
| printing | quality_check | admin |
| quality_check | shipping | delivery |
| shipping | delivered | delivery |
| delivered | receipt_confirmed | customer |

## Album lifecycle — studio-made (`provider: "photographer"`)

```
requested ─accept(studio)─► accepted ─design(studio)─► designing ─proof(studio)─► design_ready
design_ready ─approve(customer)─► approved_for_printing ─print(studio)─► printing
printing ─print_received(studio)─► print_received ─final_output(studio)─► final_output
final_output ─deliver(studio)─► delivered ─confirm_receipt(customer)─► receipt_confirmed
design_ready ─revision(customer)─► revision ─proof(studio)─► design_ready
```

The studio owns its own print and handover steps; Oviyam still records every stage,
notifies the customer and enforces the receipt rule.

## Design review loop (Oviyam albums)

A designer never sends a design straight to the customer. Every send is a numbered
version that waits for the admin.

```
design_assigned ─design(designer)─► design_assigned   (version: sent)
sent ─forward(admin)─► proof_ready                     (version: forwarded, customer notified)
sent ─return(admin, note required)─► design_assigned   (version: returned, "Admin asked")
forwarded ─approve(customer)─► approved                (version: approved)
```

- One version can be with the admin at a time; a second send is refused with `400`.
- Only `forwarded` and `approved` versions are serialized to the customer.
- Printing still needs the customer's approval, and the admin records the advance
  before the album goes to print.

## Permission matrix

| Action | Customer | Studio | Designer | Delivery | Admin |
| --- | --- | --- | --- | --- | --- |
| Create booking | ✅ | — | — | — | — |
| Accept / decline / schedule / complete shoot | — | ✅ | — | — | — |
| Choose album path | ✅ (after shoot) | — | — | — | — |
| Assign designer / printer | — | — | — | — | ✅ |
| Submit a proof | — | ✅ (studio albums) | ✅ (Oviyam albums) | — | — |
| Send a design version to the admin | — | — | ✅ | — | — |
| Forward or return a design | — | — | — | — | ✅ |
| Record the advance | — | — | — | — | ✅ |
| Record door details | — | — | — | — | ✅ |
| Record the receiver / a failed attempt | — | — | — | ✅ | — |
| Approve a proof | ✅ | — | — | — | — |
| Request a revision | ✅ | — | — | — | — |
| Send to print / pass quality check | — | ✅ (studio albums) | — | — | ✅ (Oviyam albums) |
| Ship / mark delivered | — | ✅ (studio albums) | — | ✅ (Oviyam albums) | — |
| Confirm receipt | ✅ | — | — | — | — |
| Verify studios, publish profile changes | — | — | — | — | ✅ |

## The two golden rules, enforced

1. **Printing never starts before the customer approves the proof.** `approved →
   printing` is the only edge into printing, and only `customer` can create
   `approved`. A designer or admin trying to jump from `proof_ready` to `printing`
   gets `INVALID_TRANSITION`.
2. **"Delivered" and "receipt confirmed" are separate facts.** `POST /albums/:id/transition`
   explicitly refuses `receipt_confirmed` for every role; only
   `POST /albums/:id/confirm-receipt` (customer) sets it.

## Side effects of every move

| Effect | Where |
| --- | --- |
| `stageHistory` append with actor and timestamp | Album document |
| `Booking.albumStage` mirror update | Booking document |
| `AuditLog` row with action, entity, diff | Admin audit log |
| `Notification` for the next actor | Notification centre |
| `EmailMessage` outbox row (proof ready, shipping, delivered) | Mail service |
| `trackingCode` created at `shipping` | Album document |

## Failure and recovery rules

- A delivery partner reports a failed attempt in the delivery queue; the album stays
  in `shipping` and admin sees it under work needing attention.
- An admin rejection of a studio application records `reviewNote` and leaves the
  account as a photographer with a `rejected` profile, so the applicant can reapply
  after fixing the profile data.
- A newer profile update request automatically marks older pending requests as
  `rejected — Replaced by a newer request`, so the admin queue never stacks stale diffs.
