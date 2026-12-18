import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type {
  AuthResponse,
  CafeDTO,
  CartDTO,
  CartLineInput,
  DemoResponse,
  MenuItemDTO,
  OrderDTO,
  PromoDTO,
  ScannedTableDTO,
} from "../../shared/types";
import { cartSchema, createOrderSchema, loginSchema, registerSchema } from "../../shared/validation";
import { bearerToken, createSession, destroySession, hashPassword, userForToken, verifyPassword } from "./lib/auth";
import { all, first, run, type MenuRow, type OrderRow, type UserRow } from "./lib/db";
import { toMenuDTO, toUserDTO } from "./lib/dto";
import { ApiError, errors, parseOrThrow } from "./lib/errors";
import { createOrder, normalizeCartLines, toOrderDTO } from "./lib/orders";
import { allow, clearFailures, recordFailure, tooManyFailures } from "./lib/rate-limit";
import { clientIp, jsonBody, requireAuth, type AppEnv } from "./lib/request";
import adminMenuRoutes from "./routes/admin";
import staffRoutes from "./routes/staff";
import posRoutes from "./routes/pos";
import teamRoutes from "./routes/team";
import promoRoutes from "./routes/promos";
import platformRoutes from "./routes/platform";

const app = new Hono<AppEnv>();

const DEMO_EMAIL = "maya@roastco.app";
const DEMO_FAVORITES = ["caramel-latte", "butter-croissant"];
const DEMO_CART: CartLineInput[] = [
  { id: "caramel-latte", qty: 2, note: "M · Whole milk", options: { size: "M", milk: "Whole" } },
  { id: "butter-croissant", qty: 1, note: "Warmed", options: { size: "M", milk: "Whole" } },
];

/* ----------------------------- middleware ----------------------------- */

app.use("*", async (c, next) => {
  const start = Date.now();
  await next();
  const url = new URL(c.req.url);
  console.log(
    JSON.stringify({
      message: "request",
      method: c.req.method,
      path: url.pathname,
      status: c.res.status,
      ms: Date.now() - start,
    }),
  );
});

app.use("/api/*", secureHeaders());
app.use(
  "/api/*",
  cors({
    origin: (origin, c) => {
      const configured = c.env.ALLOWED_ORIGIN ?? "*";
      if (configured === "*") return "*";
      const allowed = configured.split(",").map((value: string) => value.trim());
      return origin && allowed.includes(origin) ? origin : (allowed[0] ?? "*");
    },
    allowHeaders: ["Content-Type", "Authorization", "CF-Connecting-IP", "X-POS-Key"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    maxAge: 86_400,
  }),
);

/* -------------------------------- routes ------------------------------- */

app.get("/", (c) =>
  c.json({ service: "roast-co-api", status: "ok", health: "/api/health", app: c.env.APP_NAME }),
);

app.get("/api/health", (c) =>
  c.json({ ok: true, service: "roast-co-api", now: new Date().toISOString() }),
);

/** Readiness: unlike liveness, this proves the database is reachable. */
app.get("/api/ready", async (c) => {
  try {
    await first(c.env.DB, "SELECT 1 AS ok", []);
    return c.json({ ok: true, db: "up" });
  } catch {
    return c.json({ ok: false, db: "down" }, 503);
  }
});

app.post("/api/auth/register", async (c) => {
  if (!(await allow(c.env.DB, `register:${clientIp(c)}`, 8, 3_600_000))) throw errors.tooMany();
  const input = parseOrThrow(registerSchema, await jsonBody(c));
  const email = input.email.toLowerCase().trim();
  const existing = await first<UserRow>(c.env.DB, "SELECT id FROM users WHERE email = ?", [email]);
  if (existing) throw errors.conflict("An account with this email already exists");

  const id = crypto.randomUUID();
  await run(
    c.env.DB,
    `INSERT INTO users (id, email, name, password_hash, points, tier, coffee_stamps, created_at)
     VALUES (?, ?, ?, ?, 0, 'Bronze', 0, ?)`,
    [id, email, input.name, await hashPassword(input.password), new Date().toISOString()],
  );
  const token = await createSession(c.env.DB, id, Number(c.env.SESSION_TTL_DAYS ?? 7));
  const user = await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE id = ?", [id]);
  return c.json<AuthResponse>({ token, user: toUserDTO(user!) }, 201);
});

app.post("/api/auth/login", async (c) => {
  const input = parseOrThrow(loginSchema, await jsonBody(c));
  // Failures only: several staff on one café Wi-Fi must not lock each other
  // out, while 10 wrong passwords on one account still stop the attack.
  const limitKey = `login:${clientIp(c)}:${input.email}`;
  if (await tooManyFailures(c.env.DB, limitKey, 10, 900_000)) throw errors.tooMany();

  const user = await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE email = ?", [
    input.email.toLowerCase().trim(),
  ]);
  // Always run the expensive check so missing users don't leak via timing.
  const valid = await verifyPassword(input.password, user?.password_hash ?? "$invalid$0$$");
  if (!user || !valid) {
    await recordFailure(c.env.DB, limitKey, 900_000);
    throw errors.unauthorized("Email or password is incorrect");
  }
  if (user.active !== 1) throw errors.forbidden("This account has been deactivated. Ask an admin to reactivate it.");
  await clearFailures(c.env.DB, limitKey);

  const token = await createSession(c.env.DB, user.id, Number(c.env.SESSION_TTL_DAYS ?? 7));
  return c.json<AuthResponse>({ token, user: toUserDTO(user) });
});

/** One-click demo session for the showcase account, with a stocked cart. */
app.post("/api/auth/demo", async (c) => {
  if (c.env.DEMO_ENABLED !== "true") throw errors.notFound("Demo access is disabled");
  if (!(await allow(c.env.DB, `demo:${clientIp(c)}`, 20, 900_000))) throw errors.tooMany();

  const user = await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE email = ?", [DEMO_EMAIL]);
  if (!user) throw errors.notFound("Demo account is not available");

  await run(
    c.env.DB,
    `INSERT INTO carts (user_id, data, promo_code, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, promo_code = excluded.promo_code, updated_at = excluded.updated_at`,
    [user.id, JSON.stringify(DEMO_CART), "COFFEE10", new Date().toISOString()],
  );
  // The showcase resets completely, including its own throttle counters.
  await run(c.env.DB, "DELETE FROM rate_limits WHERE key IN (?, ?, ?)", [
    `order:${user.id}`,
    `cart:${user.id}`,
    `login:local:${user.email}`,
  ]);
  const token = await createSession(c.env.DB, user.id, Number(c.env.SESSION_TTL_DAYS ?? 7));
  return c.json<DemoResponse>({
    token,
    user: toUserDTO(user),
    // Favourites live on the device, so the demo seeds them client-side.
    favorites: DEMO_FAVORITES,
    featuredOrderId: "order-demo-1",
  });
});

app.get("/api/auth/me", requireAuth, (c) =>
  c.json<{ user: ReturnType<typeof toUserDTO> }>({ user: toUserDTO(c.get("user")!) }),
);

app.post("/api/auth/logout", requireAuth, async (c) => {
  await destroySession(c.env.DB, bearerToken(c.req.header("Authorization"))!);
  return c.json({ ok: true });
});

app.get("/api/menu", async (c) => {
  const category = c.req.query("category");
  const cafeId = c.req.query("cafeId");
  const conditions = ["active = 1"];
  const params: string[] = [];
  if (category) {
    conditions.push("category = ?");
    params.push(category);
  }
  if (cafeId) {
    // An outlet can mark an item unavailable ("86") without touching the menu.
    conditions.push(
      "id NOT IN (SELECT item_id FROM menu_availability WHERE cafe_id = ? AND available = 0)",
    );
    params.push(cafeId);
    // Each business has its own menu.
    conditions.push("tenant_id = (SELECT tenant_id FROM cafes WHERE id = ?)");
    params.push(cafeId);
  }
  const rows = await all<MenuRow>(
    c.env.DB,
    `SELECT * FROM menu_items WHERE ${conditions.join(" AND ")} ORDER BY sort_order`,
    params,
  );
  return c.json<{ items: MenuItemDTO[] }>({ items: rows.map(toMenuDTO) });
});

app.get("/api/menu/:id", async (c) => {
  const row = await first<MenuRow>(c.env.DB, "SELECT * FROM menu_items WHERE id = ? AND active = 1", [
    c.req.param("id"),
  ]);
  if (!row) throw errors.notFound("Menu item not found");
  return c.json<{ item: MenuItemDTO }>({ item: toMenuDTO(row) });
});

app.get("/api/cafes", async (c) => {
  // Team members only see their own business's outlets; customers see all.
  const token = bearerToken(c.req.header("Authorization"));
  const viewer = token ? await userForToken(c.env.DB, token) : null;
  const tenantId = viewer && viewer.platform_admin !== 1 ? viewer.tenant_id : null;
  const rows = await all<CafeDTO>(
    c.env.DB,
    `SELECT id, name, address, distance, open_until AS openUntil, tint FROM cafes
      ${tenantId ? "WHERE tenant_id = ?" : ""} ORDER BY sort_order`,
    tenantId ? [tenantId] : [],
  );
  return c.json<{ cafes: CafeDTO[] }>({ cafes: rows });
});

app.get("/api/promos/:code", async (c) => {
  const cafeId = c.req.query("cafeId");
  const promo = await first<PromoDTO>(
    c.env.DB,
    `SELECT code, percent, cafe_id AS cafeId FROM promos
      WHERE code = ? AND active = 1 AND (cafe_id IS NULL OR cafe_id = ?)
        ${cafeId ? "AND tenant_id = (SELECT tenant_id FROM cafes WHERE id = ?)" : ""}`,
    cafeId ? [c.req.param("code").toUpperCase(), cafeId, cafeId] : [c.req.param("code").toUpperCase(), ""],
  );
  if (!promo) throw errors.notFound("That promo code is not valid");
  return c.json<{ promo: PromoDTO }>({ promo });
});

/** Public lookup behind a table's QR code. */
app.get("/api/tables/:qrToken", async (c) => {
  const row = await first<{
    id: string;
    label: string;
    seats: number;
    cafe_id: string;
    cafe_name: string;
  }>(
    c.env.DB,
    `SELECT t.id, t.label, t.seats, t.cafe_id, caf.name AS cafe_name
       FROM dining_tables t JOIN cafes caf ON caf.id = t.cafe_id
      WHERE t.qr_token = ? AND t.active = 1`,
    [c.req.param("qrToken")],
  );
  if (!row) throw errors.notFound("This table link is no longer active");
  const table: ScannedTableDTO = {
    id: row.id,
    label: row.label,
    seats: row.seats,
    cafeId: row.cafe_id,
    cafeName: row.cafe_name,
  };
  return c.json({ table });
});

app.get("/api/cart", requireAuth, async (c) => {
  const row = await first<{ data: string; updated_at: string; promo_code: string | null }>(
    c.env.DB,
    "SELECT data, updated_at, promo_code FROM carts WHERE user_id = ?",
    [c.get("user")!.id],
  );
  let lines: CartLineInput[] = [];
  try {
    lines = row ? (JSON.parse(row.data) as CartLineInput[]) : [];
  } catch {
    lines = [];
  }
  const payload: CartDTO = {
    lines,
    promoCode: row?.promo_code ?? null,
    updatedAt: row?.updated_at ?? null,
  };
  return c.json<CartDTO>(payload);
});

app.put("/api/cart", requireAuth, async (c) => {
  if (!(await allow(c.env.DB, `cart:${c.get("user")!.id}`, 120, 3_600_000))) throw errors.tooMany();
  const input = parseOrThrow(cartSchema, await jsonBody(c));
  const lines = normalizeCartLines(input.lines);
  const promoCode = input.promoCode ?? null;
  const updatedAt = new Date().toISOString();
  await run(
    c.env.DB,
    `INSERT INTO carts (user_id, data, promo_code, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, promo_code = excluded.promo_code, updated_at = excluded.updated_at`,
    [c.get("user")!.id, JSON.stringify(lines), promoCode, updatedAt],
  );
  return c.json<CartDTO>({ lines, promoCode, updatedAt });
});

app.post("/api/orders", requireAuth, async (c) => {
  if (!(await allow(c.env.DB, `order:${c.get("user")!.id}`, 20, 3_600_000))) throw errors.tooMany();
  const input = parseOrThrow(createOrderSchema, await jsonBody(c));
  if (input.idempotencyKey) {
    const existing = await first<OrderRow>(
      c.env.DB,
      "SELECT * FROM orders WHERE idempotency_key = ? AND user_id = ?",
      [input.idempotencyKey, c.get("user")!.id],
    );
    if (existing) return c.json<OrderDTO>(toOrderDTO(existing), 200);
  }
  const order = await createOrder(c.env.DB, c.get("user")!.id, input, {
    source: input.tableId ? "qr" : "app",
  });
  return c.json<OrderDTO>(order, 201);
});

app.get("/api/orders", requireAuth, async (c) => {
  const limit = Math.min(50, Math.max(1, Number(c.req.query("limit") ?? 50) || 50));
  const rows = await all<OrderRow>(
    c.env.DB,
    `SELECT o.*, t.label AS table_label FROM orders o
       LEFT JOIN dining_tables t ON t.id = o.table_id
      WHERE o.user_id = ? ORDER BY o.created_at DESC LIMIT ?`,
    [c.get("user")!.id, limit],
  );
  return c.json<{ orders: OrderDTO[] }>({ orders: rows.map(toOrderDTO) });
});

app.get("/api/orders/:id", requireAuth, async (c) => {
  const row = await first<OrderRow>(
    c.env.DB,
    `SELECT o.*, t.label AS table_label FROM orders o
       LEFT JOIN dining_tables t ON t.id = o.table_id
      WHERE o.id = ?`,
    [c.req.param("id")],
  );
  if (!row || row.user_id !== c.get("user")!.id) throw errors.notFound("Order not found");
  return c.json<{ order: OrderDTO }>({ order: toOrderDTO(row) });
});

/** Customers may cancel their own order, but only before the kitchen starts. */
app.post("/api/orders/:id/cancel", requireAuth, async (c) => {
  const row = await first<OrderRow>(c.env.DB, "SELECT * FROM orders WHERE id = ?", [c.req.param("id")]);
  if (!row || row.user_id !== c.get("user")!.id) throw errors.notFound("Order not found");
  if (row.status !== "received") {
    throw errors.conflict("The kitchen already started this order, so it can no longer be cancelled");
  }
  await run(c.env.DB, "UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'received'", [row.id]);
  const updated = await first<OrderRow>(c.env.DB, "SELECT * FROM orders WHERE id = ?", [row.id]);
  return c.json<{ order: OrderDTO }>({ order: toOrderDTO(updated!) });
});

/* ------------------------- team & partner routes ------------------------ */

app.route("/api/admin/menu", adminMenuRoutes);
app.route("/api/admin/team", teamRoutes);
app.route("/api/admin/promos", promoRoutes);
app.route("/api/platform", platformRoutes);
app.route("/api/staff", staffRoutes);
app.route("/api/pos", posRoutes);

/* ---------------------------- error handling --------------------------- */

app.notFound((c) => c.json({ error: { code: "NOT_FOUND", message: "Endpoint not found" } }, 404));

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.issues ? { issues: err.issues } : {}),
        },
      },
      err.status as 400,
    );
  }
  console.error(
    JSON.stringify({
      message: "unhandled error",
      error: err instanceof Error ? err.message : String(err),
      path: new URL(c.req.url).pathname,
    }),
  );
  return c.json({ error: { code: "INTERNAL", message: "Something went wrong on our end" } }, 500);
});

export default app;
