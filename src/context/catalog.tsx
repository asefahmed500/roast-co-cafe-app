import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CafeDTO, MenuItemDTO } from "../../shared/types";
import { api } from "@/lib/api";
import { FALLBACK_CAFES, FALLBACK_MENU } from "@/data/menu";
import { useCafe } from "./cafe";

type CatalogContextValue = {
  menu: MenuItemDTO[];
  cafes: CafeDTO[];
  loading: boolean;
  offline: boolean;
  item: (id: string) => MenuItemDTO | undefined;
  cafe: (id: string) => CafeDTO | undefined;
  refresh: () => Promise<void>;
};

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { selectedCafeId } = useCafe();
  const [menu, setMenu] = useState<MenuItemDTO[]>(FALLBACK_MENU);
  const [cafes, setCafes] = useState<CafeDTO[]>(FALLBACK_CAFES);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(async () => {
    try {
      // The menu is per outlet: each branch can 86 its own items.
      const [menuResult, cafeResult] = await Promise.all([
        api.menu(selectedCafeId ?? undefined),
        api.cafes(),
      ]);
      setMenu(menuResult.items);
      setCafes(cafeResult.cafes);
      setOffline(false);
    } catch {
      // Keep the bundled catalog: browsing works without a connection.
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, [selectedCafeId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<CatalogContextValue>(
    () => ({
      menu,
      cafes,
      loading,
      offline,
      item: (id) => menu.find((entry) => entry.id === id),
      cafe: (id) => cafes.find((entry) => entry.id === id),
      refresh,
    }),
    [menu, cafes, loading, offline, refresh],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const context = useContext(CatalogContext);
  if (!context) throw new Error("useCatalog must be used inside CatalogProvider");
  return context;
}
