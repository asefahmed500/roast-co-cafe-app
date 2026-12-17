"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Armchair, ChefHat, RefreshCw, ShoppingBag, Timer, Wallet } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { useCafe } from "@/lib/cafe";
import { taka } from "@/lib/format";
import type { AdminStatsDTO } from "@/lib/types";

export default function DashboardPage() {
  const { selectedCafe } = useCafe();
  const cafeId = selectedCafe?.id;
  const [stats, setStats] = useState<AdminStatsDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!cafeId) return;
    let cancelled = false;
    const refresh = () => {
      api
        .stats(cafeId)
        .then((data) => {
          if (cancelled) return;
          setStats(data);
          setError(null);
        })
        .catch((caught) => {
          if (!cancelled) {
            setError(caught instanceof ApiError ? caught.message : "Could not load today's numbers.");
          }
        });
    };
    refresh();
    const timer = setInterval(refresh, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [cafeId, tick]);

  const cards = [
    { label: "Orders today", value: stats ? String(stats.ordersToday) : "—", icon: ShoppingBag },
    { label: "Revenue today", value: stats ? taka(stats.revenueToday) : "—", icon: Wallet },
    { label: "Open orders", value: stats ? String(stats.openOrders) : "—", icon: Timer },
    { label: "Tables", value: stats ? String(stats.tables) : "—", icon: Armchair },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {selectedCafe ? `${selectedCafe.name} · today at a glance` : "Today at a glance"}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setTick((value) => value + 1)}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label}>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Icon className="size-3.5" />
                  {card.label}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {stats === null ? (
                  <Skeleton className="h-8 w-20" />
                ) : (
                  <p className="text-2xl font-semibold tracking-tight">{card.value}</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top sellers today</CardTitle>
            <CardDescription>By cups and plates ordered.</CardDescription>
          </CardHeader>
          <CardContent>
            {stats === null ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ) : stats.topItems.length > 0 ? (
              <ol className="flex flex-col gap-2">
                {stats.topItems.map((item, index) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                        {index + 1}
                      </span>
                      {item.name}
                    </span>
                    <span className="font-medium">{item.qty} sold</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No orders yet today.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick actions</CardTitle>
            <CardDescription>Jump straight into the floor tools.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Link href="/kitchen" className={buttonVariants({ variant: "outline", className: "h-10 justify-start" })}>
              <ChefHat data-icon="inline-start" />
              Work the kitchen board
            </Link>
            <Link href="/orders" className={buttonVariants({ variant: "outline", className: "h-10 justify-start" })}>
              <ShoppingBag data-icon="inline-start" />
              See every order
            </Link>
            <Link href="/pos" className={buttonVariants({ variant: "outline", className: "h-10 justify-start" })}>
              <Wallet data-icon="inline-start" />
              Take a counter order
            </Link>
            <Link href="/tables" className={buttonVariants({ variant: "outline", className: "h-10 justify-start" })}>
              <Armchair data-icon="inline-start" />
              Manage tables &amp; QR menus
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
