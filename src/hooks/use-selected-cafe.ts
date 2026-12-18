import type { CafeDTO } from "../../shared/types";
import { useCafe } from "@/context/cafe";
import { useCatalog } from "@/context/catalog";

/**
 * Resolves the picked outlet against the loaded catalog. Null until the
 * customer has picked one, so screens can still ask them to choose first.
 */
export function useSelectedCafe(): CafeDTO | null {
  const { selectedCafeId } = useCafe();
  const { cafe, cafes } = useCatalog();
  if (!selectedCafeId) return null;
  return cafe(selectedCafeId) ?? cafes[0] ?? null;
}
