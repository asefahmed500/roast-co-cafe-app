import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { AuthResponse, OrderDTO } from "../../shared/types";

const worker = exports.default as unknown as {
  fetch: (request: Request) => Promise<Response>;
};

type ApiResult<T> = { status: number; data: T };

let testIp = "10.0.0.1";
beforeEach(() => {
  testIp = `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
});

async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string; origin?: string } = {},
): Promise<ApiResult<T>> {
  const response = await worker.fetch(
    new Request(`https://api.roastco.test${path}`, {
      method: options.method ?? "GET",
      headers: {
        "CF-Connecting-IP": testIp,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.origin ? { Origin: options.origin } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    }),
  );
  const text = await response.text();
  return { status: response.status, data: (text ? JSON.parse(text) : null) as T };
}

const password = "StrongPass123!";

async function register(): Promise<AuthResponse> {
  const result = await api<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: { email: `edge-${crypto.randomUUID()}@example.com`, password, name: "Edge QA" },
  });
  expect(result.status).toBe(201);
  return result.data;
}

describe("API edge cases and error handling", () => {
  it("applies security headers and CORS to API responses", async () => {
    const response = await worker.fetch(
      new Request("https://api.roastco.test/api/health", { headers: { Origin: "https://app.roastco.test" } }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("returns a structured 404 for unknown endpoints and resources", async () => {
    const endpoint = await api<{ error: { code: string } }>("/api/does-not-exist");
    expect(endpoint.status).toBe(404);
    expect(endpoint.data.error.code).toBe("NOT_FOUND");

    const menuItem = await api<{ error: { code: string } }>("/api/menu/not-a-real-item");
    expect(menuItem.status).toBe(404);

    const promo = await api<{ error: { message: string } }>("/api/promos/NOPE");
    expect(promo.status).toBe(404);
    expect(promo.data.error.message).toContain("promo");
  });

  it("looks promos up case-insensitively", async () => {
    const promo = await api<{ promo: { code: string; percent: number } }>("/api/promos/coffee10");
    expect(promo.status).toBe(200);
    expect(promo.data.promo).toEqual({ code: "COFFEE10", percent: 10 });
  });

  it("rejects invalid or unknown session tokens", async () => {
    const invalid = await api("/api/auth/me", { token: "not-a-real-token" });
    expect(invalid.status).toBe(401);
    const missing = await api("/api/orders");
    expect(missing.status).toBe(401);
  });

  it("validates cart option enums with field-level issues", async () => {
    const { token } = await register();
    const result = await api<{ error: { code: string; issues?: Array<{ path: string }> } }>("/api/cart", {
      method: "PUT",
      token,
      body: { lines: [{ id: "espresso", qty: 1, note: "", options: { size: "XL", milk: "Whole" } }] },
    });
    expect(result.status).toBe(400);
    expect(result.data.error.code).toBe("BAD_REQUEST");
    expect(result.data.error.issues?.map((issue) => issue.path)).toContain("lines.0.options.size");
  });

  it("rejects an unknown promo code when placing an order", async () => {
    const { token } = await register();
    const result = await api<{ error: { issues?: Array<{ path: string }> } }>("/api/orders", {
      method: "POST",
      token,
      body: {
        cafeId: "gulshan-2",
        mode: "pickup",
        payment: "card",
        timeSlot: "ASAP",
        promoCode: "FAKE100",
        items: [{ id: "espresso", qty: 1, note: "" }],
      },
    });
    expect(result.status).toBe(400);
    expect(result.data.error.issues?.map((issue) => issue.path)).toContain("promoCode");
  });

  it("keeps the same item as separate cart lines when options differ", async () => {
    const { token } = await register();
    const saved = await api<{ lines: Array<{ id: string; qty: number; note: string; options?: { size: string } }> }>(
      "/api/cart",
      {
        method: "PUT",
        token,
        body: {
          lines: [
            { id: "caramel-latte", qty: 1, note: "M · Whole milk", options: { size: "M", milk: "Whole" } },
            { id: "caramel-latte", qty: 2, note: "L · Oat milk", options: { size: "L", milk: "Oat" } },
          ],
        },
      },
    );
    expect(saved.status).toBe(200);
    expect(saved.data.lines).toHaveLength(2);

    const fetched = await api<{ lines: Array<{ qty: number; options?: { size: string } }> }>("/api/cart", { token });
    expect(fetched.data.lines.map((line) => line.options?.size).sort()).toEqual(["L", "M"]);
    expect(fetched.data.lines.map((line) => line.qty).sort()).toEqual([1, 2]);
  });

  it("clamps the orders list limit", async () => {
    const { token } = await register();
    const base = {
      cafeId: "gulshan-2",
      mode: "pickup" as const,
      payment: "card" as const,
      timeSlot: "ASAP" as const,
      items: [{ id: "espresso", qty: 1, note: "" }],
    };
    const first = await api<OrderDTO>("/api/orders", { method: "POST", token, body: base });
    const second = await api<OrderDTO>("/api/orders", { method: "POST", token, body: base });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const limited = await api<{ orders: OrderDTO[] }>("/api/orders?limit=1", { token });
    expect(limited.data.orders).toHaveLength(1);
    const fallback = await api<{ orders: OrderDTO[] }>("/api/orders?limit=abc", { token });
    expect(fallback.data.orders).toHaveLength(2);
  });

  it("rate limits repeated login attempts from one IP", async () => {
    const attempt = () =>
      api<{ error: { code: string } }>("/api/auth/login", {
        method: "POST",
        body: { email: "nobody@example.com", password: "WrongPass123!" },
      });
    for (let i = 0; i < 10; i++) {
      expect((await attempt()).status).toBe(401);
    }
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.data.error.code).toBe("RATE_LIMITED");
  });
});
