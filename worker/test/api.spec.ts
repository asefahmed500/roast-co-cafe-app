/** Customer-facing API: catalog, auth, cart, orders. Runs in the Workers runtime against D1. */
import { describe, expect, it } from "vitest";
import { api, signIn } from "./helpers";

describe("public API", () => {
  it("reports health and the seeded catalog", async () => {
    const health = await api<{ ok: boolean }>("/api/health");
    expect(health.status).toBe(200);
    expect(health.data.ok).toBe(true);

    const menu = await api<{ items: Array<{ id: string; price: number }> }>("/api/menu");
    expect(menu.status).toBe(200);
    expect(menu.data.items.length).toBeGreaterThanOrEqual(10);
    expect(menu.data.items.find((item) => item.id === "caramel-latte")?.price).toBe(260);

    const cafes = await api<{ cafes: Array<{ id: string }> }>("/api/cafes");
    expect(cafes.data.cafes.map((cafe) => cafe.id)).toContain("gulshan-2");

    const promo = await api<{ promo: { percent: number } }>("/api/promos/coffee10");
    expect(promo.data.promo.percent).toBe(10);
    expect((await api("/api/promos/NOPE")).status).toBe(404);
  });

  it("returns field-mapped validation errors and rejects malformed JSON", async () => {
    const bad = await api<{ error: { issues: Array<{ path: string }> } }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "A", email: "nope", password: "short" }),
    });
    expect(bad.status).toBe(400);
    expect(bad.data.error.issues?.map((issue) => issue.path)).toEqual(
      expect.arrayContaining(["name", "email", "password"]),
    );

    const malformed = await api("/api/auth/register", { method: "POST", body: "{not-json" });
    expect(malformed.status).toBe(400);
  });

  it("registers, restores and invalidates a session", async () => {
    const email = `t${Date.now()}@example.com`;
    const registered = await api<{ token: string; user: { email: string } }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Test User", email, password: "Password123!" }),
    });
    expect(registered.status).toBe(201);
    const token = registered.data.token;

    const me = await api<{ user: { email: string } }>("/api/auth/me", { token });
    expect(me.data.user.email).toBe(email);

    const duplicate = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Test User", email, password: "Password123!" }),
    });
    expect(duplicate.status).toBe(409);

    expect((await api("/api/auth/logout", { method: "POST", token })).status).toBe(200);
    expect((await api("/api/auth/me", { token })).status).toBe(401);
  });

  it("signs in the seeded accounts and rejects a wrong password", async () => {
    const token = await signIn("maya@roastco.app", "Password123!");
    const me = await api<{ user: { role: string; points: number } }>("/api/auth/me", { token });
    expect(me.data.user.role).toBe("customer");
    expect(me.data.user.points).toBe(1240);

    const wrong = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "maya@roastco.app", password: "wrong-password" }),
    });
    expect(wrong.status).toBe(401);
  });

  it("persists a normalized cart with its promo", async () => {
    const token = await signIn("maya@roastco.app", "Password123!");
    const put = await api<{ lines: Array<{ id: string; qty: number }> }>("/api/cart", {
      method: "PUT",
      token,
      body: JSON.stringify({
        lines: [
          { id: "caramel-latte", qty: 1, note: "M · Whole milk", options: { size: "M", milk: "Whole" } },
          { id: "caramel-latte", qty: 2, note: "M · Whole milk", options: { size: "M", milk: "Whole" } },
          { id: "butter-croissant", qty: 1, note: "" },
          { id: "butter-croissant", qty: 0, note: "" },
        ],
        promoCode: "COFFEE10",
      }),
    });
    expect(put.status).toBe(200);
    expect(put.data.lines).toHaveLength(2);
    expect(put.data.lines[0].qty).toBe(3);

    const get = await api<{ promoCode: string; lines: unknown[] }>("/api/cart", { token });
    expect(get.data.promoCode).toBe("COFFEE10");
    expect(get.data.lines).toHaveLength(2);
  });

  it("places an order with server-side pricing, options and idempotency", async () => {
    const token = await signIn("maya@roastco.app", "Password123!");
    const body = {
      cafeId: "gulshan-2",
      mode: "pickup",
      payment: "bkash",
      timeSlot: "ASAP",
      idempotencyKey: `key-${Date.now()}`,
      promoCode: "COFFEE10",
      // A client-sent price would be ignored: only id/qty/note/options are read.
      items: [{ id: "caramel-latte", qty: 1, note: "", options: { size: "L", milk: "Oat" }, price: 1 }],
    };

    const created = await api<{ id: string; total: number; items: Array<{ price: number }> }>("/api/orders", {
      method: "POST",
      token,
      body: JSON.stringify(body),
    });
    expect(created.status).toBe(201);
    expect(created.data.items[0].price).toBe(260 + 60 + 40);
    expect(created.data.total).toBe(360 - 36);

    const again = await api<{ id: string }>("/api/orders", {
      method: "POST",
      token,
      body: JSON.stringify(body),
    });
    expect(again.status).toBe(200);
    expect(again.data.id).toBe(created.data.id);
  });

  it("validates the café and keeps orders private to their owner", async () => {
    const token = await signIn("maya@roastco.app", "Password123!");
    const badCafe = await api("/api/orders", {
      method: "POST",
      token,
      body: JSON.stringify({
        cafeId: "not-a-cafe",
        mode: "pickup",
        payment: "cash",
        timeSlot: "ASAP",
        items: [{ id: "espresso", qty: 1, note: "" }],
      }),
    });
    expect(badCafe.status).toBe(400);

    const placed = await api<{ id: string }>("/api/orders", {
      method: "POST",
      token,
      body: JSON.stringify({
        cafeId: "gulshan-2",
        mode: "pickup",
        payment: "cash",
        timeSlot: "ASAP",
        items: [{ id: "espresso", qty: 1, note: "" }],
      }),
    });
    expect(placed.status).toBe(201);

    const other = await api<{ token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Other User",
        email: `other${Date.now()}@example.com`,
        password: "Password123!",
      }),
    });
    const stolen = await api(`/api/orders/${placed.data.id}`, { token: other.data.token });
    expect(stolen.status).toBe(404);
  });

  it("exposes readiness and lets a customer cancel only before the kitchen starts", async () => {
    const ready = await api<{ ok: boolean; db: string }>("/api/ready");
    expect(ready.status).toBe(200);
    expect(ready.data).toEqual({ ok: true, db: "up" });

    const registered = await api<{ token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Cancel Tester",
        email: `cancel${Date.now()}@example.com`,
        password: "Password123!",
      }),
    });
    const token = registered.data.token;
    const place = () =>
      api<{ id: string }>("/api/orders", {
        method: "POST",
        token,
        body: JSON.stringify({
          cafeId: "gulshan-2",
          mode: "pickup",
          payment: "cash",
          timeSlot: "ASAP",
          items: [{ id: "espresso", qty: 1, note: "" }],
        }),
      });

    const first = await place();
    expect(first.status).toBe(201);
    const cancelled = await api<{ order: { status: string } }>(`/api/orders/${first.data.id}/cancel`, {
      method: "POST",
      token,
    });
    expect(cancelled.data.order.status).toBe("cancelled");
    // Cancelling twice (or after the kitchen starts) is a conflict.
    expect((await api(`/api/orders/${first.data.id}/cancel`, { method: "POST", token })).status).toBe(409);

    const second = await place();
    const staff = await signIn("staff@roastco.app", "Password123!");
    await api(`/api/staff/orders/${second.data.id}/status`, {
      method: "PATCH",
      token: staff,
      body: JSON.stringify({ status: "brewing" }),
    });
    expect((await api(`/api/orders/${second.data.id}/cancel`, { method: "POST", token })).status).toBe(409);
  });

  it("rate limits repeated auth attempts", async () => {
    let last = 0;
    for (let attempt = 0; attempt < 14; attempt++) {
      const result = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "nobody@example.com", password: "wrong-password" }),
      });
      last = result.status;
    }
    expect(last).toBe(429);
  });
});
