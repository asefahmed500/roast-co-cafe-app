/** Typed client for the Roast & Co. Worker API. */
import type {
  AuthResponse,
  CafeDTO,
  CartDTO,
  CartLineInput,
  CreateOrderInput,
  MenuItemDTO,
  OrderDTO,
  PromoDTO,
  ScannedTableDTO,
  UserDTO,
} from "../../shared/types";
import { API_URL } from "./config";

let token: string | null = null;

export function setAuthToken(value: string | null): void {
  token = value;
}

export function authToken(): string | null {
  return token;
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

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
};

async function request<T>(path: string, options: Options = {}): Promise<T> {
  const auth = options.token === undefined ? token : options.token;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) headers.Authorization = `Bearer ${auth}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the café. Check your connection and try again.");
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
  menu: (cafeId?: string) =>
    request<{ items: MenuItemDTO[] }>(`/api/menu${cafeId ? `?cafeId=${encodeURIComponent(cafeId)}` : ""}`),
  cafes: () => request<{ cafes: CafeDTO[] }>("/api/cafes"),
  promo: (code: string, cafeId?: string) =>
    request<{ promo: PromoDTO }>(
      `/api/promos/${encodeURIComponent(code.toUpperCase())}${cafeId ? `?cafeId=${encodeURIComponent(cafeId)}` : ""}`,
    ),
  table: (qrToken: string) => request<{ table: ScannedTableDTO }>(`/api/tables/${encodeURIComponent(qrToken)}`),

  register: (input: { name: string; email: string; password: string }) =>
    request<AuthResponse>("/api/auth/register", { method: "POST", body: input, token: null }),
  login: (input: { email: string; password: string }) =>
    request<AuthResponse>("/api/auth/login", { method: "POST", body: input, token: null }),
  demo: () => request<AuthResponse>("/api/auth/demo", { method: "POST", token: null }),
  me: () => request<{ user: UserDTO }>("/api/auth/me"),
  logout: (auth?: string | null) => request<{ ok: boolean }>("/api/auth/logout", { method: "POST", token: auth }),

  cart: () => request<CartDTO>("/api/cart"),
  saveCart: (lines: CartLineInput[], promoCode: string | null) =>
    request<CartDTO>("/api/cart", { method: "PUT", body: { lines, promoCode } }),

  createOrder: (input: CreateOrderInput) => request<OrderDTO>("/api/orders", { method: "POST", body: input }),
  cancelOrder: (id: string) =>
    request<{ order: OrderDTO }>(`/api/orders/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
  orders: () => request<{ orders: OrderDTO[] }>("/api/orders"),
  order: (id: string) => request<{ order: OrderDTO }>(`/api/orders/${encodeURIComponent(id)}`),
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function fieldIssues(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.issues) {
    return Object.fromEntries(error.issues.map((issue) => [issue.path, issue.message]));
  }
  return {};
}
