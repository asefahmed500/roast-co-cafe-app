/** Typed client for the Roast & Co. Worker API. */
import type {
  AdminMenuItemDTO,
  AdminStatsDTO,
  AuthResponse,
  CafeDTO,
  MenuItemDTO,
  OrderDTO,
  OrderStatus,
  PromoDTO,
  ScannedTableDTO,
  StaffMemberDTO,
  StaffOrderDTO,
  TableDTO,
  TenantDTO,
  UserDTO,
} from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8787").replace(/\/$/, "");
export const CUSTOMER_URL = (process.env.NEXT_PUBLIC_CUSTOMER_URL ?? "http://127.0.0.1:8082").replace(/\/$/, "");

const TOKEN_KEY = "roastco.console.token";

export function readToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function writeToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable in private modes; the session still works in memory.
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.token === undefined ? readToken() : options.token;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the API running?");
  }

  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const error = (
      payload as { error?: { message?: string; issues?: Array<{ path: string; message: string }> } } | null
    )?.error;
    throw new ApiError(response.status, error?.message ?? "Something went wrong. Please try again.", error?.issues);
  }
  return payload as T;
}

export const api = {
  signIn: (input: { email: string; password: string }) =>
    request<AuthResponse>("/api/auth/login", { method: "POST", body: input, token: null }),

  me: () => request<{ user: UserDTO }>("/api/auth/me"),

  logout: (token?: string | null) => request<{ ok: boolean }>("/api/auth/logout", { method: "POST", token }),

  cafes: () => request<{ cafes: CafeDTO[] }>("/api/cafes"),

  menu: () => request<{ items: MenuItemDTO[] }>("/api/menu"),

  promo: (code: string) => request<{ promo: PromoDTO }>(`/api/promos/${encodeURIComponent(code.toUpperCase())}`),

  scannedTable: (qrToken: string) =>
    request<{ table: ScannedTableDTO }>(`/api/tables/${encodeURIComponent(qrToken)}`),

  adminMenu: (cafeId?: string) =>
    request<{ items: AdminMenuItemDTO[] }>(
      `/api/admin/menu${cafeId ? `?cafeId=${encodeURIComponent(cafeId)}` : ""}`,
    ),

  setAvailability: (id: string, cafeId: string, available: boolean) =>
    request<{ item: AdminMenuItemDTO }>(
      `/api/admin/menu/${encodeURIComponent(id)}/availability`,
      { method: "PATCH", body: { cafeId, available } },
    ),

  promos: () => request<{ promos: PromoDTO[] }>("/api/admin/promos"),

  createPromo: (input: { code: string; percent: number; cafeId?: string | null }) =>
    request<{ promo: PromoDTO }>("/api/admin/promos", { method: "POST", body: input }),

  updatePromo: (code: string, input: { percent?: number; cafeId?: string | null; active?: boolean }) =>
    request<{ promo: PromoDTO }>(`/api/admin/promos/${encodeURIComponent(code)}`, {
      method: "PATCH",
      body: input,
    }),

  createMenuItem: (input: Record<string, unknown>) =>
    request<{ item: AdminMenuItemDTO }>("/api/admin/menu", { method: "POST", body: input }),

  updateMenuItem: (id: string, input: Record<string, unknown>) =>
    request<{ item: AdminMenuItemDTO }>(`/api/admin/menu/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: input,
    }),

  archiveMenuItem: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/menu/${encodeURIComponent(id)}`, { method: "DELETE" }),

  staffOrders: (params: { cafeId?: string; status?: string; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.cafeId) query.set("cafeId", params.cafeId);
    if (params.status) query.set("status", params.status);
    if (params.limit) query.set("limit", String(params.limit));
    const suffix = query.size ? `?${query.toString()}` : "";
    return request<{ orders: StaffOrderDTO[] }>(`/api/staff/orders${suffix}`);
  },

  updateOrderStatus: (id: string, status: OrderStatus) =>
    request<{ order: OrderDTO }>(`/api/staff/orders/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: { status },
    }),

  markOrderPaid: (id: string, paid: boolean) =>
    request<{ order: OrderDTO }>(`/api/staff/orders/${encodeURIComponent(id)}/payment`, {
      method: "PATCH",
      body: { paid },
    }),

  team: () => request<{ members: StaffMemberDTO[] }>("/api/admin/team"),

  createTeamMember: (input: {
    name: string;
    email: string;
    password: string;
    role: string;
    cafeId?: string | null;
  }) => request<{ member: StaffMemberDTO }>("/api/admin/team", { method: "POST", body: input }),

  updateTeamMember: (id: string, input: { active: boolean }) =>
    request<{ member: StaffMemberDTO }>(`/api/admin/team/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    }),

  createCounterOrder: (input: Record<string, unknown>) =>
    request<OrderDTO>("/api/staff/orders", { method: "POST", body: input }),

  tables: (cafeId?: string) =>
    request<{ tables: TableDTO[] }>(`/api/staff/tables${cafeId ? `?cafeId=${encodeURIComponent(cafeId)}` : ""}`),

  createTable: (input: { cafeId: string; label: string; seats?: number }) =>
    request<{ table: TableDTO }>("/api/staff/tables", { method: "POST", body: input }),

  updateTable: (id: string, input: { label?: string; seats?: number; active?: boolean }) =>
    request<{ table: TableDTO }>(`/api/staff/tables/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    }),

  deleteTable: (id: string) =>
    request<{ ok: boolean }>(`/api/staff/tables/${encodeURIComponent(id)}`, { method: "DELETE" }),

  /** The QR endpoint is authenticated, so it is fetched as a blob for <img>. */
  tableQr: async (id: string): Promise<Blob> => {
    const token = readToken();
    const response = await fetch(`${API_URL}/api/staff/tables/${encodeURIComponent(id)}/qr.svg`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) throw new ApiError(response.status, "Could not load the QR code");
    return response.blob();
  },

  stats: (cafeId?: string) =>
    request<AdminStatsDTO>(`/api/staff/stats${cafeId ? `?cafeId=${encodeURIComponent(cafeId)}` : ""}`),

  tenants: () => request<{ tenants: TenantDTO[] }>("/api/platform/tenants"),

  createTenant: (name: string) =>
    request<{ tenant: TenantDTO }>("/api/platform/tenants", { method: "POST", body: { name } }),

  createBranch: (input: { tenantId: string; name: string; address?: string }) =>
    request<{ branch: { id: string } }>("/api/platform/branches", { method: "POST", body: input }),
};
