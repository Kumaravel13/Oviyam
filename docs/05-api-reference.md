# 05 · API reference

Base path `/api`. All requests and responses are JSON except media upload/download.
Every response is wrapped: success `{ "data": ... }`, failure
`{ "error": { "code": "...", "message": "..." } }`.

## தமிழ்ச் சுருக்கம்

- அனைத்து முனையங்களும் `/api` கீழ் உள்ளன; வெற்றிக்கு `data`, தோல்விக்கு `error` என்ற ஒரே வடிவம்.
- அமர்வு குக்கி மூலம் அங்கீகாரம்; பாதுகாக்கப்பட்ட முனையங்கள் பங்கு அடிப்படையில் அனுமதிக்கப்படும்.
- முன்பதிவு மற்றும் ஆல்பம் நிலை மாற்றங்கள் தனி முனையங்களாக உள்ளன; அவை நிலை இயந்திர விதிகளைச் சரிபார்க்கின்றன.
- படப் பதிவேற்றம் `multipart/form-data` வழியாக நடக்கிறது; பின்னர் அதன் `id` ஆல்பம் அல்லது போர்ட்ஃபோலியோவுடன் இணைக்கப்படும்.

## Auth

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{ name, email, password, phone? }` | Creates a customer account and signs in |
| POST | `/auth/login` | `{ email, password }` | 20 failed attempts / 15 min / IP |
| POST | `/auth/logout` | — | Clears the session cookie |
| GET | `/auth/me` | — | `{ user }` or 401 |
| PATCH | `/auth/me` | `{ name?, phone? }` | Account details |
| PATCH | `/auth/password` | `{ currentPassword, newPassword }` | Re-verifies the old password |

## Discovery

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/photographers` | `?q&city&category&area&budget&sort&page&limit`; verified studios only |
| GET | `/photographers/:slug` | Public profile; pending profiles 404 unless owner/admin |
| GET | `/meta/categories` `/meta/cities` `/meta/occasions` | Constant lists |
| GET | `/meta/locations` | Shoot locations |
| GET | `/meta/packages` | Oviyam album packages |

Budget bands are `any`, `under15`, `15to30`, `above30`. Sorts are `recommended`,
`rating`, `price_low`, `price_high`.

## Studio

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| POST | `/photographers/apply` | customer | Creates a `pending` studio profile, promotes the account to photographer |
| GET | `/photographers/me` | photographer | Own profile |
| POST | `/photographers/me/update-request` | photographer | Field-level diff goes to admin; 400 when nothing changed |
| GET | `/photographers/me/update-requests` | photographer | Request history with review notes |
| PATCH | `/photographers/me/availability` | photographer | Next available date |
| POST | `/photographers/me/packages` | photographer | `{ name, price, note? }` |
| DELETE | `/photographers/me/packages/:id` | photographer | Remove a package |
| POST | `/photographers/me/portfolio` | photographer | `{ mediaId, alt? }` |
| DELETE | `/photographers/me/portfolio/:id` | photographer | Remove a portfolio item |

## Partner applications

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| POST | `/partners/apply` | customer | `{ kind: "printer" \| "delivery", … }`; creates a `pending` partner and promotes the account |
| GET | `/partners/me` | printer, delivery | Own application and status |
| GET | `/admin/partner-applications` | admin | Pending printer and delivery applications |
| POST | `/admin/partner-applications/:id/approve` | admin | `{ checks }`; needs every check for the partner kind |
| POST | `/admin/partner-applications/:id/reject` | admin | `{ reason }`; the partner can correct and resubmit |

## Bookings

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| POST | `/bookings` | customer | `{ photographerId, occasion, date, packageId, note?, albumPreference }` → `BK-####` |
| GET | `/bookings` | any signed-in | Role-scoped list |
| GET | `/bookings/:id` | participant | Detail with timeline |
| POST | `/bookings/:id/transition` | customer, photographer | `{ to, note? }`, validated by the booking state machine |
| POST | `/bookings/:id/album-choice` | customer | `{ preference }`, only after `shoot_completed`; creates the album order once |

## Albums

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| GET | `/albums` | any signed-in | Role-scoped list (customer / studio / designer / delivery / admin) |
| GET | `/albums/:id` | participant | Journey, staged history, proofs, notes, order details |
| POST | `/albums/:id/assign` | admin | `{ designerId?, printerId? }` |
| POST | `/albums/:id/proof` | designer, photographer | `{ mediaIds, note? }` → stage `proof_ready` / `design_ready` |
| POST | `/albums/:id/revision` | customer | `{ note }` → stage `revision`, notifies the designer or studio |
| POST | `/albums/:id/approve` | customer | → `approved` (Oviyam) / `approved_for_printing` (studio) |
| POST | `/albums/:id/transition` | admin, delivery, photographer | `{ to, note? }`; `receipt_confirmed` is refused here |
| POST | `/albums/:id/delivery-proof` | delivery | `{ mediaId }`, allowed in `shipping` or `delivered` |
| POST | `/albums/:id/confirm-receipt` | customer | → `receipt_confirmed`, notifies studio + admin |
| POST | `/albums/:id/design` | designer | `{ kind: file\|link, url?, mediaId?, pages, note?, checklist[] }` → new numbered version with status `sent`; notifies admins |
| POST | `/albums/:id/design/review` | admin | `{ version, decision: forward\|return, note? }`; forward moves to `proof_ready` and notifies the customer, return needs a note and notifies the designer |
| POST | `/albums/:id/flag-missing` | designer | `{ note }`; stores the flag and notifies the studio and admin |
| POST | `/albums/:id/advance-paid` | admin | Records the advance once the design is approved |
| POST | `/albums/:id/delivery-brief` | admin | `{ address, landmark?, area?, window?, instructions?, phone? }` |
| POST | `/albums/:id/deliver` | delivery | `{ receiverName, note? }`; shipping → `delivered`, notifies the customer |
| POST | `/albums/:id/failed-attempt` | delivery | `{ reason }`; stores the attempt, notifies the admin, stage unchanged |

## Queues and operations

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| GET | `/designer/queue` | designer | Assigned albums with brief, customer note, design versions and flags |
| GET | `/delivery/queue` | delivery | Unclaimed pickups plus own orders, with door details and pickup point |
| GET | `/admin/overview` | admin | Pipeline, revenue, partners, attention list |
| GET | `/admin/verifications` | admin | Pending studio applications |
| POST | `/admin/verifications/:id/approve` | admin | Publishes the studio |
| POST | `/admin/verifications/:id/reject` | admin | `{ note }` |
| GET | `/admin/profile-requests` | admin | Pending profile changes with diffs |
| POST | `/admin/profile-requests/:id/publish` | admin | Applies the proposed fields |
| POST | `/admin/profile-requests/:id/reject` | admin | `{ note }` |
| GET | `/admin/audit` | admin | `?action=` filter, newest first |
| GET | `/admin/partners` | admin | Print partners with turnaround and on-time rate |
| GET | `/admin/partner-applications` | admin | Pending partner applications (see Partner applications) |

## Media

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/media` | `multipart/form-data` with `file`, `kind`, `visibility`; max `MAX_UPLOAD_MB` |
| GET | `/media/:id/url` | Returns a URL after an ownership/visibility check |
| GET | `/media/file/:name` | Streams a locally stored file with the same checks |

## Notifications and health

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/notifications` | Newest first, with `unread` count |
| PATCH | `/notifications/read-all` | Marks every notification read |
| PATCH | `/notifications/:id/read` | Marks one read |
| GET | `/health` | `{ status: "ok", uptime, db }` |

## Error codes

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | zod rejected the body/query |
| 400 | `INVALID_TRANSITION` | The state machine does not allow this move |
| 401 | `UNAUTHENTICATED` | No or expired session |
| 403 | `FORBIDDEN` | Wrong role, wrong owner, or a blocked origin |
| 404 | `NOT_FOUND` | Missing or not visible to this user |
| 409 | `CONFLICT` / `PROFILE_EXISTS` | Duplicate email or a second studio profile |
| 429 | `RATE_LIMITED` | Login/registration limits hit |

## Example: proof to printed album

```bash
# designer uploads a spread and sends the proof
curl -b cookies.txt -F file=@spread.png -F kind=proof -F visibility=private \
  http://127.0.0.1:4000/api/media
curl -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"mediaIds":["<id>"],"note":"First draft"}' \
  http://127.0.0.1:4000/api/albums/<albumId>/proof

# customer approves; request becomes 403 if tried earlier
curl -b customer-cookies.txt -X POST http://127.0.0.1:4000/api/albums/<albumId>/approve
```
