# Oviyam

Photography discovery, booking and album fulfilment for Salem and the nearby
districts of Tamil Nadu — a MERN rebuild of the Oviyam product.

Customers find a verified studio, book a shoot, follow the album from proof to
handover, and confirm receipt. Studios, album designers, delivery partners and Oviyam
admin each get their own workspace over the same journey record.

The build also includes account profiles for customers, designers and delivery
partners; role queues with stage filters, due badges and tracking-copy; a token-only
pine/saffron theme in `client/src/styles/app.css`; and a compiled backend build
verified end to end by `npm run verify:build`.

## Quick start

```bash
npm install
cp .env.example .env      # set SESSION_PEPPER to any long random string
npm run seed              # demo data: 14 studio profiles (12 verified, 2 pending), 9 locations, bookings, albums
npm run dev               # API :4000 + web :5173
```

Open http://localhost:5173. Demo accounts (password `Demo@123`):

| Email | Role |
| --- | --- |
| `customer@oviyam.demo` | Customer |
| `photographer@oviyam.demo` | Studio (Karthik Photography) |
| `designer@oviyam.demo` | Album designer |
| `delivery@oviyam.demo` | Delivery partner |
| `admin@oviyam.demo` | Administrator |

## Verify a change

```bash
npm run typecheck   # shared + server + client
npm test            # 36 tests: 29 API + 4 docs-count + 3 palette checks (needs MongoDB running)
npm run test:e2e    # 9 Playwright smoke tests in Chrome (starts the dev server)
npm run build       # production build: API bundle (server/dist) + client (client/dist)
npm run verify:build # build, boot the compiled API, health-check it, and verify seed:dist on a throwaway DB
```

Run the compiled API with `npm start --workspace server` (port 4000, same env and
`server/storage`). `npm run seed:dist --workspace server` seeds from the bundle.

## Layout

| Path | What |
| --- | --- |
| `shared/` | Types, zod schemas, constants, booking and album state machines |
| `server/` | Express 5 API, Mongoose models, auth, media, mail, audit, seed, tests |
| `client/` | React 19 + Vite + Tailwind v4 app: public site and five role workspaces |
| `docs/` | Ten-document plan pack with Tamil summaries |

## The two rules the product is built around

1. Printing never starts before the customer approves the proof.
2. "Delivered" and "receipt confirmed" are separate facts; only the customer confirms receipt.

Both are enforced in the shared state machines, not just in the interface. See
[docs/06-workflow-rules.md](docs/06-workflow-rules.md).

Full documentation starts at [docs/README.md](docs/README.md).
