/** Thin, typed helpers over D1 prepared statements. */

export type D1Param = string | number | null;

export type UserRow = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: string;
  points: number;
  tier: string;
  coffee_stamps: number;
  created_at: string;
  active: number;
  cafe_id?: string | null;
  tenant_id?: string | null;
  platform_admin?: number;
};

export type MenuRow = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  illustration: string;
  rating: number;
  reviews: number;
  minutes: number;
  tint: string;
  active: number;
  sort_order: number;
  tenant_id?: string | null;
};

export type OrderRow = {
  id: string;
  order_number: number;
  user_id: string;
  cafe_id: string;
  mode: string;
  payment: string;
  payment_status: string;
  time_slot: string;
  items: string;
  subtotal: number;
  discount: number;
  total: number;
  promo_code: string | null;
  eta_minutes: number;
  status: string;
  table_id: string | null;
  pos_source: string;
  idempotency_key: string | null;
  created_at: string;
  served_at: string | null;
  note: string | null;
  started_at: string | null;
  ready_at: string | null;
  paid_at: string | null;
  redeem_points: number;
  points_discount: number;
  table_label?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
};

export type TableRow = {
  id: string;
  cafe_id: string;
  label: string;
  seats: number;
  qr_token: string;
  active: number;
  created_at: string;
  open_orders?: number;
};

export async function all<T>(db: D1Database, sql: string, params: D1Param[] = []): Promise<T[]> {
  const { results } = await db.prepare(sql).bind(...params).all<T>();
  return results ?? [];
}

export async function first<T>(db: D1Database, sql: string, params: D1Param[] = []): Promise<T | null> {
  const row = await db.prepare(sql).bind(...params).first<T>();
  return row ?? null;
}

export async function run(db: D1Database, sql: string, params: D1Param[] = []): Promise<D1Result> {
  return db.prepare(sql).bind(...params).run();
}
