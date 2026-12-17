import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { AdminMenuItemDTO, AuthResponse, OrderDTO, StaffOrderDTO, TableDTO } from "../../shared/types";

const worker = exports.default as unknown as {
  fetch: (request: Request) => Promise<Response>;
};

type ApiResult<T> = { status: number; data: T };

let testIp = "10.0.0.1";
beforeEach(() => {
  testIp = `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
});

async function raw(
  path: string,
  options: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> } = {},
): Promise<Response> {
  return worker.fetch(
    new Request(`https://api.roastco.test${path}`, {
      method: options.method ?? "GET",
      headers: {
        "CF-Connecting-IP": testIp,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.headers ?? {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    }),
  );
}

async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> } = {},
): Promise<ApiResult<T>> {
  const response = await raw(path, options);
  const text = await response.text();
  return { status: response.status, data: (text ? JSON.parse(text) : null) as T };
}

const password = "StrongPass123!";

async function register(): Promise<AuthResponse> {
  const result = await api<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: { email: `ops-${crypto.randomUUID()}@example.com`, password, name: "Ops QA" },
  });
  expect(result.status).toBe(201);
  return result.data;
}

async function signIn(email: string, secret = password): Promise<AuthResponse> {
  const result = await api<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: { email, password: secret },
  });
  expect(result.status).toBe(200);
  return result.data;
}

const admin = () => signIn("admin@roastco.app", "Admin12345!");
const staffUser = () => signIn("staff@roastco.app", "Staff12345!");

async function placeOrder(token: string, extra: Record<string, unknown> = {}): Promise<OrderDTO> {
  const result = await api<OrderDTO>("/api/orders", {
    method: "POST",
    token,
    body: {
      cafeId: "gulshan-2",
      mode: "pickup",
      payment: "card",
      timeSlot: "ASAP",
      items: [{ id: "espresso", qty: 1, note: "" }],
      ...extra,
    },
  });
  expect(result.status).toBe(201);
  return result.data;
}

describe("operations API", () => {
  it("serves service info at the API root", async () => {
    const root = await api<{ service: string; status: string }>("/");
    expect(root.status).toBe(200);
    expect(root.data.service).toBe("roast-co-api");
    expect(root.data.status).toBe("ok");
  });

  it("exposes roles on auth responses and enforces RBAC on team routes", async () => {
    const customer = await register();
    expect(customer.user.role).toBe("customer");
    const staff = await staffUser();
    expect(staff.user.role).toBe("staff");
    const adminUser = await admin();
    expect(adminUser.user.role).toBe("admin");

    // Customers are locked out of both consoles.
    expect((await api("/api/staff/orders", { token: customer.token })).status).toBe(403);
    expect((await api("/api/admin/menu", { token: customer.token })).status).toBe(403);

    // Staff can work the floor but cannot reconfigure the menu.
    expect((await api("/api/staff/orders", { token: staff.token })).status).toBe(200);
    expect((await api("/api/admin/menu", { token: staff.token })).status).toBe(403);

    // Admins can do both.
    expect((await api("/api/staff/orders", { token: adminUser.token })).status).toBe(200);
    expect((await api("/api/admin/menu", { token: adminUser.token })).status).toBe(200);

    // No token at all is 401, not 403.
    expect((await api("/api/staff/orders")).status).toBe(401);
  });

  it("does not let registration self-assign a team role", async () => {
    const result = await api<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: { email: `escalate-${crypto.randomUUID()}@example.com`, password, name: "Sneaky", role: "admin" },
    });
    expect(result.status).toBe(201);
    expect(result.data.user.role).toBe("customer");
  });

  it("manages the menu end to end as an admin", async () => {
    const { token } = await admin();
    const name = `QA Flat White ${crypto.randomUUID().slice(0, 6)}`;

    const created = await api<{ item: AdminMenuItemDTO }>("/api/admin/menu", {
      method: "POST",
      token,
      body: { name, description: "QA item", price: 275, category: "Hot" },
    });
    expect(created.status).toBe(201);
    expect(created.data.item.active).toBe(true);
    expect(created.data.item.price).toBe(275);
    const id = created.data.item.id;

    // Duplicate name is rejected.
    const duplicate = await api("/api/admin/menu", {
      method: "POST",
      token,
      body: { name, description: "QA item", price: 275, category: "Hot" },
    });
    expect(duplicate.status).toBe(409);

    // It is publicly visible, then updated.
    expect((await api(`/api/menu/${id}`)).status).toBe(200);
    const updated = await api<{ item: AdminMenuItemDTO }>(`/api/admin/menu/${id}`, {
      method: "PUT",
      token,
      body: { price: 300, active: false },
    });
    expect(updated.status).toBe(200);
    expect(updated.data.item.price).toBe(300);
    expect(updated.data.item.active).toBe(false);
    expect((await api(`/api/menu/${id}`)).status).toBe(404);

    // Archive is a soft delete: the admin still sees it.
    const archived = await api<{ items: AdminMenuItemDTO[] }>("/api/admin/menu", { token });
    expect(archived.data.items.find((item) => item.id === id)?.active).toBe(false);

    const deleted = await api<{ ok: boolean }>(`/api/admin/menu/${id}`, { method: "DELETE", token });
    expect(deleted.status).toBe(200);
    // Idempotent for archived items, 404 only for unknown ids.
    expect((await api(`/api/admin/menu/${id}`, { method: "DELETE", token })).status).toBe(200);
    expect((await api("/api/admin/menu/does-not-exist", { method: "DELETE", token })).status).toBe(404);
  });

  it("manages tables, QR codes and public scan lookup", async () => {
    const { token } = await staffUser();
    const label = `QA ${crypto.randomUUID().slice(0, 5)}`;

    const created = await api<{ table: TableDTO }>("/api/staff/tables", {
      method: "POST",
      token,
      body: { cafeId: "banani", label, seats: 4 },
    });
    expect(created.status).toBe(201);
    expect(created.data.table.qrToken).toContain("banani");
    const table = created.data.table;

    // Duplicate labels are rejected per café.
    const duplicate = await api("/api/staff/tables", {
      method: "POST",
      token,
      body: { cafeId: "banani", label },
    });
    expect(duplicate.status).toBe(409);

    // Public scan lookup resolves the table.
    const scanned = await api<{ table: { label: string; cafeName: string } }>(
      `/api/tables/${encodeURIComponent(table.qrToken)}`,
    );
    expect(scanned.status).toBe(200);
    expect(scanned.data.table.label).toBe(label);
    expect(scanned.data.table.cafeName).toBe("Banani");

    // Printable QR is a real SVG.
    const qr = await raw(`/api/staff/tables/${table.id}/qr.svg`, { token });
    expect(qr.status).toBe(200);
    expect(qr.headers.get("content-type")).toContain("image/svg+xml");
    expect(await qr.text()).toContain("<svg");

    // Rename and deactivate.
    const patched = await api<{ table: TableDTO }>(`/api/staff/tables/${table.id}`, {
      method: "PATCH",
      token,
      body: { seats: 6, active: false },
    });
    expect(patched.data.table.seats).toBe(6);
    expect(patched.data.table.active).toBe(false);
    expect((await api(`/api/tables/${encodeURIComponent(table.qrToken)}`)).status).toBe(404);

    // Delete is blocked only while the table has open orders (none here).
    expect((await api(`/api/staff/tables/${table.id}`, { method: "DELETE", token })).status).toBe(200);
    expect((await api(`/api/staff/tables/${table.id}`, { method: "DELETE", token })).status).toBe(404);
  });

  it("attaches scanned table orders and blocks deleting a table with open orders", async () => {
    const customer = await register();
    const { token: staffToken } = await staffUser();
    const table = (await api<{ table: TableDTO }>("/api/staff/tables", {
      method: "POST",
      token: staffToken,
      body: { cafeId: "gulshan-2", label: `QA ${crypto.randomUUID().slice(0, 5)}` },
    })).data.table;

    const order = await placeOrder(customer.token, { mode: "dine", tableId: table.id });
    expect(order.tableId).toBe(table.id);
    expect(order.tableLabel).toBe(table.label);

    // A table from another café cannot be used.
    const wrongCafe = await api("/api/orders", {
      method: "POST",
      token: customer.token,
      body: {
        cafeId: "banani",
        mode: "dine",
        payment: "card",
        timeSlot: "ASAP",
        tableId: table.id,
        items: [{ id: "espresso", qty: 1, note: "" }],
      },
    });
    expect(wrongCafe.status).toBe(400);

    // Open order blocks deletion.
    expect((await api(`/api/staff/tables/${table.id}`, { method: "DELETE", token: staffToken })).status).toBe(409);
    await api(`/api/staff/orders/${order.id}/status`, { method: "PATCH", token: staffToken, body: { status: "cancelled" } });
    expect((await api(`/api/staff/tables/${table.id}`, { method: "DELETE", token: staffToken })).status).toBe(200);
  });

  it("drives the real order lifecycle forward and only forward", async () => {
    const customer = await register();
    const { token } = await staffUser();
    const order = await placeOrder(customer.token);

    const board = await api<{ orders: StaffOrderDTO[] }>("/api/staff/orders?cafeId=gulshan-2", { token });
    const listed = board.data.orders.find((entry) => entry.id === order.id);
    expect(listed?.customerEmail).toBe(customer.user.email);

    // Cannot skip a step.
    expect((await api(`/api/staff/orders/${order.id}/status`, { method: "PATCH", token, body: { status: "ready" } })).status).toBe(409);

    for (const status of ["brewing", "ready", "picked_up"] as const) {
      const advanced = await api<{ order: OrderDTO }>(`/api/staff/orders/${order.id}/status`, {
        method: "PATCH",
        token,
        body: { status },
      });
      expect(advanced.status).toBe(200);
      expect(advanced.data.order.status).toBe(status);
    }

    // The customer sees the same status, and the order is finished.
    const mine = await api<{ order: OrderDTO }>(`/api/orders/${order.id}`, { token: customer.token });
    expect(mine.data.order.status).toBe("picked_up");
    expect(mine.data.order.minutesLeft).toBe(0);
    expect((await api(`/api/staff/orders/${order.id}/status`, { method: "PATCH", token, body: { status: "brewing" } })).status).toBe(409);
  });

  it("accepts POS orders only with the POS key", async () => {
    const body = {
      cafeId: "gulshan-2",
      mode: "dine",
      payment: "cash",
      timeSlot: "ASAP",
      items: [{ id: "butter-croissant", qty: 2, note: "Warmed" }],
    };

    const noKey = await api("/api/pos/orders", { method: "POST", body });
    expect(noKey.status).toBe(401);
    const wrongKey = await api("/api/pos/orders", {
      method: "POST",
      body,
      headers: { "X-POS-Key": "not-the-key" },
    });
    expect(wrongKey.status).toBe(401);

    const accepted = await api<OrderDTO>("/api/pos/orders", {
      method: "POST",
      body,
      headers: { "X-POS-Key": "test-pos-key" },
    });
    expect(accepted.status).toBe(201);
    expect(accepted.data.posSource).toBe("pos");
    expect(accepted.data.total).toBe(300);
    expect(accepted.data.paymentStatus).toBe("pay_at_counter");

    const unknownCustomer = await api("/api/pos/orders", {
      method: "POST",
      body: { ...body, customerEmail: "nobody@example.com" },
      headers: { "X-POS-Key": "test-pos-key" },
    });
    expect(unknownCustomer.status).toBe(400);
  });

  it("reports today's real numbers on the staff dashboard", async () => {
    const customer = await register();
    const { token } = await staffUser();
    const stats = () =>
      api<{ ordersToday: number; revenueToday: number; openOrders: number; tables: number; topItems: Array<{ name: string; qty: number }> }>(
        "/api/staff/stats?cafeId=gulshan-2",
        { token },
      );

    const before = await stats();
    await placeOrder(customer.token);
    await placeOrder(customer.token, { items: [{ id: "butter-croissant", qty: 2, note: "" }] });
    const after = await stats();

    expect(after.status).toBe(200);
    expect(after.data.ordersToday).toBe(before.data.ordersToday + 2);
    expect(after.data.revenueToday).toBe(before.data.revenueToday + 160 + 300);
    expect(after.data.openOrders).toBe(before.data.openOrders + 2);
    expect(after.data.tables).toBeGreaterThanOrEqual(4);
    const croissants = after.data.topItems.find((item) => item.name === "Butter Croissant");
    expect(croissants?.qty ?? 0).toBeGreaterThanOrEqual(2);
  });
});
