# 04 · Data model

Thirteen MongoDB collections. `server/src/models/` holds the schemas; `shared/src/types.ts`
holds the API-facing shapes.

## தமிழ்ச் சுருக்கம்

- `User`, `Photographer`, `Booking`, `AlbumOrder` ஆகியவை முதன்மைச் சேமிப்புகள்; மற்றவை துணைப் பதிவுகள்.
- ஒவ்வொரு முன்பதிவுக்கும் ஒரு குறியீடு (BK-1021), ஒவ்வொரு ஆல்பத்திற்கும் ஒரு குறியீடு (ALB-221) வரிசை எண்ணிலிருந்து உருவாக்கப்படுகிறது.
- ஆல்பம் நிலை, அதன் வரலாறு, ப்ரூஃப் படங்கள், திருத்தக் குறிப்புகள் அனைத்தும் ஒரே ஆவணத்தில் பாதுகாக்கப்படுகின்றன.
- ஒவ்வொரு முக்கியச் செயலும் `AuditLog`-இல் பதிவாகும்; வாடிக்கையாளருக்கான தகவல் `Notification` ஆகவும் மின்னஞ்சல் வெளியீடாகவும் சேமிக்கப்படும்.

## Collections

| Collection | File | Purpose |
| --- | --- | --- |
| `users` | `models/User.ts` | Accounts: name, email (unique), role, password hash, active flag |
| `sessions` | `models/User.ts` | Session token hash, user, user-agent, IP, expiry |
| `photographers` | `models/Photographer.ts` | Studio profile: identity fields, portfolio, packages, reviews, album capability, status |
| `partners` | `models/Partner.ts` | Album printer or delivery partner: address, contact, services or vehicles, capacity, status |
| `profileupdaterequests` | `models/Support.ts` | Proposed profile field changes with `pending / published / rejected` |
| `bookings` | `models/Booking.ts` | Shoot request → completion, album preference, timeline |
| `albumorders` | `models/Album.ts` | Album fulfilment: provider, package, stage, proofs, revision notes, tracking, delivery |
| `albumpackages` | `models/Support.ts` | Catalogue of Oviyam album packages (Petite / Classic / Heirloom) |
| `locations` | `models/Support.ts` | Shoot locations with category, distance, shoot types, access notes |
| `mediaassets` | `models/Support.ts` | Uploaded files: owner, kind, visibility, url, publicId, size, mime |
| `notifications` | `models/Support.ts` | In-app notifications: type, title, body, link, read flag |
| `emailmessages` | `models/Support.ts` | Console outbox rows (and Resend audit trail) |
| `auditlogs` | `models/Support.ts` | Actor, action, entity, diff, IP, user-agent, timestamp |
| `sequences` | `models/Support.ts` | Counters behind `BK-`, `ALB-` and `OVM-` codes |

## Key relationships

```
User 1───1 Photographer            (a photographer account owns one studio profile)
User 1───0..1 Partner              (a printer or delivery account owns one application)
User 1───* Booking                 (customer side)
Photographer 1───* Booking         (studio side)
Booking 1───0..1 AlbumOrder        (created only after shoot_completed)
AlbumOrder ──* MediaAsset          (proof spreads, delivery proof)
AlbumOrder *──1 User designerId    (assigned designer)
AlbumOrder *──1 User deliveryId    (assigned delivery partner)
User 1───* Notification / AuditLog / EmailMessage
```

## Booking invariants

- `code` is unique and generated from the `booking` sequence (`BK-1021`).
- `status` is one of `requested, accepted, scheduled, shoot_completed, declined, cancelled`.
- `albumPreference` is one of `discuss, oviyam, photographer`; changing it to a
  provider after the shoot creates the album order once and never twice.
- `timeline[]` appends `{ at, label, by }` entries for every state change, so the
  customer-facing history is not derived by re-reading the stage machine.
- `albumStage` mirrors the linked album order's stage for fast list rendering.

## Album order invariants

- `provider` is `oviyam` or `photographer`; it selects the stage machine
  (`OVIYAM_STAGES` vs `PHOTOGRAPHER_STAGES`) — the two journeys differ, the record
  shape does not.
- `stageHistory[]` is append-only: `{ stage, at, by, note }`. It is the audit trail
  shown on the album page.
- `proofs[]` holds `{ id, url, publicId, visibility, alt }`; a proof can only be
  attached while the order is in a designer/photographer-owned stage.
- `revisionNotes[]` holds `{ note, at, by, source }` where `source` is `customer` or
  `admin`; requesting a revision notifies the designer (Oviyam albums) or the studio
  (studio albums).
- `designs[]` holds numbered versions `{ version, kind, url, mediaId, pages, note,
  status, sentAt, sentBy, reviewNote, reviewedAt, reviewedBy }`. `status` is `sent`,
  `returned`, `forwarded` or `approved`. Customers are serialized only the forwarded
  and approved versions.
- `missingFlags[]` holds `{ note, at, by }` from the designer's photo-set check.
- `deliveryBrief` holds `{ address, landmark, area, window, instructions, phone }` and
  belongs to the admin. `receiverName`, `deliveryNote` and `failedAttempt`
  (`{ reason, at, by }`) are written by the delivery partner.
- `advancePaidAt` is set by the admin once the customer approves the design.
- `trackingCode` is generated at the `shipping` transition and never regenerated.
- `receiptConfirmedAt` is written only by the customer's confirm-receipt action.

## Indexes that matter

| Collection | Index | Why |
| --- | --- | --- |
| `users` | `email` unique | Login and duplicate-account prevention |
| `photographers` | `slug` unique | Public profile URLs |
| `photographers` | `status`, `city`, `categories`, `startingPrice` | Discovery filters |
| `bookings` | `customerId`, `photographerId`, `status` | Role-scoped lists |
| `albumorders` | `code` unique, `stage`, `designerId`, `deliveryId` | Queues and admin tables |
| `notifications` | `userId + createdAt` | Notification centre |
| `auditlogs` | `createdAt`, `action`, `entityType` | Audit filtering |
| `sessions` | `tokenHash`, TTL on `expiresAt` | Session lookup and cleanup |

## Serialization rules

- Every document leaves through `services/serialize.ts`: `_id` becomes `id`, ObjectIds
  become strings, internal fields (password hash, session tokens) are dropped.
- Money is stored as integers in rupees; the client formats with `en-IN` grouping.
- Dates are ISO strings over the wire; the client renders them as `11 Nov, 9:49 pm`.
