import type { OrderStatus } from "../../shared/types";

export const taka = (amount: number): string => `৳${Math.round(amount).toLocaleString("en-US")}`;

export const clockTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "Order received",
  brewing: "Brewing your drinks",
  ready: "Ready for pickup",
  picked_up: "Picked up",
  cancelled: "Cancelled",
};

export const STATUS_HINT: Record<OrderStatus, string> = {
  received: "The café has your order",
  brewing: "The barista is on it",
  ready: "Come and get it",
  picked_up: "Enjoy!",
  cancelled: "This order was cancelled",
};

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
