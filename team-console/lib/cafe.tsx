"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import type { CafeDTO } from "./types";

const CAFE_KEY = "roastco.console.cafe";

type CafeContextValue = {
  cafes: CafeDTO[];
  selectedCafe: CafeDTO | null;
  selectCafe: (id: string) => void;
  loading: boolean;
};

const CafeContext = createContext<CafeContextValue | null>(null);

export function CafeProvider({ children }: { children: React.ReactNode }) {
  const [cafes, setCafes] = useState<CafeDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api
      .cafes()
      .then((result) => {
        if (cancelled) return;
        setCafes(result.cafes);
        const saved = typeof window === "undefined" ? null : localStorage.getItem(CAFE_KEY);
        const initial = result.cafes.find((cafe) => cafe.id === saved)?.id ?? result.cafes[0]?.id ?? null;
        setSelectedId(initial);
      })
      .catch(() => {
        // The console still renders; pages show their own error state.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectCafe = useCallback((id: string) => {
    setSelectedId(id);
    try {
      localStorage.setItem(CAFE_KEY, id);
    } catch {
      // Best effort.
    }
  }, []);

  const selectedCafe = useMemo(
    () => cafes.find((cafe) => cafe.id === selectedId) ?? cafes[0] ?? null,
    [cafes, selectedId],
  );

  const value = useMemo<CafeContextValue>(
    () => ({ cafes, selectedCafe, selectCafe, loading }),
    [cafes, selectedCafe, selectCafe, loading],
  );

  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>;
}

export function useCafe(): CafeContextValue {
  const context = useContext(CafeContext);
  if (!context) throw new Error("useCafe must be used inside CafeProvider");
  return context;
}
