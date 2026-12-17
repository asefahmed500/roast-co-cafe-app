"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import type { CafeDTO } from "./types";

const CAFE_KEY = "roastco.console.cafe";

type CafeContextValue = {
  cafes: CafeDTO[];
  selectedCafe: CafeDTO | null;
  selectCafe: (id: string) => void;
};

const CafeContext = createContext<CafeContextValue | null>(null);

export function CafeProvider({ children }: { children: React.ReactNode }) {
  const [cafes, setCafes] = useState<CafeDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .cafes()
      .then((result) => {
        if (cancelled) return;
        setCafes(result.cafes);
        let stored: string | null = null;
        try {
          stored = localStorage.getItem(CAFE_KEY);
        } catch {
          stored = null;
        }
        setSelectedId((current) => current ?? stored ?? result.cafes[0]?.id ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const selectCafe = useCallback((id: string) => {
    setSelectedId(id);
    try {
      localStorage.setItem(CAFE_KEY, id);
    } catch {
      // Private mode: the choice still applies for this session.
    }
  }, []);

  const selectedCafe = useMemo(
    () => cafes.find((cafe) => cafe.id === selectedId) ?? null,
    [cafes, selectedId],
  );

  const value = useMemo<CafeContextValue>(
    () => ({ cafes, selectedCafe, selectCafe }),
    [cafes, selectedCafe, selectCafe],
  );

  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>;
}

export function useCafe(): CafeContextValue {
  const context = useContext(CafeContext);
  if (!context) throw new Error("useCafe must be used inside CafeProvider");
  return context;
}
