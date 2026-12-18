/** Admin offer management: promo codes, optionally limited to one outlet. */
import { Hono } from "hono";
import type { PromoDTO } from "../../../shared/types";
import { promoCreateSchema, promoUpdateSchema } from "../../../shared/validation";
import { all, first, run, type D1Param } from "../lib/db";
import { errors, parseOrThrow } from "../lib/errors";
import { jsonBody, requireAuth, requireRole, withTenant, type AppEnv } from "../lib/request";
import { resolveTenant } from "../lib/tenant";

type PromoRow = { code: string; percent: number; active: number; cafe_id: string | null };

const toPromoDTO = (row: PromoRow): PromoDTO => ({
  code: row.code,
  percent: row.percent,
  active: row.active === 1,
  cafeId: row.cafe_id,
});

const promos = new Hono<AppEnv>();

promos.use("*", requireAuth, requireRole("admin"), withTenant);

promos.get("/", async (c) => {
  const scope = c.get("tenantId");
  const rows = await all<PromoRow>(
    c.env.DB,
    `SELECT * FROM promos ${scope ? "WHERE tenant_id = ?" : ""} ORDER BY code`,
    scope ? [scope] : [],
  );
  return c.json<{ promos: PromoDTO[] }>({ promos: rows.map(toPromoDTO) });
});

promos.post("/", async (c) => {
  const input = parseOrThrow(promoCreateSchema, await jsonBody(c));
  const tenantId = await resolveTenant(c.env.DB, c.get("tenantId"), input.cafeId);
  const existing = await first<PromoRow>(c.env.DB, "SELECT * FROM promos WHERE code = ?", [input.code]);
  if (existing) {
    throw errors.conflict(
      existing.active === 1
        ? "That code already exists"
        : "That code exists but is archived. Restore it instead.",
    );
  }
  if (input.cafeId) {
    const cafe = await first<{ id: string }>(c.env.DB, "SELECT id FROM cafes WHERE id = ? AND tenant_id = ?", [
      input.cafeId,
      tenantId,
    ]);
    if (!cafe) throw errors.badRequest("Unknown café", [{ path: "cafeId", message: "Unknown café" }]);
  }

  await run(
    c.env.DB,
    "INSERT INTO promos (code, percent, active, cafe_id, tenant_id) VALUES (?, ?, ?, ?, ?)",
    [input.code, input.percent, input.active === false ? 0 : 1, input.cafeId ?? null, tenantId],
  );
  const row = await first<PromoRow>(c.env.DB, "SELECT * FROM promos WHERE code = ?", [input.code]);
  return c.json<{ promo: PromoDTO }>({ promo: toPromoDTO(row!) }, 201);
});

promos.patch("/:code", async (c) => {
  const input = parseOrThrow(promoUpdateSchema, await jsonBody(c));
  const code = c.req.param("code").toUpperCase();
  const scope = c.get("tenantId");
  const existing = await first<PromoRow & { tenant_id: string | null }>(
    c.env.DB,
    "SELECT * FROM promos WHERE code = ?",
    [code],
  );
  if (!existing || (scope && existing.tenant_id !== scope)) throw errors.notFound("Promo not found");

  const sets: string[] = [];
  const params: D1Param[] = [];
  if (input.percent !== undefined) {
    sets.push("percent = ?");
    params.push(input.percent);
  }
  if (input.cafeId !== undefined) {
    if (input.cafeId) {
      const cafe = await first<{ id: string }>(
        c.env.DB,
        "SELECT id FROM cafes WHERE id = ? AND tenant_id = ?",
        [input.cafeId, existing.tenant_id],
      );
      if (!cafe) throw errors.badRequest("Unknown café", [{ path: "cafeId", message: "Unknown café" }]);
    }
    sets.push("cafe_id = ?");
    params.push(input.cafeId);
  }
  if (input.active !== undefined) {
    sets.push("active = ?");
    params.push(input.active ? 1 : 0);
  }
  if (sets.length === 0) throw errors.badRequest("Nothing to update");

  params.push(code);
  await run(c.env.DB, `UPDATE promos SET ${sets.join(", ")} WHERE code = ?`, params);
  const row = await first<PromoRow>(c.env.DB, "SELECT * FROM promos WHERE code = ?", [code]);
  if (!row) throw errors.notFound("Promo not found");
  return c.json<{ promo: PromoDTO }>({ promo: toPromoDTO(row) });
});

export default promos;
