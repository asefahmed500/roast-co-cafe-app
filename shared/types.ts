/**
 * The single API contract shared by the customer app, the web console and the
 * Worker. Keep this file framework-free: it must type-check in Expo, Next and
 * the Workers runtime alike.
 */

export type Role = "customer" | "staff" | "admin";

export type OrderStatus = "received" | "brewing" | "ready" | "picked_up" | "cancelled";

/** Where an order came from: the customer app, the counter till, or a table QR. */
export type PosSource = "app" | "pos" | "qr";

export type PaymentMethod = "bkash" | "nagad" | "card" | "cash";

export type PaymentStatus = "pending" | "pay_at_counter" | "paid";

export type OrderMode = "pickup" | "dine";

export type UserDTO = {
  id: string;
  name: string;
  email: string;
  role: Role;
  points: number;
  tier: string;
  coffeeStamps: number;
  /** SaaS operator: oversees every business on the platform. */
  platformAdmin: boolean;
};

export type CafeDTO = {
  id: string;
  name: string;
  address: string;
  distance: string;
  openUntil: string;
  tint: string;
};

export type MenuItemDTO = {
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
};

export type OrderItemDTO = {
  id: string;
  name: string;
  qty: number;
  note: string;
  /** Unit price after option surcharges, always recomputed server-side. */
  price: number;
};

export type OrderDTO = {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  items: OrderItemDTO[];
  subtotal: number;
  discount: number;
  total: number;
  promoCode: string | null;
  paymentStatus: PaymentStatus;
  cafeId: string;
  mode: OrderMode;
  payment: PaymentMethod;
  timeSlot: string;
  etaMinutes: number;
  minutesLeft: number;
  createdAt: string;
  tableId: string | null;
  tableLabel: string | null;
  posSource: PosSource;
  /** Free-text note from the customer, shown on the kitchen ticket. */
  note: string | null;
  /** Points burned on this order and the discount they bought. */
  redeemPoints: number;
  pointsDiscount: number;
  startedAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  paidAt: string | null;
};

export type StaffOrderDTO = OrderDTO & {
  customerName: string;
  customerEmail: string;
};

export type TableDTO = {
  id: string;
  cafeId: string;
  label: string;
  seats: number;
  qrToken: string;
  active: boolean;
  openOrders: number;
  createdAt: string;
};

/** Public table info resolved from a scanned QR code. */
export type ScannedTableDTO = {
  id: string;
  label: string;
  seats: number;
  cafeId: string;
  cafeName: string;
};

export type AdminMenuItemDTO = MenuItemDTO & {
  active: boolean;
  sortOrder: number;
  /** Available at the branch the admin is looking at. */
  available: boolean;
};

export type AdminStatsDTO = {
  ordersToday: number;
  revenueToday: number;
  openOrders: number;
  tables: number;
  topItems: Array<{ name: string; qty: number }>;
};

export type AuthResponse = {
  token: string;
  user: UserDTO;
};

/** Demo sign-in also seeds device-side favourites and points at the showcase order. */
export type DemoResponse = AuthResponse & {
  favorites: string[];
  featuredOrderId: string;
};

export type CartLineInput = {
  id: string;
  qty: number;
  note: string;
  options?: { size?: string; milk?: string };
};

export type CartDTO = {
  lines: CartLineInput[];
  promoCode: string | null;
  updatedAt: string | null;
};

export type CreateOrderInput = {
  cafeId: string;
  mode: OrderMode;
  payment: PaymentMethod;
  timeSlot: string;
  items: CartLineInput[];
  promoCode?: string;
  tableId?: string;
  idempotencyKey?: string;
  note?: string;
  redeemPoints?: number;
};

/** Counter / POS order: same shape, plus who it is for. */
export type StaffOrderInput = CreateOrderInput & {
  customerEmail?: string;
};

export type PromoDTO = { code: string; percent: number; cafeId?: string | null; active?: boolean };

/** Team member row for the admin's staff management page. */
export type StaffMemberDTO = {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: string;
  /** The outlet they work at, or null for every outlet. */
  cafeId: string | null;
  cafeName: string | null;
  /** The business they belong to. */
  tenantId: string | null;
  tenantName: string | null;
  platformAdmin: boolean;
};

/** A business on the platform, as the platform admin sees it. */
export type TenantDTO = {
  id: string;
  name: string;
  slug: string;
  branches: number;
  staff: number;
  createdAt: string;
};

export type ApiErrorBody = {
  error: { code: string; message: string; issues?: Array<{ path: string; message: string }> };
};
