import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getJson, setJson } from "@/lib/storage";

const FAVORITES_KEY = "roastco.favorites";

type FavoritesContextValue = {
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggle: (id: string) => void;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    void getJson<string[]>(FAVORITES_KEY).then((stored) => {
      if (!cancelled && stored) setFavorites(stored);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback((id: string) => {
    setFavorites((current) => {
      const next = current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id];
      void setJson(FAVORITES_KEY, next);
      return next;
    });
  }, []);

  const value = useMemo<FavoritesContextValue>(
    () => ({ favorites, isFavorite: (id) => favorites.includes(id), toggle }),
    [favorites, toggle],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const context = useContext(FavoritesContext);
  if (!context) throw new Error("useFavorites must be used inside FavoritesProvider");
  return context;
}
