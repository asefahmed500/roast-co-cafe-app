# APPLICATION QA REPORT

Application: Roast & Co. (`cafey`) — Expo Router app (React Native Web) + Cloudflare Worker API (Hono) + D1
Environment: local Windows dev box, Worker on `http://127.0.0.1:8787`, built web bundle on `http://127.0.0.1:8082`
Browser: Chromium (real Chrome, `channel: chrome`, headed runs)
Automation: Playwright 1.65.1 + Vitest 4 (`@cloudflare/vitest-plugin`, Workers runtime + D1)

## Scope discovered

- **19 routes**: `/`, welcome 1–2, sign-in, sign-up, choose-café, home, menu, bag, profile, item detail, checkout, order tracking, order history, favourites, item-unavailable state.
- **9 modules**: auth/session, café selection, catalog (filter/search), cart + promo, checkout + payments (recorded), orders + live tracking, order history, favourites, loyalty/profile.
- **Backend**: 17 API endpoints, 8 D1 tables (`users, sessions, cafes, menu_items, promos, carts, orders, rate_limits`), PBKDF2 auth, opaque hashed sessions, D1 rate limiting, Zod validation, CORS + security headers.
- **Interactive elements**: every button, tab, radio, chip, input and stepper on every screen was exercised by the suites below and measured by the layout audit.

## Test results

| Suite | Cases | Passed | Failed |
| --- | --- | --- | --- |
| API integration (Workers runtime + D1) | 21 | 21 | 0 |
| Browser E2E (Playwright/Chrome) | 28 | 28 | 0 |
| Layout/a11y geometry audit (16 screens × 2 viewports) | 32 screen audits | 32 | 0 |
| TypeScript | - | clean | - |

Initial run of the new deep-QA suite surfaced **9 failures → 5 real app bugs fixed** (below) and 4 faulty test selectors of mine, which I corrected. Final run: all green.

### What the E2E suite covers
Onboarding, validation, duplicate accounts, invalid/valid login, session restore, tampered-token logout, protected-route redirects for all 9 guarded routes, account isolation (cart + favourites), café search/selection, menu filters/search/empty state, item detail options & pricing, cart CRUD (add, increment one of two identical drinks with different options, decrement to zero), promo apply/reject/remove, server cart persistence across refresh, checkout modes/time/payment/change-café, order placement → tracking → history, cart cleared, notifications with real orders, unknown item/order states, network-error states, offline catalog fallback, responsive layouts at 1440×1000 / 1366×768 / 768×1024 / 390×844, and a full-journey console-error guard (zero runtime errors).

### What the API suite covers
Health & seeds, validation issues, malformed JSON, register/login/duplicates, session invalidation, rate limiting (429), cart/promo persistence, option surcharges, loyalty updates, idempotent orders, café validation, server-side pricing, IDOR, 404s, CORS/security headers, cart-line identity, list limits.

## Bugs found and fixed

1. **HIGH — Cart line identity collision.** Two lines of the same drink with different options shared one id: the bag's stepper changed *both* lines, the list had duplicate React keys, and `PUT /api/cart` merged them server-side, silently losing one line's options and price on refresh. Fixed in `src/store/cart.tsx` (line identity = item + note + options; stepper targets the exact line) and `worker/src/lib/orders.ts` (`normalizeCartLines`). Regression covered by an API test and an E2E test.
2. **MEDIUM — Unknown item id showed the wrong product.** `/item/not-a-real-item` fell back to the first menu item (wrong name/price). Now shows an "Item unavailable" state with a route back to the menu.
3. **MEDIUM — Duplicate Checkout screen.** "Change café" from Checkout replaced the picker with a *second* checkout, stacking two screens (two "Pickup time" headings, confusing back stack). Now `router.dismissTo("/checkout")` returns to the existing screen.
4. **MEDIUM/UX — Bag tab had no bottom navigation**, unlike Home/Menu/Profile. Added.
5. **LOW/a11y — Sub-minimum tap targets and tiny labels**: product-card "Add" 32×30, menu-row add 34×34, chips/links 36 px tall, café search 38×38, compact steppers 26×26, 10 px badge and 10.5 px overline. Buttons now have 40–44 px targets with hit slop, and the audit reports zero issues.

## Blocked / not tested (documented, not failures)

- **Real payments** — no gateway exists; payment method is recorded (`pending` / `pay_at_counter`) by design.
- **Not implemented** (no provider/credentials): email verification, password reset, push/email notifications, roles/RBAC, staff fulfilment, refunds, reports/exports, file upload/download, AI features. Nothing was marked as passed for these.
- **Production deployment** — no explicit production URL was provided; testing targeted the local Worker + D1 with real HTTP, real database writes and real sessions. `wrangler.jsonc` D1 ids are placeholders until real databases are created.
- **Native iOS/Android shells** — no simulators on this machine; the shared code was tested through its React Native Web build.
- **Rate-limit lockout in the UI** was deliberately not exhausted (it would lock the test account); it is covered at API level (429).
- Favourites persist per user on the device (localStorage/SecureStore), not in D1 — existing documented behavior, verified to be per-account.

## Evidence artifacts

- `playwright-report/` — HTML report of the browser suite.
- `test-results/` — failure traces/screenshots (none on the final run) and `qa-screens/*.png` (18 screens) plus `qa-audit/audit.json` (layout geometry per screen/viewport).
- Commands: `npm test`, `npm run test:e2e` (headless) or `npx playwright test --headed`, `node scripts/qa-screenshots.mjs`, `node scripts/qa-layout-audit.mjs`.

## Severity roll-up

Critical: 0 · High: 1 (fixed) · Medium: 3 (fixed) · Low: 1 (fixed) · Open: 0

## FINAL STATUS: PASS

The application's implemented features work end-to-end through real browser interaction → frontend → API → D1 → response → UI update. Remaining gaps are unimplemented features and by-design limitations listed above, not defects.
