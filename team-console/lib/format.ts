import type { OrderStatus } from "./types";

export const taka = (amount: number): string => `৳${amount.toLocaleString("en-US")}`;

export const clockTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "Received",
  brewing: "Brewing",
  ready: "Ready",
  picked_up: "Picked up",
  cancelled: "Cancelled",
};

export const PAYMENT_LABEL: Record<"pending" | "pay_at_counter" | "paid", string> = {
  pending: "Unpaid",
  pay_at_counter: "Pay at counter",
  paid: "Paid",
};

export const NEXT_ACTION: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  received: { status: "brewing", label: "Start brewing" },
  brewing: { status: "ready", label: "Mark ready" },
  ready: { status: "picked_up", label: "Mark picked up" },
};

/** Whole minutes since an order was placed, for kitchen ticket ageing. */
export function minutesAgo(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
}
