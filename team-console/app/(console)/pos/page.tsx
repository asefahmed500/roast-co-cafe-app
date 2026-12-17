"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Minus, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue, SelectGroup,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { api, ApiError } from "@/lib/api";
import { useCafe } from "@/lib/cafe";
import { taka } from "@/lib/format";
import { unitPriceFor } from "@/lib/pricing";
import type { MenuItemDTO, OrderDTO, TableDTO } from "@/lib/types";

type CartOptions = { size?: string; milk?: string };

type TicketLine = {
  key: string;
  item: MenuItemDTO;
  qty: number;
  options?: CartOptions;
  note: string;
};

const SIZES = ["S", "M", "L"] as const;
const MILKS = ["Whole", "Oat", "Almond"] as const;

const PAYMENTS = [
  { value: "cash", label: "Cash at counter" },
  { value: "card", label: "Card" },
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
];

const lineKey = (item: MenuItemDTO, options: CartOptions | undefined, note: string): string =>
  [item.id, options?.size ?? "", options?.milk ?? "", note.trim()].join("|");

export default function PosPage() {
  const { selectedCafe } = useCafe();
  const cafeId = selectedCafe?.id;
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

  // Customize dialog state.
  const [customizing, setCustomizing] = useState<MenuItemDTO | null>(null);
  const [size, setSize] = useState<string>("M");
  const [milk, setMilk] = useState<string>("Whole");
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .menu()
      .then((result) => {
        if (!cancelled) setMenu(result.items);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof ApiError ? caught.message : "Could not load the menu.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!cafeId) return;
    let cancelled = false;
    api
      .tables(cafeId)
      .then((result) => {
        if (!cancelled) setTables(result.tables.filter((table) => table.active));
      })
      .catch(() => {
        if (!cancelled) setTables([]);
      });
    return () => {
      cancelled = true;
    };
  }, [cafeId]);

  const openCustomize = useCallback((item: MenuItemDTO) => {
    setCustomizing(item);
    setSize("M");
    setMilk("Whole");
    setQty(1);
    setNote("");
  }, []);

  const addLine = () => {
    if (!customizing) return;
    const drink = customizing.category !== "Bakery";
    const options = drink ? { size, milk } : undefined;
    const key = lineKey(customizing, options, note);
    setCart((current) => {
      const existing = current.find((line) => line.key === key);
      if (!existing) return [...current, { key, item: customizing, qty, options, note: note.trim() }];
      return current.map((line) =>
        line.key === key ? { ...line, qty: Math.min(99, line.qty + qty) } : line,
      );
    });
    setCustomizing(null);
  };

  const setLineQty = useCallback((key: string, nextQty: number) => {
    setCart((current) =>
      nextQty <= 0
        ? current.filter((line) => line.key !== key)
        : current.map((line) => (line.key === key ? { ...line, qty: nextQty } : line)),
    );
  }, []);

  const total = useMemo(
    () => cart.reduce((sum, line) => sum + unitPriceFor(line.item.price, line.options) * line.qty, 0),
    [cart],
  );

  const visibleMenu = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return menu;
    return menu.filter((item) =>
      `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(needle),
    );
  }, [menu, query]);

  const place = async () => {
    if (!cafeId || cart.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const order = await api.createCounterOrder({
        cafeId,
        mode: tableId === "none" ? "pickup" : "dine",
        payment,
        timeSlot: "ASAP",
        tableId: tableId === "none" ? undefined : tableId,
        customerEmail: email.trim() || undefined,
        items: cart.map((line) => ({
          id: line.item.id,
          qty: line.qty,
          note: line.note,
          options: line.options,
        })),
      });
      setLastOrder(order);
      setCart([]);
      setEmail("");
      setTableId("none");
      toast.success(`Order #${order.orderNumber} sent to the kitchen · ${taka(order.total)}`);
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : "Could not place the order.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const customizePrice = customizing
    ? unitPriceFor(customizing.price, customizing.category === "Bakery" ? undefined : { size, milk })
    : 0;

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
            Order #{lastOrder.orderNumber} sent to the kitchen · {taka(lastOrder.total)} ·{" "}
            {lastOrder.tableLabel ?? "Takeaway"} ·{" "}
            <Link href="/kitchen" className="font-medium underline underline-offset-4">
              Open the kitchen board
            </Link>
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
                  onClick={() => openCustomize(item)}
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
            <div className="flex items-center gap-1">
              <Badge variant="secondary">{cart.reduce((sum, line) => sum + line.qty, 0)} items</Badge>
              {cart.length > 0 ? (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Clear the ticket"
                  onClick={() => setCart([])}
                >
                  <Trash2 />
                </Button>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {cart.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Tap menu items to build the ticket.
              </p>
            ) : (
              <div className="flex max-h-72 flex-col gap-3 overflow-y-auto">
                {cart.map((line) => {
                  const unit = unitPriceFor(line.item.price, line.options);
                  const detail = [line.options?.size, line.options?.milk, line.note]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <div key={line.key} className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{line.item.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {detail ? `${detail} · ` : ""}
                          {taka(unit)} each
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon-sm"
                          variant="outline"
                          aria-label={`Remove one ${line.item.name}`}
                          onClick={() => setLineQty(line.key, line.qty - 1)}
                        >
                          <Minus />
                        </Button>
                        <span className="w-6 text-center text-sm font-medium">{line.qty}</span>
                        <Button
                          size="icon-sm"
                          variant="outline"
                          aria-label={`Add one ${line.item.name}`}
                          onClick={() => setLineQty(line.key, line.qty + 1)}
                        >
                          <Plus />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <Separator />

            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="table">Table</FieldLabel>
                <Select
                  value={tableId}
                  onValueChange={(value) => setTableId(value as string)}
                  items={[
                    { value: "none", label: "Takeaway / counter" },
                    ...tables.map((table) => ({
                      value: table.id,
                      label: `${table.label} · ${table.seats} seats${table.openOrders ? ` · ${table.openOrders} open` : ""}`,
                    })),
                  ]}
                >
                  <SelectTrigger id="table" className="h-10 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
<SelectGroup>
                    <SelectItem value="none">Takeaway / counter</SelectItem>
                    {tables.map((table) => (
                      <SelectItem key={table.id} value={table.id}>
                        {table.label} · {table.seats} seats
                        {table.openOrders ? ` · ${table.openOrders} open` : ""}
                      </SelectItem>
                    ))}
                  </SelectGroup>
</SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="payment">Payment</FieldLabel>
                <Select value={payment} onValueChange={(value) => setPayment(value as string)} items={PAYMENTS}>
                  <SelectTrigger id="payment" className="h-10 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
<SelectGroup>
                    {PAYMENTS.map((entry) => (
                      <SelectItem key={entry.value} value={entry.value}>
                        {entry.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
</SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="customer">Customer email (optional)</FieldLabel>
                <Input
                  id="customer"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Attach loyalty account"
                  className="h-10"
                />
              </Field>
            </FieldGroup>

            <Separator />

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total</span>
              <span className="text-lg font-semibold">{taka(total)}</span>
            </div>

            <Button className="h-10" disabled={cart.length === 0 || busy} onClick={() => void place()}>
              {busy ? "Sending…" : `Send to kitchen · ${taka(total)}`}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={customizing !== null} onOpenChange={(open) => !open && setCustomizing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add {customizing?.name}</DialogTitle>
            <DialogDescription>
              {taka(customizing?.price ?? 0)} base · {customizing?.category}
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            {customizing && customizing.category !== "Bakery" ? (
              <>
                <Field>
                  <FieldLabel htmlFor="line-size">Size</FieldLabel>
                  <Select value={size} onValueChange={(value) => setSize(value as string)} items={SIZES.map((entry) => ({ value: entry, label: entry }))}>
                    <SelectTrigger id="line-size" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
<SelectGroup>
                      {SIZES.map((entry) => (
                        <SelectItem key={entry} value={entry}>
                          {entry}
                        </SelectItem>
                      ))}
                    </SelectGroup>
</SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="line-milk">Milk</FieldLabel>
                  <Select value={milk} onValueChange={(value) => setMilk(value as string)} items={MILKS.map((entry) => ({ value: entry, label: entry }))}>
                    <SelectTrigger id="line-milk" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
<SelectGroup>
                      {MILKS.map((entry) => (
                        <SelectItem key={entry} value={entry}>
                          {entry}
                        </SelectItem>
                      ))}
                    </SelectGroup>
</SelectContent>
                  </Select>
                </Field>
              </>
            ) : null}

            <Field>
              <FieldLabel htmlFor="line-note">Note (optional)</FieldLabel>
              <Input
                id="line-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Extra hot, no sugar…"
              />
            </Field>

            <Field>
              <FieldLabel>Quantity</FieldLabel>
              <div className="flex items-center gap-3">
                <Button
                  size="icon-sm"
                  variant="outline"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((value) => Math.max(1, value - 1))}
                >
                  <Minus />
                </Button>
                <span className="w-6 text-center text-sm font-medium">{qty}</span>
                <Button
                  size="icon-sm"
                  variant="outline"
                  aria-label="Increase quantity"
                  onClick={() => setQty((value) => Math.min(99, value + 1))}
                >
                  <Plus />
                </Button>
              </div>
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCustomizing(null)}>
              Cancel
            </Button>
            <Button onClick={addLine}>Add to ticket · {taka(customizePrice * qty)}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
