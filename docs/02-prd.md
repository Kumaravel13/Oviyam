# 02 · Product requirements

Scope for the Salem pilot build. Every requirement below is implemented in
`client/` and `server/`; §8 maps requirements to the checks that hold them.

## தமிழ்ச் சுருக்கம்

- ஐந்து பங்குகளுக்கான திரைகள்: வாடிக்கையாளர், ஸ்டுடியோ, ஆல்பம் டிசைனர், டெலிவரி பார்ட்னர், நிர்வாகி.
- ஒவ்வொரு பங்கிற்கும் தனிப் பணியிடம்; அனுமதி இல்லாத பக்கம் தானாக அந்தப் பங்கின் முகப்புக்குத் திருப்பப்படும்.
- முன்பதிவு மற்றும் ஆல்பம் நிலைகள் கட்டுப்படுத்தப்பட்ட பட்டியலின்படி மட்டுமே நகர்கின்றன; தவறான நகர்வு சேவையகத்தில் மறுக்கப்படும்.
- ஆல்பம் ப்ரூஃப் பதிவேற்றம், திருத்தக் குறிப்புகள், அங்கீகாரம், அச்சு, தரச் சோதனை, டெலிவரி, ரசீது உறுதி ஆகியவை முழுமையாக இணைக்கப்பட்டுள்ளன.
- வாடிக்கையாளர், டிசைனர், டெலிவரி பங்குகளுக்கு `/profile` பக்கம்; டிசைனர்/டெலிவரி வரிசைகளில் வடிகட்டிகள், காலக்கெடு குறிச்சொற்கள், டிராக்கிங் நகல்.

## 1. Roles and access

| Role | Home | Can |
| --- | --- | --- |
| Customer | `/` | Discover, filter, book, track a booking, choose album path, approve/revision proof, confirm receipt, manage account |
| Photographer | `/studio` | Answer requests, schedule, complete shoots, manage packages/portfolio/availability, request profile changes, run studio-made albums |
| Designer | `/designer` | Work the assigned queue, send numbered design versions to the admin, flag missing photographs, answer revisions |
| Delivery | `/delivery` | See the door details of their own orders, confirm pickup, record the receiver and handover, report failed attempts |
| Admin | `/admin` | Verify studios, publish/reject profile diffs, assign designers and printers, move print stages, view every order, read the audit log |

Route guards live in `client/src/app/router.tsx`; the API re-checks the same rules
with `requireRole`, so hiding a button is never the only control.

## 2. Discovery and public pages

- **Landing** (`/`): hero, verified counts, studio search with city / category /
  budget filters and four sorts, location teasers, and a "how the album works" band.
- **Studio profile** (`/photographers/:slug`): portfolio gallery, verified badge,
  reviews, package cards, album capability, starting price, next available date,
  and a booking entry point. Pending studios 404 for everyone except their owner
  and admins.
- **Shoot locations** (`/locations`): nine Salem-area locations with category,
  distance, shoot types and access notes.
- **Join** (`/join`): three-step studio application (studio → work & albums → review).
  Submitting creates a `pending` profile; the account becomes a photographer.
  Only customer accounts can apply — staff accounts are refused. The applicant ticks
  the studio terms before submitting, and the server refuses an application without
  the tick.
- **Partner application** (`/join/partner`): the same three-step form for an album
  printer or a delivery partner. The account becomes `printer` or `delivery`. Approval
  needs every check for that kind, and a rejected partner can correct its details and
  resubmit. `/partner` shows the application and its status.

## 3. Booking

- Request needs: occasion, preferred date, package, optional note, album preference
  (`discuss` / `oviyam` / `photographer`).
- Statuses: `requested → accepted → scheduled → shoot_completed`, plus `declined`
  and `cancelled`. Only the photographer accepts/schedules/completes (or declines);
  only the customer cancels, and only before the shoot.
- A booking shows a four-step journey, the studio's response, the amount, and the
  album handover once the shoot is complete.
- Album choice is customer-only and only after `shoot_completed`. Choosing `oviyam`
  opens an album order at `collecting`; choosing the photographer opens one at
  `requested`.

## 4. Album fulfilment

- Requirements: proof upload (one or more spreads), revision notes with actor and
  timestamp, customer approval gate, printing and quality check by admin, shipping
  and delivery by the delivery partner, receipt confirmation by the customer.
- Detailed transition tables live in [06-workflow-rules.md](06-workflow-rules.md).
- Delivery proof (a photo of the handover) can be attached by the delivery partner in
  `shipping` or `delivered`.
- **Design review loop:** a designer's send becomes a numbered version (`v1`, `v2`, …)
  and stops with the admin, never with the customer. The admin forwards it (stage
  `proof_ready`) or returns it with a required note, which the designer reads as
  "Admin asked". The customer's approval marks the forwarded version approved.
- **Advance gate:** an approved design shows an "Advance pending" badge on the designer
  and admin views until the admin records the advance. Printing stays blocked before
  that gate.
- **Door details:** the admin records the delivery address, landmark, area, window,
  instructions and door phone. The delivery partner sees them, a tap-to-call number
  and an "Open in Maps" link, plus the print partner pickup point.
- Customers see a single journey rail with the current stage, timestamped history,
  proof gallery and the two golden rules restated in context.

## 5. Studio workspace

- **Overview:** new requests, upcoming/completed shoots, albums in progress,
  customers served, completed value, recent activity.
- **Requests & shoots:** accept/decline, schedule, mark complete.
- **Albums & handover:** studio-made albums, design and proof actions, revision notes.
- **Portfolio & profile:** portfolio upload with cover image; profile edits go
  through an admin-reviewed request with a field-level diff.
- **Packages:** add and remove packages (name, price, note).
- **Earnings & feedback:** booking value, album revenue, reviews.

## 6. Customer, designer and delivery workspaces

- **Account profile** (`/profile`): customers, album designers and delivery partners
  can change their name and phone; email is read-only because it is the sign-in
  identity. The page is reachable from the workspace menu and the customer's rail.
- **Designer summary:** assigned albums, open revisions, proofs awaiting the
  customer, approved albums, and the next deadline. **Delivery summary:** pickup
  pending, in transit, awaiting receipt, confirmed, and the next handover. Both are
  read-only views over the same queue endpoints their workspaces already use.
- **Customer rail:** signed-in customers get a left rail (Photographers, Shoot
  locations, My bookings, Profile) from `lg` upward and a compact menu below it;
  guests and staff keep the header navigation. Label is "Shoot locations" for
  consistency with the rest of the app.
- **Designer queue** (`/designer`): a "needs my action" strip (new orders, returned
  designs, due in seven days), workload cards (Open / In review / Returned / Approved),
  a per-album card with the photo-set count and a "Flag missing" action, the customer's
  notes, revision notes labelled "Customer asked" or "Admin asked", the version history
  with the admin's return note, and a short per-album timeline.
- **Send design to admin** (designer): file or link, pages designed, a note, and a
  three-line pre-send checklist that must be ticked before the button enables. One
  version can be with the admin at a time.
- **Design reviews** (`/admin/orders?tab=reviews`): every version waiting for the admin,
  with Forward to customer, Return to designer (required note), and Mark advance paid
  once the customer approves.
- **Delivery queue** (`/delivery`): a no-cash banner, Today / Pickup pending / Out for
  delivery / Delivered counts, an "On the road" tab grouped by area and a History tab.
  Each card carries the customer name with a tap-to-call number, the full address with
  landmark and "Open in Maps", the delivery window, special instructions, the album
  summary with tracking code and the fragile reminder, and the print partner pickup.
- **Delivery actions:** Confirm pickup (quality check → out for delivery, tracking code
  created), Mark delivered (receiver name required, note optional), and Report a failed
  attempt (reason required, admin notified, the album stays on the road). A partner sees
  unclaimed pickups plus their own orders; once an album is on the road only the person
  who took it can act on it.
- Filters, summaries and badges are client-side read-only views; every state change
  still goes through the album endpoints and their rules.

## 7. Admin workspace

- **Overview:** pipeline counts, revenue, partner performance, work needing attention.
- **Verification:** approve (publishes) or reject studio applications; review profile
  change requests as a `current → proposed` table, then publish or reject.
- **Orders & bookings:** every album order with stage, partners and inline assignment.
  The row also opens the Door details form for the delivery partner. The Design reviews
  tab holds the forward/return loop and the advance record.
- **Audit log:** filterable list of every consequential action with actor, entity and diff.

## 8. Acceptance criteria and how they are verified

| # | Requirement | Verified by |
| --- | --- | --- |
| R1 | Unauthenticated users cannot call protected APIs | `auth.test.ts` (401 checks) |
| R2 | Session cookie is HttpOnly and restored via `GET /api/auth/me` | `auth.test.ts` |
| R3 | Only the assigned photographer can move a booking | `bookings.test.ts` |
| R4 | Album choice is blocked before the shoot completes | `bookings.test.ts` |
| R5 | Printing is unreachable before customer approval | `albums.test.ts` |
| R6 | Only the customer can request a revision or confirm receipt | `albums.test.ts` |
| R7 | Pending studios stay out of discovery and their detail page | `profiles.test.ts` |
| R8 | Profile changes stay private until an admin publishes them | `profiles.test.ts` |
| R9 | Staff accounts cannot apply as studios | `profiles.test.ts` |
| R10 | Media uploads are owner-scoped and served with auth rules | `albums.test.ts`, `profiles.test.ts` |
| R11 | Every stage move writes an audit entry and a notification | `albums.test.ts` |
| R12 | Typecheck and production build succeed | `npm run typecheck`, `npm run build` |
| R13 | The compiled API boots, `/api/health` reports a live DB, and the compiled seed succeeds without touching the demo database | `npm run verify:build` |
| R14 | Public and workspace chrome can switch between English and Tamil, and the choice survives a reload | Manual browser check |

## 9. Non-goals for this release

Online payments, invoicing, chat/messaging, and native apps. The English/Tamil switch
covers the shared chrome and stage vocabulary; long-form workspace copy stays English.
