import { expect, test } from "@playwright/test";
import { ACCOUNTS, apiClient, auth, loginApi, registerCustomer } from "../helpers/app";

test.describe("API security & data integrity", () => {
  test("rejects anonymous access to every protected endpoint", async ({ request }) => {
    const client = apiClient(request);
    for (const path of ["/api/orders", "/api/cart", "/api/staff/orders", "/api/admin/menu"]) {
      const response = await client.get(path);
      expect(response.status(), path).toBe(401);
    }
  });

  test("enforces roles on the server, not just in the UI", async ({ request }) => {
    const client = apiClient(request);

    const customer = await loginApi(client, ACCOUNTS.customer);
    expect((await client.get("/api/staff/orders", { headers: auth(customer) })).status()).toBe(403);
    expect((await client.get("/api/admin/menu", { headers: auth(customer) })).status()).toBe(403);

    const staff = await loginApi(client, ACCOUNTS.staff);
    expect((await client.get("/api/staff/orders", { headers: auth(staff) })).status()).toBe(200);
    expect((await client.get("/api/admin/menu", { headers: auth(staff) })).status()).toBe(403);

    const admin = await loginApi(client, ACCOUNTS.admin);
    expect((await client.get("/api/admin/menu", { headers: auth(admin) })).status()).toBe(200);
  });

  test("stops IDOR: a customer cannot read another customer's order", async ({ request }) => {
    const client = apiClient(request);
    const customer = await loginApi(client, ACCOUNTS.customer);
    const list = await client.get("/api/orders", { headers: auth(customer) });
    const existing = ((await list.json()) as { orders: Array<{ id: string }> }).orders[0];
    expect(existing).toBeTruthy();

    const created = await client.post("/api/auth/register", {
      name: "Idor User",
      email: `idor${Date.now()}@example.com`,
      password: "Password123!",
    });
    const other = ((await created.json()) as { token: string }).token;

    const stolen = await client.get(`/api/orders/${existing.id}`, { headers: auth(other) });
    expect(stolen.status()).toBe(404);
    // Staff can read it (that is their job), the other customer cannot.
    const staff = await loginApi(client, ACCOUNTS.staff);
    expect((await client.get(`/api/staff/orders/${existing.id}`, { headers: auth(staff) })).status()).toBe(200);
  });

  test("idempotency prevents duplicate orders", async ({ request }) => {
    const client = apiClient(request);
    const token = await registerCustomer(client);
    const body = {
      cafeId: "gulshan-2",
      mode: "pickup",
      payment: "cash",
      timeSlot: "ASAP",
      idempotencyKey: `dup-${Date.now()}`,
      items: [{ id: "espresso", qty: 1, note: "" }],
    };
    const first = await client.post("/api/orders", body, { headers: auth(token) });
    const second = await client.post("/api/orders", body, { headers: auth(token) });
    expect(first.status()).toBe(201);
    expect(second.status()).toBe(200);
    expect(((await second.json()) as { id: string }).id).toBe(((await first.json()) as { id: string }).id);
  });

  test("malformed and hostile input is rejected safely", async ({ request }) => {
    const client = apiClient(request);
    const token = await registerCustomer(client);

    const malformed = await request.post("http://127.0.0.1:8787/api/orders", {
      headers: { ...auth(token), "Content-Type": "application/json" },
      data: "{not-json",
    });
    expect(malformed.status()).toBe(400);

    // Injection-shaped strings are treated as plain, unknown ids.
    for (const path of [
      `/api/menu/${encodeURIComponent("' OR 1=1 --")}`,
      `/api/promos/${encodeURIComponent("' OR 1=1 --")}`,
      `/api/tables/${encodeURIComponent("<script>alert(1)</script>")}`,
    ]) {
      expect((await client.get(path)).status(), path).toBe(404);
    }

    // Out-of-range quantities fail validation before touching the database.
    const invalid = await client.post(
      "/api/orders",
      { cafeId: "gulshan-2", mode: "pickup", payment: "cash", timeSlot: "ASAP", items: [{ id: "espresso", qty: 999, note: "" }] },
      { headers: auth(token) },
    );
    expect(invalid.status()).toBe(400);
    const body = (await invalid.json()) as { error: { issues: Array<{ path: string }> } };
    expect(body.error.issues[0].path).toContain("items");
  });

  test("POS intake is gated by its shared key", async ({ request }) => {
    const client = apiClient(request);
    const body = {
      cafeId: "gulshan-2",
      mode: "pickup",
      payment: "cash",
      timeSlot: "ASAP",
      items: [{ id: "espresso", qty: 1, note: "" }],
    };
    // No POS_API_KEY is configured in local dev: the endpoint reports disabled.
    expect((await client.post("/api/pos/orders", body)).status()).toBe(503);
  });
});
