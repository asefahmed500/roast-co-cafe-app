/** Row → DTO mappers. DTOs are the only shapes that leave the Worker. */
import type { AdminMenuItemDTO, MenuItemDTO, StaffMemberDTO, TableDTO, UserDTO } from "../../../shared/types";
import type { MenuRow, TableRow, UserRow } from "./db";

export function toUserDTO(row: UserRow): UserDTO {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as UserDTO["role"],
    points: row.points,
    tier: row.tier,
    coffeeStamps: row.coffee_stamps,
    platformAdmin: row.platform_admin === 1,
  };
}

export function toMenuDTO(row: MenuRow): MenuItemDTO {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price,
    category: row.category as MenuItemDTO["category"],
    illustration: row.illustration as MenuItemDTO["illustration"],
    rating: row.rating,
    reviews: row.reviews,
    minutes: row.minutes,
    tint: row.tint,
  };
}

export function toAdminMenuDTO(row: MenuRow & { available?: number }): AdminMenuItemDTO {
  return {
    ...toMenuDTO(row),
    active: row.active === 1,
    sortOrder: row.sort_order,
    available: (row.available ?? 1) === 1,
  };
}

export function toTableDTO(row: TableRow): TableDTO {
  return {
    id: row.id,
    cafeId: row.cafe_id,
    label: row.label,
    seats: row.seats,
    qrToken: row.qr_token,
    active: row.active === 1,
    openOrders: row.open_orders ?? 0,
    createdAt: row.created_at,
  };
}

export function toStaffDTO(
  row: UserRow & { cafe_name?: string | null; tenant_name?: string | null },
): StaffMemberDTO {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as StaffMemberDTO["role"],
    active: row.active === 1,
    createdAt: row.created_at,
    cafeId: row.cafe_id ?? null,
    cafeName: row.cafe_name ?? null,
    tenantId: row.tenant_id ?? null,
    tenantName: row.tenant_name ?? null,
    platformAdmin: row.platform_admin === 1,
  };
}
