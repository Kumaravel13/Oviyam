# 09 · QA and test plan

The API suite is the contract; the manual walkthrough proves the interface actually
does what the contract says.

## தமிழ்ச் சுருக்கம்

- 36 சோதனைகள் உள்ளன: 29 API சோதனைகள் (அங்கீகாரம், முன்பதிவு, ஆல்பம், சுயவிவரம்), ஆவணங்களில் உள்ள எண்ணிக்கைகளைச் சரிபார்க்கும் நான்கு சோதனைகள், மற்றும் வண்ணத் தட்டு வழிதவறாமல் பாதுகாக்கும் மூன்று சோதனைகள்.
- கைமுறைச் சோதனைப் பட்டியல் ஐந்து பங்குகளுக்கும் திரை வழியாகச் செல்கிறது.
- வெளியீட்டுக்கு முன் typecheck, சோதனைகள், build ஆகிய மூன்றும் வெற்றி பெற வேண்டும்; `npm run verify:build` compiled API-ஐ இயக்கி, health-ஐச் சரிபார்த்து, தற்காலிக DB-யில் seed செய்து அதை நீக்குகிறது.
- தவறான நகர்வுகள் மறுக்கப்படுவதையும், அனுமதி இல்லாத பயனர் அணுக முடியாததையும் சோதனைகள் உறுதி செய்கின்றன.

## Automated suites

Run with `npm test` (Vitest + supertest against a real MongoDB database, wiped per test).

| File | Covers |
| --- | --- |
| `server/src/tests/auth.test.ts` | Register, login, session restore, logout, bad password, duplicate email, password change, protected routes |
| `server/src/tests/bookings.test.ts` | Create request, accept/schedule/complete, wrong-role refusals, cancellation rules, album choice gate, album order creation once |
| `server/src/tests/albums.test.ts` | Assignment, proof upload, revision, approval, print gate, quality check, shipping, delivery, receipt rule, delivery proof, audit + notification side effects |
| `server/src/tests/profiles.test.ts` | Pending studios hidden from discovery, application creates a pending profile, staff accounts refused, profile diff privacy, admin publish |
| `server/src/tests/palette.test.ts` | Colours come only from `client/src/styles/app.css`: no hex, `rgb()`, or `bg/text-white`-style class elsewhere in the client; `theme-color` matches `paper`; every email-template colour is a palette token |
| `server/src/tests/doc-counts.test.ts` | README and docs — English prose and the Tamil summaries alike — state the seed's counts exactly (14 studio profiles: 12 verified and 2 pending; 5 bookings, 2 album orders, 9 locations). Reads `SEED_COUNTS` from the seed itself, so changing the seed without updating the docs fails the suite; further tests cover Tamil count phrases — a bare total and a சரிபார்க்கப்பட்ட verified count — and fail if the checker stops finding a claim of any kind |

`server/src/tests/helpers.ts` builds a deterministic fixture (two customers, two
studios, admin, two designers, one delivery partner, one package) and an
`agentFor(email)` login helper.

The doc-count and palette tests need no database; the rest use the MongoDB test database.

Expected result: **6 files, 36 tests, all passing**.

A failing doc-count test means the seed changed: either the documentation is out of date,
or the seed is wrong and `SEED_COUNTS` must be corrected — the docs and the seed's
counts have to agree before the suite passes.

## Compiled build check

`npm run verify:build` exercises the production bundles end to end:

1. builds `server/dist` with esbuild;
2. boots `dist/index.js` on an OS-assigned free port and polls `/api/health` until
   `status` is `ok` and `database` is `up`;
3. runs `dist/seed.js` against `oviyam_verify_<timestamp>`;
4. drops that database in a `finally`, even after a failed seed.

Expected: exit 0, the seed summary printed, and only your normal databases left
(`oviyam`, `oviyam_test`). The demo database is never seeded or written to. A
non-zero exit names the step that failed.

## Browser smoke suite (Playwright)

`npm run test:e2e` runs `client/e2e/smoke.spec.ts` against the running app. The config
starts `npm run dev` itself when nothing is listening, reuses an existing server
otherwise, and uses the installed Chrome (`channel: "chrome"`), so no browser download
is needed. Set `E2E_CHANNEL=msedge` or `E2E_BASE_URL=...` to change that.

| Test | Asserts |
| --- | --- |
| Discovery | Landing renders, 12 verified studios, search filters to one studio |
| Studio profile | Verified badge, package cards and booking entry point |
| Role guard | Customer reaches My bookings; `/admin` redirects to `/` |
| Proof gate | The customer's album shows Approve / Request changes and the printing rule |
| Staff routing | Photographer → /studio, designer → /designer, delivery → /delivery, admin → /admin |
| Mobile | 390px wide: landing, locations, profile and bookings do not overflow horizontally |
| Focus | A focused form field keeps a visible outline (keyboard access) |
| Register | The sign-up form renders with Full name, Email, Password and Create account |
| 404 | Unknown route renders the not-found page with a way back |

Expected result: **9 tests passing**.

## Manual walkthrough matrix

Run this after any change to the state machines, guards or serializers. Every row was
verified against the running app for this release.

| # | Role | Steps | Expected |
| --- | --- | --- | --- |
| 1 | Guest | Open `/` | Hero, verified counts, 12 verified studios — the seed's 14 profiles include 2 pending — no console errors, no broken images |
| 2 | Guest | Filter by city + category + budget, change sort | Results narrow and reorder without a full reload |
| 3 | Guest | Open a studio profile, then a pending studio URL | Verified profile renders; pending profile 404s |
| 4 | Guest | Open `/locations`, `/join`, an unknown URL | Locations render; join asks for sign-in; unknown URL shows the 404 page |
| 5 | Customer | Register, then sign in | Lands on discovery; notification bell present |
| 6 | Customer | Book a studio (occasion, date, package, note, album preference) | Confirmation with a `BK-####` code; booking appears in My bookings |
| 7 | Photographer | Open `/studio`, accept the request | Request leaves the new-requests list; customer timeline updates |
| 8 | Photographer | Schedule, then mark the shoot complete | Booking reaches `shoot_completed` |
| 9 | Customer | Choose the Oviyam album | Album order opens at "Photos selected" |
| 10 | Admin | Assign a designer and a printer | Album shows both partners; designer sees it in the queue |
| 11 | Designer | Upload a spread, send the proof | Proof renders for the customer; stage becomes "Draft proof ready" |
| 12 | Customer | Request changes with a note | Stage "In revision"; designer queue shows the note |
| 13 | Designer | Re-submit the proof | Stage returns to "Draft proof ready" |
| 14 | Customer | Approve the proof | "Proof approved"; printing actions appear for admin |
| 15 | Admin | Send to printing, then pass quality check | Stages advance with timestamps |
| 16 | Delivery | Hand to delivery | Tracking code `OVM-#####`; status "Out for delivery" |
| 17 | Delivery | Mark delivered | "Delivered"; customer sees "Confirm album received" |
| 18 | Customer | Confirm receipt | "Receipt confirmed"; studio and admin see completion |
| 19 | Admin | Try to move a delivered album to receipt confirmed via the API | 403/`INVALID_TRANSITION` |
| 20 | Photographer | Submit a profile change (starting price) | Status "pending"; public profile unchanged |
| 21 | Admin | Open verification → profile changes | Diff table `35000 → 36000`; publish updates the public page |
| 22 | Admin | Open the audit log | Publish, assignment, booking and stage actions with actor + time |
| 23 | Customer | Mark all notifications read | Unread badge clears |
| 24 | Designer | Visit `/studio` or `/admin` | Redirected to `/designer` |
| 25 | Any | Resize to 390px wide | No horizontal scroll; journey rail stacks; tables scroll inside their panel |

## Accessibility checks

- Tab through a form: focus ring visible on every field, buttons reachable in order.
- Open a dialog: focus moves inside, Escape closes, focus returns to the trigger.
- Toast announcements are readable by a screen reader (`aria-live="polite"`).
- Reduced motion: hero and panels appear without translation.
- Colour: marigold is never the only signal for state (stage pills also carry text).

## Regression risks to watch

| Risk | Why | Guard |
| --- | --- | --- |
| Adding a stage without a transition | Album becomes unreachable | `shared/src/state-machines.ts` is the single source; add a test |
| Hiding a button as the only control | API stays open | Every privileged route has `requireRole`; tests assert 403 |
| Serving private proofs publicly | Customer data leak | Media routes check `ownerId` and `visibility` |
| Duplicate album orders | Two journeys for one shoot | `album-choice` is idempotent; test asserts one order |
| Deleting studio data on reapply | Historic bookings orphaned | Applications are refused when a profile already exists |

## Release checklist

- [ ] `npm run typecheck` clean across shared, server, client
- [ ] `npm test` → 36 passing (6 files)
- [ ] `npm run build` succeeds; `npm run preview` serves the app
- [ ] `npm run verify:build` exits 0 and leaves no `oviyam_verify_*` database
- [ ] `npm run test:e2e` → 9 passing against a seeded database
- [ ] `npm run seed` on a clean database, then walkthrough rows 1–18
- [ ] No secrets in the repo (`git grep -i 'api_key\|secret' -- ':!.env.example'`)
- [ ] `.env.example` updated for any new key
