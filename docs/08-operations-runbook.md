# 08 · Operations runbook

Everything needed to run, seed, test and hand over the Oviyam build on a fresh machine.

## தமிழ்ச் சுருக்கம்

- Node 22 மற்றும் MongoDB 9 தேவை; `npm install`, `.env` நகல், `npm run seed`, `npm run dev`.
- மூன்று டெமோ கணக்குகள் ஒரே கடவுச்சொல்லைப் பயன்படுத்துகின்றன; அவை ஒவ்வொரு பங்கையும் சோதிக்க உதவும்.
- `npm run typecheck`, `npm test`, `npm run build` ஆகியவை வெளியீட்டுக்கு முன் கட்டாயம் இயக்க வேண்டும்.
- படச் சேமிப்பு மற்றும் மின்னஞ்சலை Cloudinary / Resend-க்கு மாற்ற ஒரு சூழல் மாறி போதும்.

## Prerequisites

| Requirement | Version | Notes |
| --- | --- | --- |
| Node.js | ≥ 22 (`.nvmrc`) | npm workspaces |
| MongoDB | 9.0 local service or Atlas | `mongodb://127.0.0.1:27017/oviyam` by default |
| Ports | 4000 API, 5173 web | Vite proxies `/api` → 4000 |

## First run

```bash
npm install
cp .env.example .env            # then set SESSION_PEPPER
npm run seed                    # wipes and loads the demo data set
npm run dev                     # API :4000 + client :5173 together
```

`npm run dev` uses `scripts/dev.mjs`, which starts both workspaces with prefixed logs
(`[api]`, `[web]`) and shuts both down on Ctrl-C. To run them separately:
`npm run dev:server` and `npm run dev:client`.

## Demo accounts

Password for every seeded account: `Demo@123` (override with `DEMO_PASSWORD`).

| Account | Role | Lands on |
| --- | --- | --- |
| `customer@oviyam.demo` | Customer (Priya Raman) | `/` → My bookings |
| `sneha@oviyam.demo` | Customer (Sneha Murugan) | `/` — owns ALB-210 |
| `photographer@oviyam.demo` | Photographer (Karthik Photography) | `/studio` |
| `photographer2@oviyam.demo` | Photographer (Divya Lens Studio) | `/studio` |
| `designer@oviyam.demo` | Album designer (Revathi S.) | `/designer` |
| `designer2@oviyam.demo` | Album designer (Manoj K.) | `/designer` |
| `delivery@oviyam.demo` | Delivery partner (Arun Prasad) | `/delivery` |
| `admin@oviyam.demo` | Administrator | `/admin` |

The seed creates 14 studio profiles: 12 verified and 2 pending; 5 bookings, 2 album
orders, 9 locations; plus notifications and the two print partners. Re-running
`npm run seed` resets everything; it is destructive by design and should never be
pointed at production data.

## Environment variables

| Key | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `NODE_ENV` | `development` | `test` disables rate limiting |
| `APP_ORIGIN` | `http://localhost:5173` | Primary allowed origin |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/oviyam` | Database |
| `SESSION_COOKIE_NAME` | `oviyam_session` | Cookie name |
| `SESSION_DAYS` | `7` | Session TTL |
| `SESSION_PEPPER` | dev default | Token hashing pepper — set a real value |
| `DEMO_PASSWORD` | `Demo@123` | Seed password |
| `MEDIA_DRIVER` | `local` | `local` or `cloudinary` |
| `UPLOAD_DIR` | `./storage` | Local media directory (server-relative) |
| `MAX_UPLOAD_MB` | `12` | Upload size limit |
| `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET` | — | Required when `MEDIA_DRIVER=cloudinary` |
| `MAIL_DRIVER` | `console` | `console` or `resend` |
| `MAIL_FROM` | `Oviyam <hello@oviyam.demo>` | Sender |
| `RESEND_API_KEY` | — | Required when `MAIL_DRIVER=resend` |

Generate a pepper:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Scripts

| Script | Does |
| --- | --- |
| `npm run dev` | API + client together |
| `npm run dev:server` / `npm run dev:client` | One side only |
| `npm run seed` | Reset and seed MongoDB |
| `npm run typecheck` | `tsc --noEmit` for shared, server, client |
| `npm test` | Vitest API suite plus the docs studio-count check (needs a running MongoDB) |
| `npm run test:e2e` | Playwright smoke suite in Chrome (starts the dev server if needed) |
| `npm run build` | Production build: API/seed bundles into `server/dist`, client into `client/dist` |
| `npm run verify:build` | Build the server, boot the compiled API on a free port, check `/api/health`, seed a throwaway database and drop it (demo DB untouched) |
| `npm start --workspace server` | Run the compiled API from `server/dist` (:4000) |
| `npm run seed:dist --workspace server` | Seed from the compiled bundle |
| `npm run preview` | Serve the built client on :4173 |

## Health and smoke checks

```bash
curl -s http://127.0.0.1:4000/api/health
curl -s 'http://127.0.0.1:4000/api/photographers?limit=3' | head -c 400
```

Expected: `{"data":{"status":"ok",...}}` and three verified studios. The health route
reports `db` as connected; if it is not, check the MongoDB service before anything else.

## Common failures

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Invalid environment configuration` at boot | A key fails zod (e.g. short pepper) | Set a ≥ 8 char `SESSION_PEPPER` |
| `MongooseServerSelectionError` | MongoDB not running | Start the local service or fix `MONGODB_URI` |
| Login always 401 after seeding | Seed ran with a different `DEMO_PASSWORD` | Re-run `npm run seed` with the current env |
| Uploads 400 `Choose a file` / size error | Wrong field name or over `MAX_UPLOAD_MB` | Send `file`, `kind`, `visibility`; raise the limit |
| CORS / `ORIGIN_BLOCKED` | Client opened on an unlisted origin | Add it to `APP_ORIGIN` (the allow-list) |
| Images 403 after reseed | Old media ids | Reseed and re-upload; seeded media uses stable ids |
| Client build fails on `@oviyam/shared` | `node_modules` not linked | `npm install` at the repo root |

## Going to production

1. Set `NODE_ENV=production`, a real `SESSION_PEPPER`, an Atlas `MONGODB_URI`, and
   `APP_ORIGIN` to the public origin. Cookies become `Secure`.
2. Choose `MEDIA_DRIVER=cloudinary` (durable, CDN-backed) and `MAIL_DRIVER=resend`;
   set the keys as environment secrets, never in the repo.
3. `npm run typecheck && npm test && npm run verify:build`. The verifier builds
   `server/dist`, boots the compiled API, checks `/api/health`, and seeds/drops a
   throwaway database, so it proves the exact bundle you are about to deploy.
4. Start the API from that bundle with `npm start --workspace server`; serve
   `client/dist` from a static host and put the API behind HTTPS on the same site
   (reverse proxy `/api` → Express) so the session cookie is first-party. The
   client's Content-Security-Policy ships with the build; see
   [Static host security headers](#static-host-security-headers).
   `server/dist` is generated and git-ignored — deploy it from the build job, never
   from the repo.
5. Seed only demo/staging databases, using the compiled seed there with
   `npm run seed:dist --workspace server`. For production, create the admin account
   manually and let studios apply through `/join`; never point either seed at
   production data.
6. Back up MongoDB daily; uploads live in Cloudinary, so no media backup is needed.

## Static host security headers

The API only ever answers JSON, so Helmet's CSP is intentionally off in
`server/src/app.ts`; the API keeps Helmet's other defaults, including
`X-Content-Type-Options: nosniff`. The headers that apply to the app itself — the
Content-Security-Policy and the other static-host headers below — belong on the
static host that serves `client/dist`.

All of them live in `client/public/_headers`. Vite copies that file to
`client/dist/_headers` on `npm run build`, and Netlify and Cloudflare Pages read
`_headers` from the deploy root with no dashboard change:

```text
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://res.cloudinary.com; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()
```

Any other host sends the same values from its client location block; the API keeps
its own Helmet headers:

```nginx
location / {
  add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://res.cloudinary.com; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  add_header Permissions-Policy "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()" always;
  try_files $uri /index.html;
}
```

What each part of the CSP allows:

| Directive | Why |
| --- | --- |
| `default-src 'self'`, `script-src 'self'`, `font-src 'self' data:` | Vite bundles and hashes the JS, and `@fontsource` bundles the fonts. Vite inlines one small Manrope subset as a `data:` URL, so `data:` is required for fonts. No CDN, inline script or `eval` is needed. |
| `style-src 'self' 'unsafe-inline'` | Tailwind ships as a file, but React and Radix set `style` attributes at runtime. Drop `'unsafe-inline'` only after those are replaced by classes. |
| `img-src 'self' https://res.cloudinary.com` | Seeded demo SVGs and local uploads are first-party; `MEDIA_DRIVER=cloudinary` serves images from `res.cloudinary.com`. No `data:` or `blob:` image source exists in the build. |
| `connect-src 'self'` | The client only calls `/api`, which the reverse proxy keeps on the same origin. |
| `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` | No plugins, no `<base>` rewriting, forms and fetches stay first-party, and the app is not meant to be framed. |
| `upgrade-insecure-requests` | Forces TLS once the site is served over HTTPS. Remove it only for a deliberately plain-HTTP staging host. |

The companion headers:

| Header | Why |
| --- | --- |
| `X-Content-Type-Options: nosniff` | Stops browsers from MIME-sniffing a response into something executable. Vite already serves hashed assets with correct types; this pins that behaviour for older browsers. |
| `Referrer-Policy: strict-origin-when-cross-origin` | Sends the full path only to the same origin; links and cross-site requests (Cloudinary images, external links) carry the bare origin, so paths such as `/bookings/<id>` never leak. This is the modern default, pinned so a browser or proxy change cannot loosen it. |
| `Permissions-Policy: accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()` | The app uses none of these device APIs, so every feature is denied for the page and any embedded frame. Add a directive back only when a feature that needs it ships. |

`Strict-Transport-Security` is deliberately not in this file: it applies to the
whole origin, including the API and every subdomain, so set it once at the TLS
terminator or reverse proxy and only once HTTPS is permanent.

Verify a deploy:

```bash
curl -sI https://<origin>/ \
  | grep -iE 'content-security-policy|x-content-type-options|referrer-policy|permissions-policy'
```

All four headers must appear. Then load `/`, `/login`, a studio profile,
`/bookings` and `/admin` with DevTools open: the console must show no
`Refused to ...` or "Content Security Policy" messages, and the Network panel's
response headers must show `nosniff` on the JS and CSS assets. The headers are
static, so changing them means editing `_headers` and redeploying the client; the
API does not need a restart.
