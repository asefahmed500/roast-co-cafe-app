/** Order creation, DTO mapping and the floor's status state machine. */
import type {
  CreateOrderInput,
  OrderDTO,
  OrderItemDTO,
  OrderStatus,
  PosSource,
} from "../../../shared/types";
import { unitPriceFor } from "../../../shared/pricing";
import { POINTS_PER_TAKA, pointsToTaka, REDEEM_STEP, TAKA_PER_POINT } from "../../../shared/loyalty";
import { all, first, type MenuRow, type OrderRow } from "./db";
import { errors } from "./errors";

const ETA_BY_SLOT: Record<string, number> = { ASAP: 10, "15 min": 15, "30 min": 30 };

/** Time-based only; the status itself is driven by kitchen staff. */
function minutesLeftFor(createdAt: string, etaMinutes: number): number {
  const elapsed = Math.max(0, (Date.now() - Date.parse(createdAt)) / 60_000);
  return Math.max(0, Math.ceil(etaMinutes - elapsed));
}

function parseItems(blob: string): OrderItemDTO[] {
  try {
    const parsed = JSON.parse(blob);
    return Array.isArray(parsed) ? (parsed as OrderItemDTO[]) : [];
  } catch {
    return [];
  }
}

export function toOrderDTO(row: OrderRow): OrderDTO {
  const status = (row.status ?? "received") as OrderStatus;
  const finished = status === "picked_up" || status === "cancelled";
  const paymentStatus =
    row.payment_status === "paid"
      ? "paid"
      : row.payment_status === "pay_at_counter"
        ? "pay_at_counter"
        : "pending";
  return {
    id: row.id,
    orderNumber: row.order_number,
    status,
    items: parseItems(row.items),
    subtotal: row.subtotal,
    discount: row.discount,
    total: row.total,
    promoCode: row.promo_code,
    paymentStatus,
    cafeId: row.cafe_id,
    mode: row.mode as OrderDTO["mode"],
    payment: row.payment as OrderDTO["payment"],
    timeSlot: row.time_slot,
    etaMinutes: row.eta_minutes,
    minutesLeft: finished ? 0 : minutesLeftFor(row.created_at, row.eta_minutes),
    createdAt: row.created_at,
    tableId: row.table_id ?? null,
    tableLabel: row.table_label ?? null,
    posSource: (row.pos_source as PosSource) ?? "app",
    note: row.note ?? null,
    redeemPoints: row.redeem_points ?? 0,
    pointsDiscount: row.points_discount ?? 0,
    startedAt: row.started_at ?? null,
    readyAt: row.ready_at ?? null,
    servedAt: row.served_at ?? null,
    paidAt: row.paid_at ?? null,
  };
}

/** Prices are always recomputed server-side from the menu table. */
export async function createOrder(
  db: D1Database,
  userId: string,
  input: CreateOrderInput,
  options: { awardLoyalty?: boolean; source?: PosSource } = {},
): Promise<OrderDTO> {
  const wanted = [...new Set(input.items.filter((line) => line.qty > 0).map((line) => line.id))];
  if (wanted.length === 0) throw errors.badRequest("Your bag is empty");

  const placeholders = wanted.map(() => "?").join(",");
  const menuRows = await all<MenuRow>(
    db,
    `SELECT id, name, price, category FROM menu_items WHERE active = 1 AND id IN (${placeholders})`,
    wanted,
  );
  const byId = new Map(menuRows.map((row) => [row.id, row]));
  if (byId.size !== wanted.length) throw errors.badRequest("One or more items are no longer available");

  const cafe = await first<{ id: string }>(db, "SELECT id FROM cafes WHERE id = ?", [input.cafeId]);
  if (!cafe) throw errors.badRequest("That café is not available", [{ path: "cafeId", message: "Unknown café" }]);

  let tableLabel: string | null = null;
  if (input.tableId) {
    const table = await first<{ id: string; label: string; cafe_id: string; active: number }>(
      db,
      "SELECT id, label, cafe_id, active FROM dining_tables WHERE id = ?",
      [input.tableId],
    );
    if (!table || !table.active || table.cafe_id !== input.cafeId) {
      throw errors.badRequest("That table is not available at this café", [
        { path: "tableId", message: "Unknown table" },
      ]);
    }
    tableLabel = table.label;
  }

  const items: OrderItemDTO[] = input.items
    .filter((line) => line.qty > 0)
    .map((line) => {
      const menu = byId.get(line.id)!;
      // Size/milk surcharges only apply to drinks, never to bakery items.
      const options = menu.category === "Bakery" ? undefined : line.options;
      return {
        id: menu.id,
        name: menu.name,
        qty: line.qty,
        note: line.note,
        price: unitPriceFor(menu.price, options),
      };
    });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  let percent = 0;
  let promoCode: string | null = null;
  if (input.promoCode) {
    const promo = await first<{ code: string; percent: number }>(
      db,
      `SELECT code, percent FROM promos
        WHERE code = ? AND active = 1 AND (cafe_id IS NULL OR cafe_id = ?)
          AND tenant_id = (SELECT tenant_id FROM cafes WHERE id = ?)`,
      [input.promoCode.toUpperCase(), input.cafeId, input.cafeId],
    );
    if (!promo) {
      throw errors.badRequest("That promo code is not valid", [{ path: "promoCode", message: "Invalid promo code" }]);
    }
    percent = promo.percent;
    promoCode = promo.code;
  }

  const discount = Math.round((subtotal * percent) / 100);

  // Loyalty redemption: validated against the stored balance, capped by the bill.
  const requestedPoints = input.redeemPoints ?? 0;
  let redeemPoints = 0;
  let pointsDiscount = 0;
  if (requestedPoints > 0) {
    if (requestedPoints % REDEEM_STEP !== 0) {
      throw errors.badRequest(`Redeem points in steps of ${REDEEM_STEP}`, [
        { path: "redeemPoints", message: `Use a multiple of ${REDEEM_STEP}` },
      ]);
    }
    const account = await first<{ points: number }>(db, "SELECT points FROM users WHERE id = ?", [userId]);
    if (!account || requestedPoints > account.points) {
      throw errors.badRequest("You do not have that many points", [
        { path: "redeemPoints", message: "Not enough points" },
      ]);
    }
    pointsDiscount = Math.min(pointsToTaka(requestedPoints), subtotal - discount);
    redeemPoints = Math.round(pointsDiscount / TAKA_PER_POINT);
  }

  const total = Math.max(0, subtotal - discount - pointsDiscount);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const etaMinutes = ETA_BY_SLOT[input.timeSlot] ?? 10;
  const paymentStatus = input.payment === "cash" ? "pay_at_counter" : "pending";

  // Points are earned on the amount actually paid; counter (walk-in) orders
  // never earn or burn loyalty.
  const loyalty =
    options.awardLoyalty !== false
      ? { delta: Math.round(total * POINTS_PER_TAKA) - redeemPoints }
      : null;

  // The order, the loyalty update and the cart cleanup are one atomic batch:
  // either the whole placement lands or nothing does.
  const orderNumber = await placeOrder(db, {
    id, userId, input, items, subtotal, discount, total, promoCode, etaMinutes,
    createdAt, paymentStatus, loyalty, source: options.source ?? "app",
    redeemPoints, pointsDiscount,
  });

  const row: OrderRow = {
    id, order_number: orderNumber, user_id: userId, cafe_id: input.cafeId,
    mode: input.mode, payment: input.payment, payment_status: paymentStatus,
    time_slot: input.timeSlot, items: JSON.stringify(items), subtotal, discount, total,
    promo_code: promoCode, eta_minutes: etaMinutes, created_at: createdAt,
    status: "received", table_id: input.tableId ?? null, served_at: null,
    pos_source: options.source ?? "app", table_label: tableLabel, idempotency_key: input.idempotencyKey ?? null,
    note: input.note ?? null, started_at: null, ready_at: null, paid_at: null,
    redeem_points: redeemPoints, points_discount: pointsDiscount,
  };
  return toOrderDTO(row);
}

type Placement = {
  id: string;
  userId: string;
  input: CreateOrderInput;
  items: OrderItemDTO[];
  subtotal: number;
  discount: number;
  total: number;
  promoCode: string | null;
  etaMinutes: number;
  createdAt: string;
  paymentStatus: string;
  loyalty: { delta: number } | null;
  source: PosSource;
  redeemPoints: number;
  pointsDiscount: number;
};

/** Inserts the order and its side effects in one transaction, retrying only
 *  random order-number collisions on the UNIQUE index. */
async function placeOrder(db: D1Database, p: Placement): Promise<number> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const orderNumber = 2400 + (crypto.getRandomValues(new Uint32Array(1))[0] % 7600);
    const statements = [
      db.prepare(
        `INSERT INTO orders
           (id, order_number, user_id, cafe_id, mode, payment, payment_status, time_slot, items,
            subtotal, discount, total, promo_code, eta_minutes, created_at, idempotency_key,
            status, table_id, pos_source, note, redeem_points, points_discount)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', ?, ?, ?, ?, ?)`,
      ).bind(
        p.id, orderNumber, p.userId, p.input.cafeId, p.input.mode, p.input.payment, p.paymentStatus,
        p.input.timeSlot, JSON.stringify(p.items), p.subtotal, p.discount, p.total, p.promoCode,
        p.etaMinutes, p.createdAt, p.input.idempotencyKey ?? null,
        p.input.tableId ?? null, p.source, p.input.note ?? null, p.redeemPoints, p.pointsDiscount,
      ),
      ...(p.loyalty
        ? [
            db.prepare(
              "UPDATE users SET points = MAX(0, points + ?), coffee_stamps = (coffee_stamps + 1) % 8 WHERE id = ?",
            ).bind(p.loyalty.delta, p.userId),
          ]
        : []),
      // A placed order consumes the persisted cart and its promo.
      db.prepare("DELETE FROM carts WHERE user_id = ?").bind(p.userId),
    ];
    try {
      await db.batch(statements);
      return orderNumber;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Retry only the random order-number collision, never a real write error.
      if (attempt === 4 || !/UNIQUE/i.test(message) || !/order_number/i.test(message)) throw error;
    }
  }
  throw errors.conflict("Could not allocate an order number. Please retry.");
}

/**
 * A cart line's identity is the item plus its options and note: the same drink
 * ordered two ways must stay two lines, otherwise one line's options (and
 * price) are silently lost on the next sync.
 */
export function cartLineKey(line: { id: string; note: string; options?: { size?: string; milk?: string } }): string {
  return [line.id, line.note, line.options?.size ?? "", line.options?.milk ?? ""].join("|");
}

export function normalizeCartLines<T extends { id: string; qty: number; note: string; options?: { size?: string; milk?: string } }>(
  lines: T[],
): T[] {
  const merged = new Map<string, T>();
  for (const line of lines) {
    if (line.qty <= 0) continue;
    const key = cartLineKey(line);
    const existing = merged.get(key);
    merged.set(key, { ...line, qty: Math.min(99, (existing?.qty ?? 0) + line.qty) });
  }
  return [...merged.values()].slice(0, 50);
}

/** The floor can only move an order forward, or cancel it. */
export const ORDER_FLOW: Record<string, string[]> = {
  received: ["brewing", "cancelled"],
  brewing: ["ready", "cancelled"],
  ready: ["picked_up", "cancelled"],
  picked_up: [],
  cancelled: [],
};

export function assertTransition(current: string, next: string): void {
  const allowed = ORDER_FLOW[current] ?? [];
  if (!allowed.includes(next)) {
    throw errors.conflict(
      `An order that is ${current.replace("_", " ")} cannot be marked ${next.replace("_", " ")}`,
    );
  }
}
