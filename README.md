# Roast & Co. — restaurant app

One backend, two clients:

| Surface | Stack | Folder |
| --- | --- | --- |
| Customer app (iOS / Android / web) | Expo Router · Gluestack UI v5 · NativeWind | `src/` |
| Admin, kitchen & counter console | Next.js 16 · shadcn/ui · Tailwind v4 | `team-console/` |
| API | Cloudflare Worker (Hono) · D1 · Zod | `worker/` |
| Shared contract | types, validation, pricing, loyalty | `shared/` |

The customer UI follows the 12-screen reference in `cafe-screens.html`.

## Many businesses, many outlets

One deployment serves many café businesses. Each business (a tenant) owns its
branches, menu, offers and team; orders and tables belong to a branch. Roles:

- **Platform admin** (the SaaS operator) — oversees every business, creates
  businesses and outlets, sees everything.
- **Admin** (business owner) — manages their menu, offers, team and outlets.
- **Staff** (waiter / barista) — works the kitchen, orders and counter at the
  outlet they are assigned to (or all outlets).
- **Customer** — orders from the app or a table QR at any outlet.

The console's outlet picker in the header scopes the session: menu availability
("86" an item at one outlet), offers (a promo can target a single outlet or
all), orders, tables, kitchen and stats.

## How an order flows

1. A customer scans the table QR (`/scan?t=<token>`) or opens the app and
   orders from the menu. Waiters can also take the order at the till.
2. The order is created by the Worker and appears instantly on the web
   console's **Kitchen** board (`/kitchen`), grouped into *New tickets →
   Preparing → Ready*.
3. Kitchen staff advance it (`received → brewing → ready → picked_up`) or
   cancel it. The customer's tracking screen follows along, and the floor
   marks it served.

## Run locally

```bash
npm install
cd team-console && npm install && cd ..

# Terminal 1 — API on http://127.0.0.1:8787
npm run db:migrate:local
npm run worker:dev

# Terminal 2 — customer app (web on :8081, or press i / a)
npm start

# Terminal 3 — team console on http://localhost:3000
cd team-console && npm run dev
```

The physical device / Android emulator need `EXPO_PUBLIC_API_URL` pointing at
your machine (see `.env.example`).

## Demo accounts (seeded by `worker/migrations/0001_init.sql`)

| Who | Email | Password |
| --- | --- | --- |
| Customer | `maya@roastco.app` | `Password123!` |
| Staff (Roast & Co.) | `staff@roastco.app` | `Password123!` |
| Staff (Harbor Coffee) | `harbor@roastco.app` | `Password123!` |
| Admin (Roast & Co.) | `admin@roastco.app` | `Password123!` |
| Platform admin | `platform@roastco.app` | `Password123!` |

The customer app's **Explore demo account** button signs into the customer
account with a stocked cart.

## Checks

```bash
npm run typecheck                  # app + Worker + shared
npm test                           # API integration tests (Workers runtime + D1)
npm run web:export                 # production web bundle of the customer app
cd team-console && npm run lint && npm run build
npm run smoke                      # browser E2E across app → API → console
npm run browser-check              # deeper browser pass: both surfaces, 15 checks
```

`scripts/browser-check.mjs` walks the customer app (onboarding, demo sign-in,
café choice, search, item options, bag, checkout, tracking, history, profile)
and the console (dashboard, kitchen advance, orders, POS ticket with options,
tables QR, admin menu create/archive), saving screenshots to
`test-results/browser-check/`.

`scripts/smoke.mjs` drives real Chrome through: onboarding, demo sign-in,
café choice, browsing, add to bag, checkout, order tracking, staff sign-in,
the kitchen board advancing an order, a table-QR scan and admin menu access.
It expects the API (`:8787`), the web app (`:8082`, `npx serve dist --single`)
and the console (`:3000`) to be running.

## API

Public: `GET /api/health`, `GET /api/menu`, `GET /api/menu/:id`,
`GET /api/cafes`, `GET /api/promos/:code`, `GET /api/tables/:qrToken`,
`POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo`.

Signed in: `GET /api/auth/me`, `POST /api/auth/logout`, `GET|PUT /api/cart`,
`POST|GET /api/orders`, `GET /api/orders/:id`.

Staff (`staff`/`admin` role): `GET /api/staff/orders`, `GET /api/staff/orders/:id`,
`PATCH /api/staff/orders/:id/status`, `POST /api/staff/orders`,
`GET|POST /api/staff/tables`, `PATCH|DELETE /api/staff/tables/:id`,
`GET /api/staff/tables/:id/qr.svg`, `GET /api/staff/stats`.

Admin: `GET|POST /api/admin/menu`, `PUT|DELETE /api/admin/menu/:id`.

Machine POS: `POST /api/pos/orders` with the `X-POS-Key` shared secret.

## Security notes

- PBKDF2-SHA256 (210k iterations, per-user salt) password hashes.
- Opaque 256-bit session tokens; only their SHA-256 is stored, with expiry.
- Server-side pricing: client prices are ignored.
- Zod validation on every body, D1-backed rate limiting on auth/cart/order.
- Security headers and configurable CORS on `/api/*`.

Payments are recorded, not charged (no gateway is configured). Email
verification, password reset and push notifications are not implemented.
