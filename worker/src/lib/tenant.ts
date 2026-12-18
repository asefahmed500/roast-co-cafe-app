/** Tenant resolution shared by the console endpoints. */
import { first } from "./db";
import { errors } from "./errors";

/** The tenant that owns a branch, or null if the branch does not exist. */
export async function tenantOfCafe(db: D1Database, cafeId?: string | null): Promise<string | null> {
  if (!cafeId) return null;
  const row = await first<{ tenant_id: string | null }>(
    db,
    "SELECT tenant_id FROM cafes WHERE id = ?",
    [cafeId],
  );
  return row?.tenant_id ?? null;
}

/**
 * The tenant a write should land in: the actor's own tenant, or - for the
 * platform admin - the tenant of the outlet they picked in the console.
 */
export async function resolveTenant(
  db: D1Database,
  scope: string | null,
  cafeId?: string | null,
): Promise<string> {
  const tenant = scope ?? (await tenantOfCafe(db, cafeId));
  if (!tenant) throw errors.badRequest("Pick an outlet in the header first");
  return tenant;
}

/** Rejects a branch that belongs to another business. */
export async function assertCafeTenant(
  db: D1Database,
  scope: string | null,
  cafeId: string,
): Promise<void> {
  if (!scope) return;
  const row = await first<{ id: string }>(db, "SELECT id FROM cafes WHERE id = ? AND tenant_id = ?", [
    cafeId,
    scope,
  ]);
  if (!row) throw errors.notFound("Café not found");
}
