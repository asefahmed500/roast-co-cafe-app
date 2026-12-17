import React, { useEffect, useState } from "react";
import { router } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { EmptyView, ErrorView, LoadingView, PrimaryButton, Screen, TopBar, cardShadow } from "@/components/kit";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/context/auth";
import { shortDate, STATUS_LABEL, taka } from "@/lib/format";
import type { OrderDTO } from "../../shared/types";

export default function OrderHistoryRoute() {
  const { ready } = useAuth();
  const [orders, setOrders] = useState<OrderDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Wait for the stored session to be restored before calling the API.
    if (!ready) return;
    let cancelled = false;
    api
      .orders()
      .then((result) => {
        if (!cancelled) setOrders(result.orders);
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  return (
    <Screen>
      <TopBar title="Order history" onBack={() => router.back()} />
      {error ? (
        <ErrorView
          message={error}
          onRetry={() => router.replace("/sign-in")}
        />
      ) : orders === null ? (
        <LoadingView label="Loading your orders…" />
      ) : orders.length === 0 ? (
        <>
          <EmptyView title="No orders yet" body="Your first coffee is one tap away." icon="clock" />
          <PrimaryButton label="Browse the menu" onPress={() => router.replace("/(app)/menu")} />
        </>
      ) : (
        <ScrollView className="flex-1 -mx-5 px-5" showsVerticalScrollIndicator={false}>
          {orders.map((order) => (
            <Pressable
              key={order.id}
              accessibilityRole="button"
              onPress={() => router.push(`/order/${order.id}`)}
              className="bg-card rounded-xl p-3.5 mb-2.5"
              style={cardShadow}
            >
              <HStack className="justify-between items-center">
                <Text className="text-[14px] font-bold text-ink">#{order.orderNumber}</Text>
                <Box className={`rounded-full px-2.5 py-1 ${order.status === "cancelled" ? "border border-line" : "bg-latte"}`}>
                  <Text className="text-[11px] font-semibold text-ink">{STATUS_LABEL[order.status]}</Text>
                </Box>
              </HStack>
              <Text className="text-[12px] text-muted-foreground mt-1" numberOfLines={1}>
                {order.items.map((entry) => `${entry.qty} × ${entry.name}`).join(", ")}
              </Text>
              <HStack className="justify-between items-center mt-1.5">
                <Text className="text-[11px] text-muted-foreground">
                  {shortDate(order.createdAt)} · {order.tableLabel ?? "Pickup"}
                </Text>
                <Text className="text-[13px] font-bold text-ink">{taka(order.total)}</Text>
              </HStack>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}
