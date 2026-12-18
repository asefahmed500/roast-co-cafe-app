/** Platform operator tools: every business (tenant) and its branches. */
import { Hono } from "hono";
import type { TenantDTO } from "../../../shared/types";
import { branchSchema, tenantSchema } from "../../../shared/validation";
import { all, first, run } from "../lib/db";
import { errors, parseOrThrow } from "../lib/errors";
import { jsonBody, requireAuth, requirePlatform, type AppEnv } from "../lib/request";

const slugify = (value: string): string =>
  value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

const platform = new Hono<AppEnv>();

platform.use("*", requireAuth, requirePlatform);

platform.get("/tenants", async (c) => {
  const rows = await all<TenantDTO>(
    c.env.DB,
    `SELECT t.id, t.name, t.slug, t.created_at AS createdAt,
            (SELECT COUNT(*) FROM cafes c WHERE c.tenant_id = t.id) AS branches,
            (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id) AS staff
       FROM tenants t ORDER BY t.created_at`,
  );
  return c.json<{ tenants: TenantDTO[] }>({ tenants: rows });
});

platform.post("/tenants", async (c) => {
  const input = parseOrThrow(tenantSchema, await jsonBody(c));
  let slug = slugify(input.name) || crypto.randomUUID().slice(0, 8);
  if (await first(c.env.DB, "SELECT id FROM tenants WHERE slug = ?", [slug])) {
    slug = `${slug}-${crypto.randomUUID().slice(0, 4)}`;
  }
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await run(c.env.DB, "INSERT INTO tenants (id, name, slug, created_at) VALUES (?, ?, ?, ?)", [
    id,
    input.name,
    slug,
    createdAt,
  ]);
  const tenant: TenantDTO = { id, name: input.name, slug, branches: 0, staff: 0, createdAt };
  return c.json<{ tenant: TenantDTO }>({ tenant }, 201);
});

platform.post("/branches", async (c) => {
  const input = parseOrThrow(branchSchema, await jsonBody(c));
  const tenant = await first<{ id: string }>(c.env.DB, "SELECT id FROM tenants WHERE id = ?", [input.tenantId]);
  if (!tenant) throw errors.badRequest("Unknown business", [{ path: "tenantId", message: "Unknown business" }]);

  const base = `${input.tenantId}-${slugify(input.name)}`.slice(0, 60);
  let id = base;
  if (await first(c.env.DB, "SELECT id FROM cafes WHERE id = ?", [id])) {
    id = `${base}-${crypto.randomUUID().slice(0, 4)}`;
  }
  const max = await first<{ next: number }>(
    c.env.DB,
    "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM cafes",
  );
  await run(
    c.env.DB,
    `INSERT INTO cafes (id, name, address, distance, open_until, tint, sort_order, tenant_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.name, input.address ?? "New outlet", "–", "10 pm", "#ECDCC2", max?.next ?? 1, input.tenantId],
  );
  return c.json({ branch: { id, name: input.name, tenantId: input.tenantId } }, 201);
});

export default platform;
