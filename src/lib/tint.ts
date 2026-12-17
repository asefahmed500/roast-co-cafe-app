/**
 * Maps the tint hex values the API stores (per category / café) to semantic
 * color classes, so screens never need inline backgroundColor styles.
 */
const TINT_CLASS: Record<string, string> = {
  "#ECDCC2": "bg-latte",
  "#DFE6D3": "bg-sage-tint",
  "#F6E8D3": "bg-caramel-tint",
};

export function tintClass(tint?: string): string {
  if (!tint) return "bg-latte";
  return TINT_CLASS[tint.toUpperCase()] ?? "bg-latte";
}
