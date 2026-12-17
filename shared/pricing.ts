/** Option surcharges. The server always recomputes a line's unit price from the
 * menu price plus these rules, so a client-sent price is never trusted. */

const SIZE_SURCHARGE: Record<string, number> = { S: -20, M: 0, L: 60 };
const MILK_SURCHARGE: Record<string, number> = { Whole: 0, Oat: 40, Almond: 40 };

export function unitPriceFor(base: number, options?: { size?: string; milk?: string }): number {
  const size = options?.size ? SIZE_SURCHARGE[options.size] ?? 0 : 0;
  const milk = options?.milk ? MILK_SURCHARGE[options.milk] ?? 0 : 0;
  return Math.max(1, base + size + milk);
}

/** Client-side conveniences for the option pickers (the server only trusts unitPriceFor). */
export const DEFAULT_OPTIONS = { size: "M", milk: "Whole" } as const;

export function optionsLabel(options?: { size?: string; milk?: string }): string {
  if (!options) return "Medium · Whole milk";
  return `${options.size} · ${options.milk} milk`;
}
