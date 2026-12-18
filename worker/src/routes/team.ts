/** Admin team management: create waiter/barista/admin accounts, deactivate them. */
import { Hono } from "hono";
import type { StaffMemberDTO } from "../../../shared/types";
import { staffMemberSchema, staffMemberUpdateSchema } from "../../../shared/validation";
import { hashPassword } from "../lib/auth";
import { all, first, run, type UserRow } from "../lib/db";
import { toStaffDTO } from "../lib/dto";
import { errors, parseOrThrow } from "../lib/errors";
import { jsonBody, requireAuth, requireRole, withTenant, type AppEnv } from "../lib/request";
import { resolveTenant } from "../lib/tenant";

const team = new Hono<AppEnv>();

team.use("*", requireAuth, requireRole("admin"), withTenant);

team.get("/", async (c) => {
  const scope = c.get("tenantId");
  const rows = await all<UserRow & { cafe_name: string | null; tenant_name: string | null }>(
    c.env.DB,
    `SELECT u.*, c.name AS cafe_name, t.name AS tenant_name FROM users u
       LEFT JOIN cafes c ON c.id = u.cafe_id
       LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE u.role IN ('staff', 'admin') ${scope ? "AND u.tenant_id = ?" : ""}
      ORDER BY u.created_at`,
    scope ? [scope] : [],
  );
  return c.json<{ members: StaffMemberDTO[] }>({ members: rows.map(toStaffDTO) });
});

team.post("/", async (c) => {
  const input = parseOrThrow(staffMemberSchema, await jsonBody(c));
  const tenantId = await resolveTenant(c.env.DB, c.get("tenantId"), input.cafeId);
  const email = input.email.toLowerCase().trim();
  const existing = await first<{ id: string }>(c.env.DB, "SELECT id FROM users WHERE email = ?", [email]);
  if (existing) throw errors.conflict("An account with this email already exists");
  if (input.cafeId) {
    const cafe = await first<{ id: string }>(
      c.env.DB,
      "SELECT id FROM cafes WHERE id = ? AND tenant_id = ?",
      [input.cafeId, tenantId],
    );
    if (!cafe) throw errors.badRequest("Unknown café", [{ path: "cafeId", message: "Unknown café" }]);
  }

  const id = crypto.randomUUID();
  await run(
    c.env.DB,
    `INSERT INTO users (id, email, name, password_hash, role, points, tier, coffee_stamps, created_at, cafe_id, tenant_id)
     VALUES (?, ?, ?, ?, ?, 0, 'Bronze', 0, ?, ?, ?)`,
    [
      id,
      email,
      input.name,
      await hashPassword(input.password),
      input.role,
      new Date().toISOString(),
      input.cafeId ?? null,
      tenantId,
    ],
  );
  const row = await first<UserRow & { cafe_name: string | null; tenant_name: string | null }>(
    c.env.DB,
    `SELECT u.*, c.name AS cafe_name, t.name AS tenant_name FROM users u
       LEFT JOIN cafes c ON c.id = u.cafe_id
       LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE u.id = ?`,
    [id],
  );
  return c.json<{ member: StaffMemberDTO }>({ member: toStaffDTO(row!) }, 201);
});

team.patch("/:id", async (c) => {
  const input = parseOrThrow(staffMemberUpdateSchema, await jsonBody(c));
  const id = c.req.param("id");
  const actor = c.get("user");
  if (id === actor.id && !input.active) {
    throw errors.conflict("You cannot deactivate your own account");
  }
  const existing = await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE id = ?", [id]);
  if (!existing || !["staff", "admin"].includes(existing.role)) {
    throw errors.notFound("Team member not found");
  }
  const scope = c.get("tenantId");
  if (scope && existing.tenant_id !== scope) throw errors.notFound("Team member not found");

  await run(c.env.DB, "UPDATE users SET active = ? WHERE id = ?", [input.active ? 1 : 0, id]);
  // A deactivated member is signed out everywhere immediately.
  if (!input.active) await run(c.env.DB, "DELETE FROM sessions WHERE user_id = ?", [id]);

  const row = await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE id = ?", [id]);
  return c.json<{ member: StaffMemberDTO }>({ member: toStaffDTO(row!) });
});

export default team;
