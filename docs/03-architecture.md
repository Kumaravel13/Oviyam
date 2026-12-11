# 03 · Architecture

A three-workspace MERN application: one shared contract, one API, one React client.

## தமிழ்ச் சுருக்கம்

- மூன்று பணியிடங்கள்: `shared` (வகைகள், ஸ்கீமாக்கள், நிலை இயந்திரங்கள்), `server` (Express + MongoDB API), `client` (React + Vite).
- வாடிக்கையாளர் கோரிக்கைகள் Vite proxy வழியாக API-க்குச் செல்கின்றன; அமர்வு HttpOnly குக்கியில் வைக்கப்படுகிறது.
- அனுமதி, வழிமுறைச் சரிபார்ப்பு, விகித வரம்பு, தோற்றக் கட்டுப்பாடு ஆகியவை சேவையக அடுக்குகளில் உள்ளன.
- படங்கள் இயல்பாக சேவையக கோப்பகத்தில் சேமிக்கப்படும்; Cloudinary-க்கு மாற்ற ஒரு சூழல் மாறி போதும்.
- வெளியீட்டு build: esbuild மூலம் `server/dist`-ல் API மற்றும் seed bundle; `npm run verify:build` build, boot, health, தற்காலிக seed ஆகியவற்றைச் சரிபார்க்கிறது.

```
Browser (React 19 + Vite)
   │  fetch /api/*  (cookie session)
   ▼
Vite dev proxy ──► Express 5 API  ──► MongoDB (Mongoose 9)
                     │  │  │
                     │  │  └─ Media store   local disk | Cloudinary
                     │  └──── Mail          console outbox | Resend
                     └─────── Audit + Notifications (MongoDB)
```

## Workspaces

| Workspace | Stack | Responsibility |
| --- | --- | --- |
| `shared` | TypeScript, zod | Types, zod schemas, constants (categories, cities, stages, packages, print partners), booking and album state machines, labels |
| `server` | Express 5, Mongoose 9, zod, bcryptjs, multer, helmet | REST API, auth, RBAC, validation, media, mail, audit, notifications, seed |
| `client` | React 19, Vite 8, Tailwind v4, Radix primitives, TanStack Query 5, react-hook-form + zod | Public site, five role workspaces, design system |

`shared` is imported directly as TypeScript source (`"@oviyam/shared": "*"` with
`main: ./src/index.ts`), so a contract change surfaces in both sides immediately —
the same constants drive UI labels and server validation.

## Request lifecycle

1. Vite proxies `/api` to `http://127.0.0.1:4000` (see `client/vite.config.ts`).
2. Express runs, in order: `helmet` → `cors` (allow-list) → body parsers →
   `cookie-parser` → **origin guard for state-changing methods** → rate limiters →
   routers → `notFoundHandler` → `errorHandler`.
3. A route composes middleware: `requireAuth` (session → user), `requireRole(...)`,
   `validate(schema)` (zod body) or `validate(schema, "query")`.
4. Handlers load through ownership helpers (`ownedOrder`, `profileForUser`) so a
   customer can only touch their own records, then write audit + notification records.
5. Errors are thrown as typed app errors (`badRequest`, `forbidden`, `notFound`,
   `conflict`, `invalidTransition`) and rendered by `errorHandler` as
   `{ error: { code, message } }`.

## Security posture

| Concern | Implementation |
| --- | --- |
| Session | Random token, hashed with a pepper, stored in `Session`; cookie `HttpOnly`, `SameSite=Lax`, `Secure` in production, 7-day TTL |
| Passwords | bcryptjs, cost 10; `PATCH /api/auth/password` re-verifies the current password |
| RBAC | `requireRole` on every privileged route; route guards in the client mirror it |
| CSRF | `SameSite=Lax` cookie plus an explicit `Origin` allow-list for POST/PATCH/PUT/DELETE |
| Rate limits | 400 req/min global; 20 failed logins / 15 min; 30 registrations / hour |
| Headers | `helmet` with CSP disabled (Vite dev) and cross-origin resource policy for media |
| Uploads | `multer` memory storage, MIME + size limits (`MAX_UPLOAD_MB`), media records carry `ownerId` and `visibility` |
| Private media | `GET /api/media/:id/url` and `/api/media/file/:name` enforce ownership/visibility before serving |
| Secrets | Only in `.env`; `.env.example` documents every key with no values |

## Data access conventions

- One Mongoose model per collection, indexes declared on the schema.
- Human-readable codes (`BK-1021`, `ALB-221`, `OVM-10004`) come from a `Sequence`
  counter collection, not from `countDocuments`.
- Serializers in `server/src/services/serialize.ts` shape API responses, so the client
  never sees raw documents (no password hashes, no internal ids beyond `id`).
- Stage moves write three things together: the document, an `AuditLog` entry, and a
  `Notification` (plus an outbox `EmailMessage` when the customer should be told).

## Media pipeline

- `MEDIA_DRIVER=local` (default) writes to `server/storage` and serves through the
  API; `cloudinary` uploads through the SDK when the three Cloudinary keys are set.
- Kinds: `portfolio`, `proof`, `delivery`, `avatar`. Visibility: `public` or `private`.
- The client uploads with `FormData` to `POST /api/media`, then attaches the returned
  media id to a portfolio entry, a proof spread or a delivery proof.

## Mail pipeline

- `MAIL_DRIVER=console` (default) writes an `EmailMessage` outbox row and logs it, so
  the whole notification flow is testable without an account.
- `MAIL_DRIVER=resend` sends through Resend using `RESEND_API_KEY` and `MAIL_FROM`.

## Build and packaging

Development runs TypeScript directly through `tsx`. For production,
`npm run build --workspace server` executes `server/scripts/build.mjs`, which uses
esbuild to emit two standalone ESM bundles plus source maps:

| Output | Entry | Purpose |
| --- | --- | --- |
| `server/dist/index.js` | `src/index.ts` | Express API |
| `server/dist/seed.js` | `src/seed/seed.ts` | Demo seed |

- Every third-party package stays external and resolves from `node_modules` at
  runtime; only Oviyam's own code (including the TypeScript `@oviyam/shared`
  sources) is bundled. This is why `shared`'s `main: ./src/index.ts` is safe in both
  dev and the compiled API.
- `server/dist` is generated and git-ignored — never edit or commit it.
- `npm start --workspace server` runs `node dist/index.js`;
  `npm run seed:dist --workspace server` runs the compiled seed. Both read the same
  environment and `server/storage` as the dev server.
- The root `npm run build` builds the server first, then the client.
- `npm run verify:build` builds, boots the API on a free port, checks `/api/health`,
  seeds a throwaway `oviyam_verify_<timestamp>` database, and drops it again — the
  demo database is never seeded. See [08 · Operations runbook](08-operations-runbook.md).

## Diagrams

See [diagrams/lifecycles.md](diagrams/lifecycles.md) for the booking and album state
machines and [diagrams/erd.md](diagrams/erd.md) for the collection relationships.
