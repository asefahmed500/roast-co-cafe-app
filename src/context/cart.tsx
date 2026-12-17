import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CartLineInput } from "../../shared/types";
import { unitPriceFor } from "../../shared/pricing";
import { api } from "@/lib/api";
import { getJson, setJson } from "@/lib/storage";
import { useAuth } from "./auth";
import { useCatalog } from "./catalog";

const CART_KEY = "roastco.cart";

export type CartLine = CartLineInput & { key: string };

type StoredCart = { lines: CartLine[]; promo: { code: string; percent: number } | null };

type CartContextValue = {
  lines: CartLine[];
  promo: { code: string; percent: number } | null;
  count: number;
  subtotal: number;
  discount: number;
  total: number;
  add: (itemId: string, qty?: number, options?: CartLineInput["options"], note?: string) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  applyPromo: (code: string) => Promise<void>;
  removePromo: () => void;
  pull: () => Promise<void>;
};

const CartContext = createContext<CartContextValue | null>(null);

/** A line's identity is the item plus its options and note. */
function lineKey(line: CartLineInput): string {
  return [line.id, line.note, line.options?.size ?? "", line.options?.milk ?? ""].join("|");
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { item } = useCatalog();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [promo, setPromo] = useState<{ code: string; percent: number } | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Restore the local cart once, so a refresh does not lose the bag.
  useEffect(() => {
    let cancelled = false;
    void getJson<StoredCart>(CART_KEY).then((stored) => {
      if (cancelled) return;
      if (stored?.lines) setLines(stored.lines.map((line) => ({ ...line, key: line.key ?? lineKey(line) })));
      if (stored?.promo) setPromo(stored.promo);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    void setJson(CART_KEY, { lines, promo } satisfies StoredCart);
  }, [lines, promo, loaded]);

  // Push changes to the server for signed-in customers (debounced).
  useEffect(() => {
    if (!user || !loaded) return;
    const timer = setTimeout(() => {
      void api
        .saveCart(
          lines.map(({ key, ...line }) => ({ ...line, key: undefined }) as CartLineInput),
          promo?.code ?? null,
        )
        .catch(() => undefined);
    }, 600);
    return () => clearTimeout(timer);
  }, [lines, promo, user, loaded]);

  const add = useCallback(
    (itemId: string, qty = 1, options?: CartLineInput["options"], note = "") => {
      const line: CartLineInput = { id: itemId, qty, note, options };
      const key = lineKey(line);
      setLines((current) => {
        const existing = current.find((entry) => entry.key === key);
        if (!existing) return [...current, { ...line, key }];
        return current.map((entry) =>
          entry.key === key ? { ...entry, qty: Math.min(99, entry.qty + qty) } : entry,
        );
      });
    },
    [],
  );

  const setQty = useCallback((key: string, qty: number) => {
    setLines((current) =>
      qty <= 0
        ? current.filter((entry) => entry.key !== key)
        : current.map((entry) => (entry.key === key ? { ...entry, qty: Math.min(99, qty) } : entry)),
    );
  }, []);

  const remove = useCallback((key: string) => {
    setLines((current) => current.filter((entry) => entry.key !== key));
  }, []);

  const clear = useCallback(() => {
    setLines([]);
    setPromo(null);
  }, []);

  const applyPromo = useCallback(async (code: string) => {
    const result = await api.promo(code.trim());
    setPromo({ code: result.promo.code, percent: result.promo.percent });
  }, []);

  const removePromo = useCallback(() => setPromo(null), []);

  /** Load the server-side cart after signing in (e.g. the demo account). */
  const pull = useCallback(async () => {
    try {
      const server = await api.cart();
      if (server.lines.length === 0) return;
      setLines(server.lines.map((line) => ({ ...line, key: lineKey(line) })));
      if (server.promoCode) {
        const result = await api.promo(server.promoCode).catch(() => null);
        setPromo(result ? { code: result.promo.code, percent: result.promo.percent } : null);
      }
    } catch {
      // Offline or signed out: the local cart stays.
    }
  }, []);

  const { subtotal, discount, total, count } = useMemo(() => {
    const sub = lines.reduce((sum, line) => {
      const menu = item(line.id);
      if (!menu) return sum;
      return sum + unitPriceFor(menu.price, line.options) * line.qty;
    }, 0);
    const off = promo ? Math.round((sub * promo.percent) / 100) : 0;
    return {
      subtotal: sub,
      discount: off,
      total: sub - off,
      count: lines.reduce((sum, line) => sum + line.qty, 0),
    };
  }, [lines, promo, item]);

  const value = useMemo<CartContextValue>(
    () => ({ lines, promo, count, subtotal, discount, total, add, setQty, remove, clear, applyPromo, removePromo, pull }),
    [lines, promo, count, subtotal, discount, total, add, setQty, remove, clear, applyPromo, removePromo, pull],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
