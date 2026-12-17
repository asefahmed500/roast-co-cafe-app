/** Row → API DTO mapping shared by the entry point and route modules. */
import type { AdminMenuItemDTO, MenuItemDTO, TableDTO, UserDTO } from "../../../shared/types";
import type { MenuRow, TableRow, UserRow } from "./db";

export const toUserDTO = (user: UserRow): UserDTO => ({
  id: user.id,
  email: user.email,
  name: user.name,
  points: user.points,
  tier: user.tier,
  coffeeStamps: user.coffee_stamps,
  role: (user.role as UserDTO["role"]) ?? "customer",
});

export const toMenuDTO = (row: MenuRow): MenuItemDTO => ({
  id: row.id,
  name: row.name,
  description: row.description,
  price: row.price,
  illustration: row.illustration as MenuItemDTO["illustration"],
  category: row.category as MenuItemDTO["category"],
  rating: row.rating,
  reviews: row.reviews,
  minutes: row.minutes,
  tint: row.tint,
});

export const toAdminMenuDTO = (row: MenuRow & { active: number }): AdminMenuItemDTO => ({
  ...toMenuDTO(row),
  active: row.active === 1,
});

export const toTableDTO = (row: TableRow): TableDTO => ({
  id: row.id,
  cafeId: row.cafe_id,
  label: row.label,
  seats: row.seats,
  active: row.active === 1,
  qrToken: row.qr_token,
  openOrders: row.open_orders ?? 0,
});
