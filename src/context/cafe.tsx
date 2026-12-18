import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getStored, setStored } from "@/lib/storage";

const CAFE_KEY = "roastco.cafe";

type CafeContextValue = {
  /** The outlet the customer picked, resolved against the catalog elsewhere. */
  selectedCafeId: string | null;
  selectCafe: (id: string) => void;
  clearCafe: () => void;
};

const CafeContext = createContext<CafeContextValue | null>(null);

export function CafeProvider({ children }: { children: React.ReactNode }) {
  const [selectedCafeId, setSelectedId] = useState<string | null>(null);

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

  const value = useMemo<CafeContextValue>(
    () => ({ selectedCafeId, selectCafe, clearCafe }),
    [selectedCafeId, selectCafe, clearCafe],
  );

  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>;
}

export function useCafe(): CafeContextValue {
  const context = useContext(CafeContext);
  if (!context) throw new Error("useCafe must be used inside CafeProvider");
  return context;
}
