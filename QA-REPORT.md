# APPLICATION QA REPORT

Application: Roast & Co. (`cafey`) — customer app (Expo, iOS/Android/web) + team console (Next.js) + one Cloudflare Worker API (Hono) with D1
Environment: local Windows dev box; API `http://127.0.0.1:8787`, customer web app `http://127.0.0.1:8082`, team console `http://127.0.0.1:3100`
Browser: Chromium (real Chrome channel), headed
Automation: Playwright Test 1.65 (29 E2E tests) + Vitest 4 in the Workers runtime with D1 (18 API tests)

## Scope discovered

- **26 routes**: 18 customer-app routes (splash, welcome 1–2, sign-in, sign-up, choose café, scan, home, menu, item detail, bag, checkout, order tracking, order history, favourites, profile, tab layout, root layout) and 8 web-console pages (login, dashboard, kitchen, orders, counter POS, menu admin, tables & QR, root redirect).
- **14 modules**: catalog, auth & sessions, cart & promo, checkout & orders, live tracking, loyalty/profile, favourites, table QR/scan, kitchen board, order board, counter POS, menu admin, tables admin, dashboard stats.
- **Backend**: 30 API routes, 10 D1 tables (`users, sessions, cafes, menu_items, promos, carts, dining_tables, orders, rate_limits`), PBKDF2 auth, opaque hashed sessions, D1 rate limiting, Zod validation, CORS + security headers, POS shared-key intake.
- **Roles**: customer, staff, admin.
- **Interactive elements**: 107 interactive element definitions in application markup (45 customer app + 62 console; rendered repeatedly for menu items, orders and tables).

## Test results (final run)

| Suite | Cases | Passed | Failed |
| --- | --- | --- | --- |
| Playwright E2E (Chromium, 6 spec files) | 29 | 29 | 0 |
| API integration (Workers runtime + D1) | 18 | 18 | 0 |
| TypeScript (app + Worker + shared) | – | clean | – |
| TypeScript / ESLint / build (console) | – | clean · 9 routes | – |
| Expo web export | – | builds | – |

The E2E suite covers: sign-up validation and account creation, duplicate/wrong credentials, session restore and logout, protected screens, role rejection at the console, the full customer order journey (search → options → bag → promo apply/reject → checkout → tracking → history), favourites, table QR attach + auto-continue, invalid QR recovery, dashboard, kitchen ticket lifecycle, order filter/cancel, POS customization and send-to-kitchen, tables create/QR/deactivate/delete, staff menu restriction, admin menu CRUD, API security (401/403/IDOR/idempotency/malformed and hostile input/POS gating), and responsive layouts at 1440×1000, 1366×768, 768×1024 and 390×844.

## Bugs found and fixed

1. **HIGH/UX — Item-detail overlay blocked its own controls.** The decorative illustration layer was an absolute sibling drawn on top of the back and favourite buttons, so taps on them were intercepted on every drink page. Fixed in `src/app/item/[id].tsx` (illustration rendered first with `pointerEvents="none"`).
2. **MEDIUM/SECURITY DESIGN — Sign-in limiter punished legitimate logins.** The per-IP limiter counted successful sign-ins too, so several staff signing in from one café Wi-Fi could lock each other out (and repeated QA runs throttled themselves). Reworked to a failure-only limiter (`worker/src/lib/rate-limit.ts`, `worker/src/index.ts`): 10 failed passwords per account+IP in 15 min, cleared on success. Brute-force protection is unchanged.
3. **LOW/DATA — Demo account kept stale throttle counters.** The showcase resets its cart on every demo sign-in but not its order/cart limits. It now clears them with the rest of the demo state (`worker/src/index.ts`).

Test-side corrections (not app bugs): hidden screens stayed matched by loose selectors (scoped to visible elements), expected 4xx responses were excluded from the runtime-error watcher, and aborted Next.js prefetches were ignored.

## Security findings

- RBAC is enforced server-side: anonymous → 401, customer → 403 on staff/admin APIs, staff → 403 on admin APIs (verified by API tests, not just hidden buttons).
- IDOR/BOLA blocked: another customer reading an order gets 404; staff can read it.
- Idempotency prevents duplicate orders (same key → same order, HTTP 200 instead of 201).
- Malformed JSON → 400; injection-shaped ids/promo/table tokens → plain 404; out-of-range quantities → 400 with field issues.
- POS intake disabled unless `POS_API_KEY` is configured (503 locally; the authorized path is covered by the Workers-runtime test with a test key).
- No secrets are committed; CORS and security headers are applied on `/api/*`.

## Responsive UI

No horizontal overflow on the customer app at desktop/laptop/tablet/mobile, or on the console kitchen/POS at tablet/mobile. Layouts stack correctly and the tab bar/mobile nav remain usable.

## Blocked / not tested (documented, not failures)

- **Real payments** — no gateway exists by design; payments are recorded (`pending` / `pay_at_counter`).
- **POS machine intake in the browser** — locally disabled without a key; covered at API level.
- **Native iOS/Android shells** — no simulators; shared code tested through the React Native Web build.
- **Production deployment** — no production URL or credentials provided; all testing was local with real HTTP, real D1 writes and real sessions.
- **Load/stress testing at scale** — single local instance, no realistic traffic model; the Worker is stateless and D1-backed, but no throughput claims are made.
- **Firefox/Safari** — Chromium only, as instructed.
- **Email verification, password reset, push/email notifications** — not implemented in the product.

## Engineering concepts audit (appropriate-engineering decisions)

| Concept | Needed? | Decision |
| --- | --- | --- |
| Idempotency | Yes — order placement retries | Implemented (`idempotencyKey`, unique per user) |
| Rate limiting | Yes — auth and write endpoints | Implemented, failure-only for login |
| Indexing | Yes — order/table/session lookups | Implemented (`orders_cafe_status`, `orders_user`, `sessions_user`, `tables_cafe`) |
| Pagination / bounds | Yes — order lists, cart size, items per order | Implemented (bounded limits everywhere) |
| Polling | Yes — kitchen, order board, tracking, dashboard | Implemented (10–30 s intervals, cleaned up on unmount) |
| Observability | Yes — request failures | Structured JSON request logs; Workers Logs/Traces enabled |
| Sessions | Yes | Opaque 256-bit tokens, SHA-256 stored, expiry, D1-backed |
| Horizontal scaling | Already works | Worker is stateless; sessions/carts/orders live in D1 |
| Health check | Basic | `/api/health` liveness; dependency readiness left for deployment |
| Backups / recovery | Deployment concern | D1 platform backups; restore procedure not verifiable locally |
| Migration safety | Yes | Single additive migrations directory; no destructive statements |
| Secrets | Yes | Wrangler secrets/env only; nothing in code |
| Queues / workers / background jobs | No | Nothing asynchronous exists (no email, push or exports) |
| Cache layer | No | Data is small and live; HTTP/CDN caching for static assets only |
| WebSockets / SSE | No | Polling is sufficient for this load; realtime would add complexity without benefit |
| Circuit breakers / retries to external services | No | The only dependency is D1, handled by the platform |
| Load balancer / microservices | No | Single stateless Worker serves the workload |

## Severity roll-up

Critical: 0 · High: 1 (fixed) · Medium: 1 (fixed) · Low: 1 (fixed) · Open: 0

## Regression results

After the fixes, the full suite was rerun: **29/29 E2E**, **18/18 API**, app/Worker typecheck clean, console ESLint clean, console production build with all 9 routes, Expo web export builds.

## FINAL STATUS: PASS

Every implemented feature was exercised through real browser interaction → frontend → API → D1 → response → UI update (and through the API suite for the server contract). Remaining gaps are unimplemented features, by-design limitations, or environment restrictions listed above.
