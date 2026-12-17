# Roast & Co. Team Console

The staff and admin web app for Roast & Co., built with Next.js 16 (App Router),
Tailwind CSS v4 and shadcn/ui. It talks to the Cloudflare Worker API in `../worker`
and shares its contracts from `../shared/types.ts`.

## Pages

- `/login` - team sign-in. Customer accounts are refused.
- `/dashboard` - today's orders, revenue, open orders, tables and top sellers.
- `/orders` - live order board with real status transitions and cancellation.
- `/pos` - counter POS: build a ticket, assign a table, take payment.
- `/menu` - admin-only menu CRUD (prices, categories, availability).
- `/tables` - tables and printable QR menus per café.

Roles come from the API (`customer` / `staff` / `admin`); staff see the floor
tools and only admins see menu management.

## Run

The API must be running first (`npm run worker:dev` in the repo root).

```bash
npm install
cp .env.example .env.local   # API + customer app URLs
npm run dev -- -p 3100       # http://localhost:3100
```

Seeded accounts (see the root README) use the password `Password123!`.

## Check

```bash
npm run build     # production build + type check
npm run lint
npx playwright test -c ../playwright.console.config.ts --headed   # from the repo root
```
