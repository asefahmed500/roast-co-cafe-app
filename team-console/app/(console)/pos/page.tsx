"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Minus, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { api, ApiError } from "@/lib/api";
import { useCafe } from "@/lib/cafe";
import { taka } from "@/lib/format";
import type { MenuItemDTO, OrderDTO, TableDTO } from "@/lib/types";

type TicketLine = { item: MenuItemDTO; qty: number };

const PAYMENTS = [
  { value: "cash", label: "Cash at counter" },
  { value: "card", label: "Card" },
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
];

export default function PosPage() {
  const { selectedCafe } = useCafe();
  const [menu, setMenu] = useState<MenuItemDTO[]>([]);
  const [tables, setTables] = useState<TableDTO[]>([]);
  const [cart, setCart] = useState<TicketLine[]>([]);
  const [query, setQuery] = useState("");
  const [tableId, setTableId] = useState("none");
  const [payment, setPayment] = useState("cash");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<OrderDTO | null>(null);

  useEffect(() => {
    api
      .menu()
      .then((result) => setMenu(result.items))
      .catch((caught) => setError(caught instanceof ApiError ? caught.message : "Could not load the menu."));
  }, []);

  useEffect(() => {
    if (!selectedCafe) return;
    let cancelled = false;
    api
      .tables(selectedCafe.id)
      .then((result) => {
        if (!cancelled) setTables(result.tables.filter((table) => table.active));
      })
      .catch(() => {
        if (!cancelled) setTables([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCafe]);

  const add = useCallback((item: MenuItemDTO) => {
    setCart((current) => {
      const existing = current.find((line) => line.item.id === item.id);
      return existing
        ? current.map((line) => (line === existing ? { ...line, qty: line.qty + 1 } : line))
        : [...current, { item, qty: 1 }];
    });
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    setCart((current) =>
      qty <= 0
        ? current.filter((line) => line.item.id !== id)
        : current.map((line) => (line.item.id === id ? { ...line, qty } : line)),
    );
  }, []);

  const total = useMemo(
    () => cart.reduce((sum, line) => sum + line.item.price * line.qty, 0),
    [cart],
  );

  const visibleMenu = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return menu;
    return menu.filter((item) => `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(needle));
  }, [menu, query]);

  const place = async () => {
    if (!selectedCafe || cart.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const order = await api.createCounterOrder({
        cafeId: selectedCafe.id,
        mode: tableId === "none" ? "pickup" : "dine",
        payment,
        timeSlot: "ASAP",
        tableId: tableId === "none" ? undefined : tableId,
        customerEmail: email.trim() || undefined,
        items: cart.map((line) => ({ id: line.item.id, qty: line.qty, note: "" })),
      });
      setLastOrder(order);
      setCart([]);
      setEmail("");
      setTableId("none");
      toast.success(`Order #${order.orderNumber} placed · ${taka(order.total)}`);
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : "Could not place the order.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Counter POS</h1>
        <p className="text-sm text-muted-foreground">
          {selectedCafe ? `${selectedCafe.name} · take an order at the till` : "Take an order at the till"}
        </p>
      </div>

      {lastOrder ? (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>
            Order #{lastOrder.orderNumber} placed · {taka(lastOrder.total)} ·{" "}
            {lastOrder.tableLabel ?? "Takeaway"}
          </AlertDescription>
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="text-base">Menu</CardTitle>
            <div className="relative w-48">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search…"
                aria-label="Search the menu"
                className="h-9 pl-8"
              />
            </div>
          </CardHeader>
          <CardContent className="grid max-h-[560px] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
            {visibleMenu.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {taka(item.price)} · {item.category}
                  </p>
                </div>
                <Button
                  size="icon-sm"
                  variant="outline"
                  aria-label={`Add ${item.name}`}
                  onClick={() => add(item)}
                >
                  <Plus />
                </Button>
              </div>
            ))}
            {visibleMenu.length === 0 ? (
              <p className="col-span-full py-6 text-center text-sm text-muted-foreground">
                Nothing matches that search.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="h-fit lg:sticky lg:top-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingCart className="size-4" />
              Ticket
            </CardTitle>
            <Badge variant="secondary">{cart.reduce((sum, line) => sum + line.qty, 0)} items</Badge>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {cart.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Tap menu items to build the ticket.
              </p>
            ) : (
              <div className="flex max-h-72 flex-col gap-3 overflow-y-auto">
                {cart.map((line) => (
                  <div key={line.item.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{line.item.name}</p>
                      <p className="text-xs text-muted-foreground">{taka(line.item.price)} each</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon-sm"
                        variant="outline"
                        aria-label={`Remove one ${line.item.name}`}
                        onClick={() => setQty(line.item.id, line.qty - 1)}
                      >
                        <Minus />
                      </Button>
                      <span className="w-6 text-center text-sm font-medium">{line.qty}</span>
                      <Button
                        size="icon-sm"
                        variant="outline"
                        aria-label={`Add one ${line.item.name}`}
                        onClick={() => setQty(line.item.id, line.qty + 1)}
                      >
                        <Plus />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Remove ${line.item.name}`}
                        onClick={() => setQty(line.item.id, 0)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Separator />

            <div className="flex flex-col gap-2">
              <Label htmlFor="table">Table</Label>
              <Select
                value={tableId}
                onValueChange={(value) => setTableId(value as string)}
                items={[
                  { value: "none", label: "Takeaway / counter" },
                  ...tables.map((table) => ({ value: table.id, label: `${table.label} · ${table.seats} seats` })),
                ]}
              >
                <SelectTrigger id="table" className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Takeaway / counter</SelectItem>
                  {tables.map((table) => (
                    <SelectItem key={table.id} value={table.id}>
                      {table.label} · {table.seats} seats
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Label htmlFor="payment">Payment</Label>
              <Select value={payment} onValueChange={(value) => setPayment(value as string)} items={PAYMENTS}>
                <SelectTrigger id="payment" className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENTS.map((entry) => (
                    <SelectItem key={entry.value} value={entry.value}>
                      {entry.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Label htmlFor="customer">Customer email (optional)</Label>
              <Input
                id="customer"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Attach loyalty account"
                className="h-10"
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total</span>
              <span className="text-lg font-semibold">{taka(total)}</span>
            </div>

            <Button className="h-10" disabled={cart.length === 0 || busy} onClick={() => void place()}>
              {busy ? "Placing…" : `Place order · ${taka(total)}`}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
