import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CafeDTO } from "../../shared/types";
import { useCatalog } from "./catalog";
import { getStored, setStored } from "@/lib/storage";

const CAFE_KEY = "roastco.cafe";

type CafeContextValue = {
  selectedCafe: CafeDTO | null;
  selectCafe: (id: string) => void;
  clearCafe: () => void;
};

const CafeContext = createContext<CafeContextValue | null>(null);

export function CafeProvider({ children }: { children: React.ReactNode }) {
  const { cafes, cafe } = useCatalog();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getStored(CAFE_KEY).then((stored) => {
      if (!cancelled && stored) setSelectedId(stored);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectCafe = useCallback((id: string) => {
    setSelectedId(id);
    void setStored(CAFE_KEY, id);
  }, []);

  const clearCafe = useCallback(() => {
    setSelectedId(null);
    void setStored(CAFE_KEY, "");
  }, []);

  const selectedCafe = useMemo(() => {
    if (!selectedId) return null;
    return cafe(selectedId) ?? cafes[0] ?? null;
  }, [selectedId, cafe, cafes]);

  const value = useMemo<CafeContextValue>(
    () => ({ selectedCafe, selectCafe, clearCafe }),
    [selectedCafe, selectCafe, clearCafe],
  );

  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>;
}

export function useCafe(): CafeContextValue {
  const context = useContext(CafeContext);
  if (!context) throw new Error("useCafe must be used inside CafeProvider");
  return context;
}
