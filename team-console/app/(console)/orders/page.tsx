"use client";

import { useCallback, useEffect, useState } from "react";
import { ReceiptText, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { StatusBadge } from "@/components/status-badge";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ApiError } from "@/lib/api";
import { useCafe } from "@/lib/cafe";
import { clockTime, NEXT_ACTION, PAYMENT_LABEL, taka } from "@/lib/format";
import type { OrderStatus, StaffOrderDTO } from "@/lib/types";

const FILTERS: Array<{ value: "all" | OrderStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "received", label: "Received" },
  { value: "brewing", label: "Brewing" },
  { value: "ready", label: "Ready" },
  { value: "picked_up", label: "Picked up" },
  { value: "cancelled", label: "Cancelled" },
];

export default function OrdersPage() {
  const { selectedCafe } = useCafe();
  const cafeId = selectedCafe?.id;
  const [filter, setFilter] = useState<"all" | OrderStatus>("all");
  const [orders, setOrders] = useState<StaffOrderDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<StaffOrderDTO | null>(null);

  const fetchOrders = useCallback(
    () =>
      api
        .staffOrders({ cafeId, status: filter === "all" ? undefined : filter })
        .then((result) => result.orders),
    [cafeId, filter],
  );

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      fetchOrders()
        .then((list) => {
          if (cancelled) return;
          setOrders(list);
          setError(null);
        })
        .catch((caught) => {
          if (!cancelled) {
            setError(caught instanceof ApiError ? caught.message : "Could not load orders.");
          }
        });
    };
    refresh();
    const timer = setInterval(refresh, 20_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [fetchOrders]);

  const advance = async (order: StaffOrderDTO, status: OrderStatus) => {
    setBusyId(order.id);
    try {
      await api.updateOrderStatus(order.id, status);
      toast.success(`Order #${order.orderNumber} · ${status.replace("_", " ")}`);
      setOrders(await fetchOrders());
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not update the order.");
    } finally {
      setBusyId(null);
    }
  };

  const togglePaid = async (order: StaffOrderDTO) => {
    const paid = order.paymentStatus === "paid";
    setBusyId(order.id);
    try {
      await api.markOrderPaid(order.id, !paid);
      toast.success(paid ? `#${order.orderNumber} marked unpaid` : `Payment recorded for #${order.orderNumber}`);
      setOrders(await fetchOrders());
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not update the payment.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
          <p className="text-sm text-muted-foreground">
            {selectedCafe ? `${selectedCafe.name} · live order board` : "Live order board"}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            fetchOrders()
              .then(setOrders)
              .catch(() => setError("Could not refresh."));
          }}
        >
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      </div>

      <Tabs
        value={filter}
        onValueChange={(value) => {
          setOrders(null);
          setFilter(value as "all" | OrderStatus);
        }}
      >
        <TabsList className="w-full justify-start overflow-x-auto">
          {FILTERS.map((entry) => (
            <TabsTrigger key={entry.value} value={entry.value}>
              {entry.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {orders === null ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : orders.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ReceiptText />
            </EmptyMedia>
            <EmptyTitle>No orders here</EmptyTitle>
            <EmptyDescription>New orders appear automatically every 20 seconds.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {orders.map((order) => {
            const next = NEXT_ACTION[order.status];
            return (
              <Card key={order.id} data-testid={`order-${order.orderNumber}`}>
                <CardContent className="flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold">#{order.orderNumber}</span>
                      <StatusBadge status={order.status} />
                      <Badge variant={order.paymentStatus === "paid" ? "default" : "outline"}>
                        {PAYMENT_LABEL[order.paymentStatus]}
                      </Badge>
                      <Badge variant="outline" className="capitalize">
                        {order.posSource}
                      </Badge>
                      {order.tableLabel ? <Badge variant="secondary">{order.tableLabel}</Badge> : null}
                    </div>
                    <span className="text-xs text-muted-foreground">{clockTime(order.createdAt)}</span>
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                    <span>
                      {order.customerName} · {order.customerEmail}
                    </span>
                    <span className="capitalize">
                      {order.mode === "dine" ? "Dine-in" : "Pickup"} · {order.payment} ·{" "}
                      {order.paymentStatus.replace("_", " ")}
                    </span>
                  </div>

                  <ul className="flex flex-col gap-1 text-sm">
                    {order.items.map((item, index) => (
                      <li key={`${item.id}-${index}`} className="flex justify-between gap-4">
                        <span>
                          {item.qty} × {item.name}
                          {item.note ? <span className="text-muted-foreground"> · {item.note}</span> : null}
                        </span>
                        <span>{taka(item.price * item.qty)}</span>
                      </li>
                    ))}
                  </ul>

                  {order.note ? (
                    <p className="rounded-md bg-muted px-2.5 py-1.5 text-xs">
                      <span className="font-medium">Note:</span> {order.note}
                    </p>
                  ) : null}

                  {order.pointsDiscount > 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {order.redeemPoints} points redeemed · −{taka(order.pointsDiscount)}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <span className="text-sm font-semibold">{taka(order.total)}</span>
                    <div className="flex gap-2">
                      {order.status !== "cancelled" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9"
                          disabled={busyId === order.id}
                          onClick={() => void togglePaid(order)}
                        >
                          {order.paymentStatus === "paid" ? "Mark unpaid" : "Mark paid"}
                        </Button>
                      ) : null}
                      {next ? (
                        <Button
                          size="sm"
                          className="h-9"
                          disabled={busyId === order.id}
                          onClick={() => void advance(order, next.status)}
                        >
                          {next.label}
                        </Button>
                      ) : null}
                      {order.status !== "picked_up" && order.status !== "cancelled" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9"
                          disabled={busyId === order.id}
                          onClick={() => setCancelTarget(order)}
                        >
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title={`Cancel order #${cancelTarget?.orderNumber ?? ""}?`}
        description="This stops the order for good. The customer keeps it in their order history."
        confirmLabel="Cancel order"
        destructive
        onConfirm={() => {
          if (cancelTarget) void advance(cancelTarget, "cancelled");
        }}
      />
    </div>
  );
}
