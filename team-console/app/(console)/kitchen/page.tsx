"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChefHat, Flame, RefreshCw, Timer, Utensils, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { useCafe } from "@/lib/cafe";
import { clockTime, minutesAgo } from "@/lib/format";
import type { OrderStatus, StaffOrderDTO } from "@/lib/types";

const COLUMNS: Array<{
  status: OrderStatus;
  title: string;
  hint: string;
}> = [
  { status: "received", title: "New tickets", hint: "Waiting to start" },
  { status: "brewing", title: "Preparing", hint: "In the kitchen" },
  { status: "ready", title: "Ready", hint: "Waiting for the floor" },
];

const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  received: { status: "brewing", label: "Start brewing" },
  brewing: { status: "ready", label: "Mark ready" },
  ready: { status: "picked_up", label: "Mark served" },
};

/** Two-tone chime for a new ticket. Audio is optional and best-effort. */
function playChime(contextRef: React.RefObject<AudioContext | null>) {
  try {
    const context = contextRef.current ?? new AudioContext();
    contextRef.current = context;
    void context.resume();
    [880, 1174].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + index * 0.18;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.5);
    });
  } catch {
    // Sound is a nicety; never let it break the board.
  }
}

function Ticket({
  order,
  now,
  busy,
  onAdvance,
}: {
  order: StaffOrderDTO;
  now: number;
  busy: boolean;
  onAdvance: (order: StaffOrderDTO, status: OrderStatus, label: string) => void;
}) {
  const age = minutesAgo(order.createdAt, now);
  const urgent = age >= 10;
  const next = NEXT[order.status];

  return (
    <Card className={urgent ? "border-destructive/60" : undefined}>
      <CardContent className="flex flex-col gap-3 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold">#{order.orderNumber}</span>
            <Badge variant={order.tableLabel ? "secondary" : "outline"}>
              {order.tableLabel ?? "Takeaway"}
            </Badge>
            {order.mode === "dine" && !order.tableLabel ? <Badge variant="outline">Dine-in</Badge> : null}
            {order.paymentStatus === "paid" ? <Badge variant="secondary">Paid</Badge> : null}
            {order.status === "received" && age < 2 ? <Badge>New</Badge> : null}
          </div>
          <span
            className={`flex shrink-0 items-center gap-1 text-xs font-medium ${
              urgent ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            <Timer className="size-3.5" />
            {age} min
          </span>
        </div>

        <ul className="flex flex-col gap-1.5 text-sm">
          {order.items.map((item, index) => (
            <li key={`${item.id}-${index}`}>
              <p className="font-medium">
                {item.qty} × {item.name}
              </p>
              {item.note ? <p className="text-xs text-muted-foreground">{item.note}</p> : null}
            </li>
          ))}
        </ul>

        {order.note ? (
          <p className="rounded-md bg-muted px-2.5 py-1.5 text-xs">
            <span className="font-medium">Note:</span> {order.note}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">
            {order.customerName} · {clockTime(order.createdAt)}
          </span>
          <span className="shrink-0 capitalize">{order.posSource}</span>
        </div>

        <Separator />

        <Button
          size="sm"
          className="h-9 w-full"
          disabled={busy || !next}
          onClick={() => next && onAdvance(order, next.status, next.label)}
        >
          {busy ? "Updating…" : (next?.label ?? "Done")}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function KitchenPage() {
  const { selectedCafe } = useCafe();
  const cafeId = selectedCafe?.id;
  const [orders, setOrders] = useState<StaffOrderDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [soundOn, setSoundOn] = useState(false);
  const soundRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const knownIds = useRef<Set<string> | null>(null);

  const toggleSound = useCallback(() => {
    const next = !soundRef.current;
    soundRef.current = next;
    setSoundOn(next);
    if (next) playChime(audioRef);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      api
        .staffOrders({ cafeId, limit: 100 })
        .then((result) => {
          if (cancelled) return;
          // Alert the kitchen when a brand-new ticket arrives (not on first load).
          const known = knownIds.current;
          const fresh = result.orders.filter(
            (order) => order.status === "received" && (!known || !known.has(order.id)),
          );
          knownIds.current = new Set(result.orders.map((order) => order.id));
          if (known && fresh.length > 0) {
            if (soundRef.current) playChime(audioRef);
            toast.success(`${fresh.length} new order${fresh.length > 1 ? "s" : ""} in the kitchen`);
          }
          setOrders(result.orders);
          setError(null);
        })
        .catch((caught) => {
          if (!cancelled) {
            setError(caught instanceof ApiError ? caught.message : "Could not reach the kitchen board.");
          }
        });
    };
    refresh();
    const timer = setInterval(refresh, 10_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [cafeId]);

  // Re-render once a minute so ticket ages stay honest.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const board = useMemo(() => {
    const open = (orders ?? []).filter((order) =>
      ["received", "brewing", "ready"].includes(order.status),
    );
    return COLUMNS.map((column) => ({
      ...column,
      orders: open
        .filter((order) => order.status === column.status)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    }));
  }, [orders]);

  const openCount = board.reduce((sum, column) => sum + column.orders.length, 0);
  const oldest = board.flatMap((column) => column.orders).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];

  const advance = async (order: StaffOrderDTO, status: OrderStatus, label: string) => {
    setBusyId(order.id);
    try {
      await api.updateOrderStatus(order.id, status);
      toast.success(`#${order.orderNumber} · ${label.toLowerCase()}`);
      const result = await api.staffOrders({ cafeId, limit: 100 });
      setOrders(result.orders);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not update the order.");
    } finally {
      setBusyId(null);
    }
  };

  const refresh = () => {
    api
      .staffOrders({ cafeId, limit: 100 })
      .then((result) => {
        knownIds.current = new Set(result.orders.map((order) => order.id));
        setOrders(result.orders);
        setError(null);
      })
      .catch((caught) => setError(caught instanceof ApiError ? caught.message : "Could not refresh."));
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <ChefHat className="size-6 text-muted-foreground" />
            Kitchen
          </h1>
          <p className="text-sm text-muted-foreground">
            {selectedCafe ? `${selectedCafe.name} · live prep board` : "Live prep board"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-primary motion-safe:animate-pulse" aria-hidden />
            Live · every 10s
          </span>
          <Button
            variant={soundOn ? "default" : "outline"}
            size="sm"
            onClick={toggleSound}
            aria-pressed={soundOn}
            title={soundOn ? "New-order sound is on" : "Enable the new-order sound"}
          >
            {soundOn ? <Volume2 data-icon="inline-start" /> : <VolumeX data-icon="inline-start" />}
            {soundOn ? "Sound on" : "Sound off"}
          </Button>
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Utensils className="size-4" />
          {openCount} open {openCount === 1 ? "ticket" : "tickets"}
        </span>
        {oldest ? (
          <span className="flex items-center gap-1.5">
            <Flame className="size-4" />
            Oldest is {minutesAgo(oldest.createdAt, now)} min old
          </span>
        ) : null}
      </div>

      {orders === null ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {board.map((column) => (
            <section key={column.status} aria-label={column.title} className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between rounded-lg border bg-card px-3 py-2">
                <div>
                  <h2 className="text-sm font-semibold">{column.title}</h2>
                  <p className="text-xs text-muted-foreground">{column.hint}</p>
                </div>
                <Badge variant={column.orders.length > 0 ? "default" : "outline"}>
                  {column.orders.length}
                </Badge>
              </div>

              {column.orders.length === 0 ? (
                <div className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                  Nothing here right now.
                </div>
              ) : (
                column.orders.map((order) => (
                  <Ticket
                    key={order.id}
                    order={order}
                    now={now}
                    busy={busyId === order.id}
                    onAdvance={(target, status, label) => void advance(target, status, label)}
                  />
                ))
              )}
            </section>
          ))}
        </div>
      )}

      {orders !== null && openCount === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ChefHat />
            </EmptyMedia>
            <EmptyTitle>The kitchen is clear</EmptyTitle>
            <EmptyDescription>New table, counter and app orders appear here automatically.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}
    </div>
  );
}
