/** Admin-only menu management: full CRUD over menu_items. */
import { Hono } from "hono";
import type { AdminMenuItemDTO } from "../../../shared/types";
import { menuItemSchema, menuItemUpdateSchema } from "../../../shared/validation";
import { all, first, run, type MenuRow } from "../lib/db";
import { toAdminMenuDTO } from "../lib/dto";
import { errors, parseOrThrow } from "../lib/errors";
import { jsonBody, requireAuth, requireRole, type AppEnv } from "../lib/request";

const TINT_BY_CATEGORY: Record<string, string> = {
  Hot: "#ECDCC2",
  Cold: "#DFE6D3",
  Bakery: "#DFE6D3",
  Tea: "#DFE6D3",
};

const slugify = (name: string): string =>
  name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

type AdminMenuRow = MenuRow & { active: number };

const adminMenu = new Hono<AppEnv>();

adminMenu.use("*", requireAuth, requireRole("admin"));

adminMenu.get("/", async (c) => {
  const rows = await all<AdminMenuRow>(c.env.DB, "SELECT * FROM menu_items ORDER BY sort_order, name");
  return c.json<{ items: AdminMenuItemDTO[] }>({ items: rows.map(toAdminMenuDTO) });
});

adminMenu.post("/", async (c) => {
  const input = parseOrThrow(menuItemSchema, await jsonBody(c));
  const id = slugify(input.name);
  if (!id) throw errors.badRequest("Enter an item name", [{ path: "name", message: "Invalid name" }]);

  const existing = await first<{ active: number }>(c.env.DB, "SELECT active FROM menu_items WHERE id = ?", [id]);
  if (existing) {
    throw errors.conflict(
      existing.active === 1
        ? "An item with this name already exists"
        : "An item with this name exists but is archived. Rename it or restore the archived item.",
    );
  }

  const max = await first<{ next: number }>(c.env.DB, "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM menu_items");
  await run(
    c.env.DB,
    `INSERT INTO menu_items
       (id, name, description, price, illustration, category, rating, reviews, minutes, tint, active, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name,
      input.description,
      input.price,
      input.illustration ?? "cup",
      input.category,
      input.rating ?? 4.5,
      input.reviews ?? 0,
      input.minutes ?? 5,
      TINT_BY_CATEGORY[input.category] ?? "#ECDCC2",
      input.active === false ? 0 : 1,
      input.sortOrder ?? max?.next ?? 1,
    ],
  );
  const row = await first<AdminMenuRow>(c.env.DB, "SELECT * FROM menu_items WHERE id = ?", [id]);
  return c.json<{ item: AdminMenuItemDTO }>({ item: toAdminMenuDTO(row!) }, 201);
});

adminMenu.put("/:id", async (c) => {
  const input = parseOrThrow(menuItemUpdateSchema, await jsonBody(c));
  const id = c.req.param("id");
  const existing = await first<AdminMenuRow>(c.env.DB, "SELECT * FROM menu_items WHERE id = ?", [id]);
  if (!existing) throw errors.notFound("Menu item not found");

  const sets: string[] = [];
  const params: Array<string | number> = [];
  const set = (column: string, value: string | number) => {
    sets.push(`${column} = ?`);
    params.push(value);
  };
  if (input.name !== undefined) set("name", input.name);
  if (input.description !== undefined) set("description", input.description);
  if (input.price !== undefined) set("price", input.price);
  if (input.category !== undefined) {
    set("category", input.category);
    set("tint", TINT_BY_CATEGORY[input.category] ?? existing.tint);
  }
  if (input.illustration !== undefined) set("illustration", input.illustration);
  if (input.rating !== undefined) set("rating", input.rating);
  if (input.reviews !== undefined) set("reviews", input.reviews);
  if (input.minutes !== undefined) set("minutes", input.minutes);
  if (input.active !== undefined) set("active", input.active ? 1 : 0);
  if (input.sortOrder !== undefined) set("sort_order", input.sortOrder);
  if (sets.length === 0) throw errors.badRequest("Nothing to update");

  params.push(id);
  await run(c.env.DB, `UPDATE menu_items SET ${sets.join(", ")} WHERE id = ?`, params);
  const row = await first<AdminMenuRow>(c.env.DB, "SELECT * FROM menu_items WHERE id = ?", [id]);
  return c.json<{ item: AdminMenuItemDTO }>({ item: toAdminMenuDTO(row!) });
});

adminMenu.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const existing = await first<{ id: string }>(c.env.DB, "SELECT id FROM menu_items WHERE id = ?", [id]);
  if (!existing) throw errors.notFound("Menu item not found");
  // Soft delete (idempotent): past orders keep their snapshot and the id stays reserved.
  await run(c.env.DB, "UPDATE menu_items SET active = 0 WHERE id = ?", [id]);
  return c.json({ ok: true });
});

export default adminMenu;
