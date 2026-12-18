import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getJson, setJson } from "@/lib/storage";
import { useAuth } from "./auth";

const FAVORITES_KEY = "roastco.favorites";

type FavoritesContextValue = {
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggle: (id: string) => void;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  // Favourites belong to the signed-in account, never to the device.
  const storageKey = `${FAVORITES_KEY}.${user?.id ?? "guest"}`;
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    void getJson<string[]>(storageKey).then((stored) => {
      if (!cancelled) setFavorites(stored ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  const toggle = useCallback(
    (id: string) => {
      setFavorites((current) => {
        const next = current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id];
        void setJson(storageKey, next);
        return next;
      });
    },
    [storageKey],
  );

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
