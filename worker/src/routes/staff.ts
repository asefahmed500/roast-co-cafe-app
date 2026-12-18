/** Staff floor operations: live order board, status transitions, tables, QR and stats. */
import { Hono } from "hono";
import qrcode from "qrcode-generator";
import type { AdminStatsDTO, StaffOrderDTO, TableDTO } from "../../../shared/types";
import {
  orderPaymentUpdateSchema,
  orderStatusUpdateSchema,
  staffOrderSchema,
  tableSchema,
  tableUpdateSchema,
} from "../../../shared/validation";
import { all, first, run, type D1Param, type OrderRow, type TableRow, type UserRow } from "../lib/db";
import { toOrderDTO, assertTransition, createOrder } from "../lib/orders";
import { toTableDTO } from "../lib/dto";
import { errors, parseOrThrow } from "../lib/errors";
import { jsonBody, requireAuth, requireRole, withTenant, type AppEnv, type AppContext } from "../lib/request";
import { assertCafeTenant, tenantOfCafe } from "../lib/tenant";

const OPEN_STATUSES = "('received','brewing','ready')";

const staff = new Hono<AppEnv>();

staff.use("*", requireAuth, requireRole("staff", "admin"), withTenant);

/** Loads an order only if it belongs to the actor's business (or they run the platform). */
async function orderForActor(c: AppContext, id: string): Promise<OrderRow> {
  const row = await first<OrderRow>(
    c.env.DB,
    `SELECT o.*, t.label AS table_label, u.name AS customer_name, u.email AS customer_email
       FROM orders o
       LEFT JOIN dining_tables t ON t.id = o.table_id
       JOIN users u ON u.id = o.user_id
      WHERE o.id = ?`,
    [id],
  );
  if (!row) throw errors.notFound("Order not found");
  const scope = c.get("tenantId");
  if (scope && (await tenantOfCafe(c.env.DB, row.cafe_id)) !== scope) {
    throw errors.notFound("Order not found");
  }
  return row;
}

/* -------------------------------- orders -------------------------------- */

staff.get("/orders", async (c) => {
  const cafeId = c.req.query("cafeId");
  const status = c.req.query("status");
  const limit = Math.min(100, Math.max(1, Number(c.req.query("limit") ?? 50) || 50));

  const conditions: string[] = [];
  const params: D1Param[] = [];
  const scope = c.get("tenantId");
  if (scope) {
    conditions.push("o.cafe_id IN (SELECT id FROM cafes WHERE tenant_id = ?)");
    params.push(scope);
  }
  if (cafeId) {
    await assertCafeTenant(c.env.DB, scope, cafeId);
    conditions.push("o.cafe_id = ?");
    params.push(cafeId);
  }
  if (status) {
    conditions.push("o.status = ?");
    params.push(status);
  }
  params.push(limit);

  const rows = await all<OrderRow>(
    c.env.DB,
    `SELECT o.*, t.label AS table_label, u.name AS customer_name, u.email AS customer_email
       FROM orders o
       LEFT JOIN dining_tables t ON t.id = o.table_id
       JOIN users u ON u.id = o.user_id
      ${conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""}
      ORDER BY o.created_at DESC LIMIT ?`,
    params,
  );
  const orders: StaffOrderDTO[] = rows.map((row) => ({
    ...toOrderDTO(row),
    customerName: row.customer_name ?? "Guest",
    customerEmail: row.customer_email ?? "",
  }));
  return c.json({ orders });
});

staff.get("/orders/:id", async (c) => {
  const row = await orderForActor(c, c.req.param("id"));
  const order: StaffOrderDTO = {
    ...toOrderDTO(row),
    customerName: row.customer_name ?? "Guest",
    customerEmail: row.customer_email ?? "",
  };
  return c.json({ order });
});

staff.patch("/orders/:id/status", async (c) => {
  const input = parseOrThrow(orderStatusUpdateSchema, await jsonBody(c));
  const id = c.req.param("id");
  const row = await orderForActor(c, id);

  assertTransition(row.status, input.status);
  // Each step records when it happened: this drives tracking and prep times.
  const now = new Date().toISOString();
  const sets = ["status = ?"];
  const params: D1Param[] = [input.status];
  if (input.status === "brewing") {
    sets.push("started_at = COALESCE(started_at, ?)");
    params.push(now);
  }
  if (input.status === "ready") {
    sets.push("ready_at = COALESCE(ready_at, ?)");
    params.push(now);
  }
  if (input.status === "picked_up") {
    sets.push("served_at = COALESCE(served_at, ?)");
    params.push(now);
  }
  params.push(id);
  await run(c.env.DB, `UPDATE orders SET ${sets.join(", ")} WHERE id = ?`, params);

  const updated = await first<OrderRow>(
    c.env.DB,
    `SELECT o.*, t.label AS table_label FROM orders o
       LEFT JOIN dining_tables t ON t.id = o.table_id WHERE o.id = ?`,
    [id],
  );
  return c.json({ order: toOrderDTO(updated!) });
});

/** The till records that money changed hands (no gateway is integrated). */
staff.patch("/orders/:id/payment", async (c) => {
  const input = parseOrThrow(orderPaymentUpdateSchema, await jsonBody(c));
  const id = c.req.param("id");
  const row = await orderForActor(c, id);
  if (row.status === "cancelled") throw errors.conflict("A cancelled order cannot be paid");

  const paymentStatus = input.paid ? "paid" : row.payment === "cash" ? "pay_at_counter" : "pending";
  await run(c.env.DB, "UPDATE orders SET payment_status = ?, paid_at = ? WHERE id = ?", [
    paymentStatus,
    input.paid ? new Date().toISOString() : null,
    id,
  ]);
  const updated = await first<OrderRow>(
    c.env.DB,
    `SELECT o.*, t.label AS table_label FROM orders o
       LEFT JOIN dining_tables t ON t.id = o.table_id WHERE o.id = ?`,
    [id],
  );
  return c.json({ order: toOrderDTO(updated!) });
});

/** Counter (POS) order taken by staff, optionally for a registered customer. */
staff.post("/orders", async (c) => {
  const input = parseOrThrow(staffOrderSchema, await jsonBody(c));
  await assertCafeTenant(c.env.DB, c.get("tenantId"), input.cafeId);
  const customer = input.customerEmail
    ? await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE email = ?", [input.customerEmail.toLowerCase().trim()])
    : await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE id = 'walk-in'", []);
  if (!customer) {
    throw errors.badRequest("No customer account with that email", [
      { path: "customerEmail", message: "Unknown customer" },
    ]);
  }
  const order = await createOrder(c.env.DB, customer.id, input, {
    awardLoyalty: customer.id !== "walk-in",
    source: "pos",
  });
  return c.json(order, 201);
});

/* -------------------------------- tables -------------------------------- */

staff.get("/tables", async (c) => {
  const cafeId = c.req.query("cafeId");
  const scope = c.get("tenantId");
  const conditions: string[] = [];
  const params: D1Param[] = [];
  if (cafeId) {
    await assertCafeTenant(c.env.DB, scope, cafeId);
    conditions.push("t.cafe_id = ?");
    params.push(cafeId);
  } else if (scope) {
    conditions.push("t.cafe_id IN (SELECT id FROM cafes WHERE tenant_id = ?)");
    params.push(scope);
  }
  const rows = await all<TableRow>(
    c.env.DB,
    `SELECT t.*,
            (SELECT COUNT(*) FROM orders o WHERE o.table_id = t.id AND o.status IN ${OPEN_STATUSES}) AS open_orders
       FROM dining_tables t
      ${conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""}
      ORDER BY t.cafe_id, t.label`,
    params,
  );
  return c.json<{ tables: TableDTO[] }>({ tables: rows.map(toTableDTO) });
});

staff.post("/tables", async (c) => {
  const input = parseOrThrow(tableSchema, await jsonBody(c));
  const cafe = await first<{ id: string }>(c.env.DB, "SELECT id FROM cafes WHERE id = ?", [input.cafeId]);
  if (!cafe) throw errors.badRequest("Unknown café", [{ path: "cafeId", message: "Unknown café" }]);
  await assertCafeTenant(c.env.DB, c.get("tenantId"), input.cafeId);

  const base = `${input.cafeId}-${input.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`.slice(0, 60);
  let qrToken = base;
  if (await first(c.env.DB, "SELECT id FROM dining_tables WHERE qr_token = ?", [qrToken])) {
    qrToken = `${base}-${crypto.randomUUID().slice(0, 4)}`;
  }

  const id = crypto.randomUUID();
  try {
    await run(
      c.env.DB,
      "INSERT INTO dining_tables (id, cafe_id, label, seats, qr_token, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)",
      [id, input.cafeId, input.label, input.seats ?? 2, qrToken, new Date().toISOString()],
    );
  } catch (error) {
    if (error instanceof Error && /UNIQUE/i.test(error.message)) {
      throw errors.conflict("A table with that name already exists at this café");
    }
    throw error;
  }
  const row = await first<TableRow>(c.env.DB, "SELECT * FROM dining_tables WHERE id = ?", [id]);
  return c.json<{ table: TableDTO }>({ table: toTableDTO(row!) }, 201);
});

staff.patch("/tables/:id", async (c) => {
  const input = parseOrThrow(tableUpdateSchema, await jsonBody(c));
  const id = c.req.param("id");
  const existing = await first<TableRow>(c.env.DB, "SELECT * FROM dining_tables WHERE id = ?", [id]);
  if (!existing) throw errors.notFound("Table not found");
  await assertCafeTenant(c.env.DB, c.get("tenantId"), existing.cafe_id);

  const sets: string[] = [];
  const params: D1Param[] = [];
  if (input.label !== undefined) {
    sets.push("label = ?");
    params.push(input.label);
  }
  if (input.seats !== undefined) {
    sets.push("seats = ?");
    params.push(input.seats);
  }
  if (input.active !== undefined) {
    sets.push("active = ?");
    params.push(input.active ? 1 : 0);
  }
  if (sets.length === 0) throw errors.badRequest("Nothing to update");

  params.push(id);
  try {
    await run(c.env.DB, `UPDATE dining_tables SET ${sets.join(", ")} WHERE id = ?`, params);
  } catch (error) {
    if (error instanceof Error && /UNIQUE/i.test(error.message)) {
      throw errors.conflict("A table with that name already exists at this café");
    }
    throw error;
  }
  const row = await first<TableRow>(c.env.DB, "SELECT * FROM dining_tables WHERE id = ?", [id]);
  return c.json<{ table: TableDTO }>({ table: toTableDTO(row!) });
});

staff.delete("/tables/:id", async (c) => {
  const id = c.req.param("id");
  const existing = await first<{ id: string; cafe_id: string }>(
    c.env.DB,
    "SELECT id, cafe_id FROM dining_tables WHERE id = ?",
    [id],
  );
  if (!existing) throw errors.notFound("Table not found");
  await assertCafeTenant(c.env.DB, c.get("tenantId"), existing.cafe_id);

  const open = await first<{ count: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS count FROM orders WHERE table_id = ? AND status IN ${OPEN_STATUSES}`,
    [id],
  );
  if ((open?.count ?? 0) > 0) throw errors.conflict("This table has open orders. Close them before deleting it.");

  await run(c.env.DB, "DELETE FROM dining_tables WHERE id = ?", [id]);
  return c.json({ ok: true });
});

/** Printable QR that opens the customer menu already tagged with this table. */
staff.get("/tables/:id/qr.svg", async (c) => {
  const row = await first<TableRow>(c.env.DB, "SELECT * FROM dining_tables WHERE id = ?", [c.req.param("id")]);
  if (!row) throw errors.notFound("Table not found");
  await assertCafeTenant(c.env.DB, c.get("tenantId"), row.cafe_id);

  const base = c.env.WEB_APP_URL || "http://127.0.0.1:8082";
  const url = `${base.replace(/\/$/, "")}/scan?t=${encodeURIComponent(row.qr_token)}`;
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  return c.body(qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true }), 200, {
    "Content-Type": "image/svg+xml",
    "Cache-Control": "public, max-age=300",
  });
});

/* --------------------------------- stats -------------------------------- */

staff.get("/stats", async (c) => {
  const cafeId = c.req.query("cafeId");
  const scope = c.get("tenantId");
  const conditions = ["created_at >= ?"];
  const params: D1Param[] = [new Date().toISOString().slice(0, 10)];
  if (cafeId) {
    await assertCafeTenant(c.env.DB, scope, cafeId);
    conditions.push("cafe_id = ?");
    params.push(cafeId);
  } else if (scope) {
    conditions.push("cafe_id IN (SELECT id FROM cafes WHERE tenant_id = ?)");
    params.push(scope);
  }
  const rows = await all<{ status: string; total: number; items: string }>(
    c.env.DB,
    `SELECT status, total, items FROM orders WHERE ${conditions.join(" AND ")}`,
    params,
  );

  let revenueToday = 0;
  let openOrders = 0;
  const itemTotals = new Map<string, number>();
  for (const row of rows) {
    if (row.status !== "cancelled") revenueToday += row.total;
    if (["received", "brewing", "ready"].includes(row.status)) openOrders += 1;
    try {
      const items = JSON.parse(row.items) as Array<{ name: string; qty: number }>;
      for (const item of items) itemTotals.set(item.name, (itemTotals.get(item.name) ?? 0) + item.qty);
    } catch {
      // A malformed snapshot must not break the dashboard.
    }
  }
  const tableRow = await first<{ count: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS count FROM dining_tables
      WHERE active = 1 ${cafeId ? "AND cafe_id = ?" : scope ? "AND cafe_id IN (SELECT id FROM cafes WHERE tenant_id = ?)" : ""}`,
    cafeId ? [cafeId] : scope ? [scope] : [],
  );

  const stats: AdminStatsDTO = {
    ordersToday: rows.length,
    revenueToday,
    openOrders,
    tables: tableRow?.count ?? 0,
    topItems: [...itemTotals.entries()]
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 3),
  };
  return c.json(stats);
});

export default staff;
