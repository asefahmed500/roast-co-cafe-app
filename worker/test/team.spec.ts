/** Team console API: kitchen board, tables & QR, stats, admin menu and POS intake. */
import { describe, expect, it } from "vitest";
import { ACCOUNTS, api, apiClient, auth, loginApi, registerCustomer, signIn } from "./helpers";

describe("team API", () => {
  it("guards staff routes by role", async () => {
    const customer = await signIn("maya@roastco.app", "Password123!");
    expect((await api("/api/staff/orders", { token: customer })).status).toBe(403);
    expect((await api("/api/staff/orders")).status).toBe(401);

    const staff = await signIn("staff@roastco.app", "Password123!");
    expect((await api("/api/staff/orders", { token: staff })).status).toBe(200);
  });

  it("serves the kitchen board and enforces the status flow", async () => {
    const staff = await signIn("staff@roastco.app", "Password123!");
    const board = await api<{ orders: Array<{ id: string; status: string; orderNumber: number }> }>(
      "/api/staff/orders?cafeId=gulshan-2",
      { token: staff },
    );
    expect(board.status).toBe(200);
    const open = board.data.orders.find((order) => order.status === "received")!;
    expect(open).toBeTruthy();

    const started = await api<{ order: { status: string } }>(
      `/api/staff/orders/${open.id}/status`,
      { method: "PATCH", token: staff, body: JSON.stringify({ status: "brewing" }) },
    );
    expect(started.data.order.status).toBe("brewing");

    // brewing → picked_up skips the kitchen's "ready" step.
    const skipped = await api(
      `/api/staff/orders/${open.id}/status`,
      { method: "PATCH", token: staff, body: JSON.stringify({ status: "picked_up" }) },
    );
    expect(skipped.status).toBe(409);

    const ready = await api<{ order: { status: string } }>(
      `/api/staff/orders/${open.id}/status`,
      { method: "PATCH", token: staff, body: JSON.stringify({ status: "ready" }) },
    );
    expect(ready.data.order.status).toBe("ready");

    const served = await api<{ order: { status: string } }>(
      `/api/staff/orders/${open.id}/status`,
      { method: "PATCH", token: staff, body: JSON.stringify({ status: "picked_up" }) },
    );
    expect(served.data.order.status).toBe("picked_up");
  });

  it("takes counter orders for walk-in guests and registered customers", async () => {
    const staff = await signIn("staff@roastco.app", "Password123!");
    const walkIn = await api<{ posSource: string; tableLabel: string | null }>("/api/staff/orders", {
      method: "POST",
      token: staff,
      body: JSON.stringify({
        cafeId: "gulshan-2",
        mode: "dine",
        payment: "cash",
        timeSlot: "ASAP",
        tableId: "gulshan-2-table-1",
        items: [{ id: "flat-white", qty: 1, note: "Extra hot" }],
      }),
    });
    expect(walkIn.status).toBe(201);
    expect(walkIn.data.posSource).toBe("pos");
    expect(walkIn.data.tableLabel).toBe("Table 1");

    const unknownCustomer = await api("/api/staff/orders", {
      method: "POST",
      token: staff,
      body: JSON.stringify({
        cafeId: "gulshan-2",
        mode: "pickup",
        payment: "cash",
        timeSlot: "ASAP",
        customerEmail: "nobody@example.com",
        items: [{ id: "flat-white", qty: 1, note: "" }],
      }),
    });
    expect(unknownCustomer.status).toBe(400);
  });

  it("manages tables, QR codes and public scan lookup", async () => {
    const staff = await signIn("staff@roastco.app", "Password123!");
    const label = `QA ${Date.now()}`;
    const created = await api<{ table: { id: string; qrToken: string } }>("/api/staff/tables", {
      method: "POST",
      token: staff,
      body: JSON.stringify({ cafeId: "gulshan-2", label, seats: 4 }),
    });
    expect(created.status).toBe(201);
    const table = created.data.table;

    const duplicate = await api("/api/staff/tables", {
      method: "POST",
      token: staff,
      body: JSON.stringify({ cafeId: "gulshan-2", label, seats: 2 }),
    });
    expect(duplicate.status).toBe(409);

    const qr = await api<string>(`/api/staff/tables/${table.id}/qr.svg`, { token: staff });
    expect(qr.status).toBe(200);
    expect(qr.headers.get("content-type")).toContain("svg");

    // The scan lookup is public: no token needed from the customer's phone.
    const scanned = await api<{ table: { label: string; cafeName: string } }>(
      `/api/tables/${table.qrToken}`,
    );
    expect(scanned.status).toBe(200);
    expect(scanned.data.table.label).toBe(label);
    expect(scanned.data.table.cafeName).toBe("Gulshan 2");

    const updated = await api<{ table: { active: boolean } }>(`/api/staff/tables/${table.id}`, {
      method: "PATCH",
      token: staff,
      body: JSON.stringify({ active: false }),
    });
    expect(updated.data.table.active).toBe(false);

    expect((await api(`/api/staff/tables/${table.id}`, { method: "DELETE", token: staff })).status).toBe(200);
  });

  it("blocks deleting a table that has an open order", async () => {
    const staff = await signIn("staff@roastco.app", "Password123!");
    const blocked = await api<{ error: { message: string } }>("/api/staff/tables/gulshan-2-table-1", {
      method: "DELETE",
      token: staff,
    });
    expect(blocked.status).toBe(409);
  });

  it("reports today's numbers for the dashboard", async () => {
    const staff = await signIn("staff@roastco.app", "Password123!");
    const stats = await api<{ ordersToday: number; tables: number; openOrders: number }>(
      "/api/staff/stats?cafeId=gulshan-2",
      { token: staff },
    );
    expect(stats.status).toBe(200);
    expect(stats.data.tables).toBeGreaterThanOrEqual(8);
    expect(stats.data.ordersToday).toBeGreaterThan(0);
  });

  it("restricts menu management to admins and supports the full CRUD", async () => {
    const staff = await signIn("staff@roastco.app", "Password123!");
    expect((await api("/api/admin/menu", { token: staff })).status).toBe(403);

    const admin = await signIn("admin@roastco.app", "Password123!");
    const name = `QA Latte ${Date.now()}`;
    const created = await api<{ item: { id: string; price: number } }>("/api/admin/menu", {
      method: "POST",
      token: admin,
      body: JSON.stringify({ name, description: "A test item", price: 200, category: "Hot", minutes: 4 }),
    });
    expect(created.status).toBe(201);

    const updated = await api<{ item: { price: number } }>(`/api/admin/menu/${created.data.item.id}`, {
      method: "PUT",
      token: admin,
      body: JSON.stringify({ price: 250 }),
    });
    expect(updated.data.item.price).toBe(250);

    expect((await api(`/api/admin/menu/${created.data.item.id}`, { method: "DELETE", token: admin })).status).toBe(200);
    const list = await api<{ items: Array<{ id: string; active: boolean }> }>("/api/admin/menu", { token: admin });
    expect(list.data.items.find((item) => item.id === created.data.item.id)?.active).toBe(false);
  });

  it("accepts POS orders only with the shared key", async () => {
    const body = JSON.stringify({
      cafeId: "gulshan-2",
      mode: "pickup",
      payment: "cash",
      timeSlot: "ASAP",
      items: [{ id: "espresso", qty: 2, note: "" }],
    });
    expect((await api("/api/pos/orders", { method: "POST", body })).status).toBe(401);
    expect((await api("/api/pos/orders", { method: "POST", body, posKey: "wrong" })).status).toBe(401);

    const accepted = await api<{ posSource: string; paymentStatus: string; total: number }>(
      "/api/pos/orders",
      { method: "POST", body, posKey: "test-pos-key" },
    );
    expect(accepted.status).toBe(201);
    expect(accepted.data.posSource).toBe("pos");
    expect(accepted.data.paymentStatus).toBe("pay_at_counter");
    expect(accepted.data.total).toBe(300);
  });

  it("runs the full lifecycle from app order to kitchen to customer tracking", async () => {
    const customer = await signIn("maya@roastco.app", "Password123!");
    const staff = await signIn("staff@roastco.app", "Password123!");

    const placed = await api<{ id: string; status: string; orderNumber: number }>("/api/orders", {
      method: "POST",
      token: customer,
      body: JSON.stringify({
        cafeId: "gulshan-2",
        mode: "dine",
        payment: "bkash",
        timeSlot: "ASAP",
        tableId: "gulshan-2-table-2",
        items: [{ id: "cappuccino", qty: 1, note: "Extra foam" }],
      }),
    });
    expect(placed.status).toBe(201);
    expect(placed.data.status).toBe("received");

    // The kitchen board is the staff list: the new order is there immediately.
    const board = await api<{ orders: Array<{ id: string; status: string }> }>(
      "/api/staff/orders?cafeId=gulshan-2",
      { token: staff },
    );
    expect(board.data.orders.find((order) => order.id === placed.data.id)).toBeTruthy();

    // The kitchen moves it forward; the customer's tracking sees each step.
    for (const status of ["brewing", "ready", "picked_up"]) {
      const updated = await api<{ order: { status: string } }>(
        `/api/staff/orders/${placed.data.id}/status`,
        { method: "PATCH", token: staff, body: JSON.stringify({ status }) },
      );
      expect(updated.data.order.status).toBe(status);
      const tracked = await api<{ order: { status: string } }>(`/api/orders/${placed.data.id}`, {
        token: customer,
      });
      expect(tracked.data.order.status).toBe(status);
    }

    // A finished order cannot be moved again.
    const again = await api(`/api/staff/orders/${placed.data.id}/status`, {
      method: "PATCH",
      token: staff,
      body: JSON.stringify({ status: "brewing" }),
    });
    expect(again.status).toBe(409);
  });

  it("redeems loyalty points and records the discount", async () => {
    const client = apiClient();
    const token = await registerCustomer(client);
    const order = (extra: Record<string, unknown> = {}) => ({
      cafeId: "gulshan-2",
      mode: "pickup",
      payment: "cash",
      timeSlot: "ASAP",
      items: [{ id: "caramel-latte", qty: 1, note: "" }],
      ...extra,
    });

    const first = await client.post("/api/orders", order(), { headers: auth(token) });
    expect(first.status()).toBe(201);
    const earned = ((await first.json()) as { total: number }).total;

    // 100 points buy ৳10.
    const redeemed = await client.post("/api/orders", order({ redeemPoints: 100 }), {
      headers: auth(token),
    });
    expect(redeemed.status()).toBe(201);
    const body = (await redeemed.json()) as {
      redeemPoints: number;
      pointsDiscount: number;
      total: number;
    };
    expect(body.redeemPoints).toBe(100);
    expect(body.pointsDiscount).toBe(10);
    expect(body.total).toBe(260 - 10);

    const me = await client.get("/api/auth/me", { headers: auth(token) });
    const points = ((await me.json()) as { user: { points: number } }).user.points;
    // Earned 260 on the first order, earned 250 and spent 100 on the second.
    expect(points).toBe(earned + 250 - 100);

    const notAStep = await client.post("/api/orders", order({ redeemPoints: 50 }), {
      headers: auth(token),
    });
    expect(notAStep.status()).toBe(400);
    const tooMany = await client.post("/api/orders", order({ redeemPoints: 100_000 }), {
      headers: auth(token),
    });
    expect(tooMany.status()).toBe(400);
  });

  it("records payment at the till and shares it with the customer", async () => {
    const client = apiClient();
    const token = await registerCustomer(client);
    const placed = await client.post(
      "/api/orders",
      {
        cafeId: "gulshan-2",
        mode: "pickup",
        payment: "cash",
        timeSlot: "ASAP",
        note: "Extra napkins",
        items: [{ id: "espresso", qty: 1, note: "" }],
      },
      { headers: auth(token) },
    );
    const created = (await placed.json()) as { id: string; paymentStatus: string; note: string };
    expect(created.paymentStatus).toBe("pay_at_counter");
    expect(created.note).toBe("Extra napkins");

    const staff = await signIn("staff@roastco.app", "Password123!");
    const board = await api<{ orders: Array<{ id: string; note: string }> }>(
      "/api/staff/orders",
      { token: staff },
    );
    expect(board.data.orders.find((entry) => entry.id === created.id)?.note).toBe("Extra napkins");

    const paid = await api<{ order: { paymentStatus: string; paidAt: string | null } }>(
      `/api/staff/orders/${created.id}/payment`,
      { method: "PATCH", token: staff, body: JSON.stringify({ paid: true }) },
    );
    expect(paid.data.order.paymentStatus).toBe("paid");
    expect(paid.data.order.paidAt).toBeTruthy();

    const tracked = await api<{ order: { paymentStatus: string } }>(`/api/orders/${created.id}`, {
      token,
    });
    expect(tracked.data.order.paymentStatus).toBe("paid");

    // Un-pay returns to the original state for a cash order.
    const refunded = await api<{ order: { paymentStatus: string } }>(
      `/api/staff/orders/${created.id}/payment`,
      { method: "PATCH", token: staff, body: JSON.stringify({ paid: false }) },
    );
    expect(refunded.data.order.paymentStatus).toBe("pay_at_counter");
  });

  it("stamps kitchen timestamps as the order advances", async () => {
    const client = apiClient();
    const token = await registerCustomer(client);
    const placed = await client.post(
      "/api/orders",
      {
        cafeId: "gulshan-2",
        mode: "pickup",
        payment: "card",
        timeSlot: "ASAP",
        items: [{ id: "flat-white", qty: 1, note: "" }],
      },
      { headers: auth(token) },
    );
    const created = (await placed.json()) as { id: string };

    const staff = await signIn("staff@roastco.app", "Password123!");
    const stamps: Record<string, string | null> = {};
    for (const status of ["brewing", "ready", "picked_up"]) {
      const updated = await api<{ order: Record<string, string | null> }>(
        `/api/staff/orders/${created.id}/status`,
        { method: "PATCH", token: staff, body: JSON.stringify({ status }) },
      );
      stamps[status] = updated.data.order[`${status === "picked_up" ? "served" : status === "brewing" ? "started" : "ready"}At`];
    }
    expect(stamps.brewing).toBeTruthy();
    expect(stamps.ready).toBeTruthy();
    expect(stamps.picked_up).toBeTruthy();
  });

  it("lets admins manage the team: create, list and deactivate", async () => {
    const client = apiClient();
    const admin = await loginApi(client, ACCOUNTS.admin);

    const email = `waiter${Date.now()}@roastco.app`;
    const created = await client.post(
      "/api/admin/team",
      { name: "QA Waiter", email, password: "Password123!", role: "staff" },
      { headers: auth(admin) },
    );
    expect(created.status()).toBe(201);
    const member = (await created.json()) as { member: { id: string; active: boolean } };
    expect(member.member.active).toBe(true);

    const list = await client.get("/api/admin/team", { headers: auth(admin) });
    const members = ((await list.json()) as { members: Array<{ email: string }> }).members;
    expect(members.some((entry) => entry.email === email)).toBe(true);

    // The new staff member can sign in.
    const login = await client.post("/api/auth/login", { email, password: "Password123!" });
    expect(login.status()).toBe(200);

    // Staff cannot manage the team; admins cannot deactivate themselves.
    const staff = await loginApi(client, ACCOUNTS.staff);
    expect((await client.get("/api/admin/team", { headers: auth(staff) })).status()).toBe(403);
    const me = await client.get("/api/auth/me", { headers: auth(admin) });
    const adminId = ((await me.json()) as { user: { id: string } }).user.id;
    expect(
      (
        await client.patch(`/api/admin/team/${adminId}`, { active: false }, { headers: auth(admin) })
      ).status(),
    ).toBe(409);

    // Deactivation revokes sessions and blocks sign-in.
    const deactivated = await client.patch(
      `/api/admin/team/${member.member.id}`,
      { active: false },
      { headers: auth(admin) },
    );
    expect(deactivated.status()).toBe(200);
    const blocked = await client.post("/api/auth/login", { email, password: "Password123!" });
    expect(blocked.status()).toBe(403);
  });

  it("scopes menu availability and promos to an outlet", async () => {
    const client = apiClient();
    const admin = await loginApi(client, ACCOUNTS.admin);

    // "86" the caramel latte at Banani only.
    const toggled = await client.patch(
      "/api/admin/menu/caramel-latte/availability",
      { cafeId: "banani", available: false },
      { headers: auth(admin) },
    );
    expect(toggled.status()).toBe(200);
    const banani = await client.get("/api/menu?cafeId=banani");
    const bananiItems = ((await banani.json()) as { items: Array<{ id: string }> }).items;
    expect(bananiItems.some((entry) => entry.id === "caramel-latte")).toBe(false);
    const gulshan = await client.get("/api/menu?cafeId=gulshan-2");
    const gulshanItems = ((await gulshan.json()) as { items: Array<{ id: string }> }).items;
    expect(gulshanItems.some((entry) => entry.id === "caramel-latte")).toBe(true);
    await client.patch(
      "/api/admin/menu/caramel-latte/availability",
      { cafeId: "banani", available: true },
      { headers: auth(admin) },
    );

    // A branch-only offer validates only at that branch.
    const code = `BR${Date.now().toString().slice(-6)}`;
    const created = await client.post(
      "/api/admin/promos",
      { code, percent: 15, cafeId: "banani" },
      { headers: auth(admin) },
    );
    expect(created.status()).toBe(201);
    expect((await client.get(`/api/promos/${code}?cafeId=banani`)).status()).toBe(200);
    expect((await client.get(`/api/promos/${code}?cafeId=gulshan-2`)).status()).toBe(404);

    const token = await registerCustomer(client);
    const order = (cafeId: string) => ({
      cafeId,
      mode: "pickup",
      payment: "cash",
      timeSlot: "ASAP",
      promoCode: code,
      items: [{ id: "espresso", qty: 1, note: "" }],
    });
    const wrongBranch = await client.post("/api/orders", order("gulshan-2"), { headers: auth(token) });
    expect(wrongBranch.status()).toBe(400);
    const rightBranch = await client.post("/api/orders", order("banani"), { headers: auth(token) });
    expect(rightBranch.status()).toBe(201);

    const archived = await client.patch(`/api/admin/promos/${code}`, { active: false }, {
      headers: auth(admin),
    });
    expect(archived.status()).toBe(200);
  });

  it("assigns team members to an outlet", async () => {
    const client = apiClient();
    const admin = await loginApi(client, ACCOUNTS.admin);
    const email = `branch${Date.now()}@roastco.app`;
    const created = await client.post(
      "/api/admin/team",
      { name: "Branch Staff", email, password: "Password123!", role: "staff", cafeId: "banani" },
      { headers: auth(admin) },
    );
    expect(created.status()).toBe(201);
    const member = ((await created.json()) as { member: { cafeId: string; cafeName: string } }).member;
    expect(member.cafeId).toBe("banani");
    expect(member.cafeName).toBe("Banani");
  });

  it("isolates businesses from each other", async () => {
    const client = apiClient();

    // The public catalogue lists every outlet; a team member only their own.
    const anonymous = await client.get("/api/cafes");
    const allCafes = ((await anonymous.json()) as { cafes: Array<{ id: string }> }).cafes;
    expect(allCafes.map((entry) => entry.id)).toEqual(expect.arrayContaining(["gulshan-2", "harbor-1"]));

    const roastStaff = await signIn("staff@roastco.app", "Password123!");
    const scoped = await api<{ cafes: Array<{ id: string }> }>("/api/cafes", { token: roastStaff });
    expect(scoped.data.cafes.map((entry) => entry.id)).not.toContain("harbor-1");

    // Harbor's staff never see Roast & Co. orders, and cannot touch their tables.
    const harbor = await signIn("harbor@roastco.app", "Password123!");
    const harborBoard = await api<{ orders: Array<{ id: string }> }>("/api/staff/orders", { token: harbor });
    const roastBoard = await api<{ orders: Array<{ id: string }> }>("/api/staff/orders", { token: roastStaff });
    const roastIds = new Set(roastBoard.data.orders.map((order) => order.id));
    expect(harborBoard.data.orders.every((order) => !roastIds.has(order.id))).toBe(true);
    expect(
      (
        await api("/api/staff/tables/gulshan-2-table-1", {
          method: "PATCH",
          token: harbor,
          body: JSON.stringify({ seats: 3 }),
        })
      ).status,
    ).toBe(404);

    // Menus belong to a business.
    const harborMenu = await api<{ items: Array<{ id: string }> }>("/api/menu?cafeId=harbor-1");
    const harborIds = harborMenu.data.items.map((entry) => entry.id);
    expect(harborIds).toContain("harbor-flat-white");
    expect(harborIds).not.toContain("caramel-latte");

    const roastAdmin = await signIn("admin@roastco.app", "Password123!");
    const adminMenu = await api<{ items: Array<{ id: string }> }>("/api/admin/menu", { token: roastAdmin });
    expect(adminMenu.data.items.map((entry) => entry.id)).not.toContain("harbor-flat-white");
  });

  it("gives the platform admin a view across every business", async () => {
    const platform = await signIn("platform@roastco.app", "Password123!");
    const me = await api<{ user: { platformAdmin: boolean } }>("/api/auth/me", { token: platform });
    expect(me.data.user.platformAdmin).toBe(true);

    const tenants = await api<{ tenants: Array<{ id: string; branches: number }> }>(
      "/api/platform/tenants",
      { token: platform },
    );
    expect(tenants.data.tenants.map((entry) => entry.id)).toEqual(
      expect.arrayContaining(["roast-co", "harbor-coffee"]),
    );

    // Tenant admins cannot reach the platform tools.
    const admin = await signIn("admin@roastco.app", "Password123!");
    expect((await api("/api/platform/tenants", { token: admin })).status).toBe(403);

    // Create a business and its first outlet.
    const name = `QA Biz ${Date.now().toString().slice(-5)}`;
    const created = await api<{ tenant: { id: string } }>("/api/platform/tenants", {
      method: "POST",
      token: platform,
      body: JSON.stringify({ name }),
    });
    expect(created.status).toBe(201);
    const branch = await api<{ branch: { id: string } }>("/api/platform/branches", {
      method: "POST",
      token: platform,
      body: JSON.stringify({ tenantId: created.data.tenant.id, name: "Main" }),
    });
    expect(branch.status).toBe(201);

    const after = await api<{ tenants: Array<{ id: string; branches: number }> }>(
      "/api/platform/tenants",
      { token: platform },
    );
    expect(after.data.tenants.find((entry) => entry.id === created.data.tenant.id)?.branches).toBe(1);
  });

  it("opens a demo session with a stocked cart", async () => {
    const demo = await api<{ token: string; user: { email: string } }>("/api/auth/demo", { method: "POST" });
    expect(demo.status).toBe(200);
    expect(demo.data.user.email).toBe("maya@roastco.app");
    const cart = await api<{ promoCode: string; lines: unknown[] }>("/api/cart", { token: demo.data.token });
    expect(cart.data.promoCode).toBe("COFFEE10");
    expect(cart.data.lines.length).toBeGreaterThan(0);
  });
});
