import React, { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Circle } from "react-native-svg";
import { ScrollView } from "@/components/ui/scroll-view";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import {
  ErrorView,
  LoadingView,
  PrimaryButton,
  Screen,
  TopBar,
  cardShadow,
} from "@/components/kit";
import { Icon } from "@/components/icons";
import { Illustration } from "@/components/illustrations";
import { useCatalog } from "@/context/catalog";
import { useAuth } from "@/context/auth";
import { api, errorMessage } from "@/lib/api";
import { clockTime, STATUS_HINT, STATUS_LABEL, taka } from "@/lib/format";
import type { OrderDTO, OrderStatus } from "../../../shared/types";
import { brand } from "@/theme";

const STEPS: OrderStatus[] = ["received", "brewing", "ready", "picked_up"];
const RADIUS = 62;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const PROGRESS: Record<string, number> = { received: 0.18, brewing: 0.5, ready: 0.82, picked_up: 1, cancelled: 0 };

export default function OrderTrackingRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { item } = useCatalog();
  const { ready } = useAuth();
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    // Wait for the stored session to be restored before calling the API.
    if (!ready) return;
    let cancelled = false;
    const load = async () => {
      try {
        const result = await api.order(id);
        if (!cancelled) {
          setOrder(result.order);
          setError(null);
        }
      } catch (caught) {
        if (!cancelled) setError(errorMessage(caught));
      }
    };
    void load();
    const timer = setInterval(() => void load(), 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id, ready]);

  if (error && !order) return <ErrorView message={error} onRetry={() => router.replace("/order-history")} />;
  if (!order) return <LoadingView label="Finding your order…" />;

  const cancel = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      const result = await api.cancelOrder(order.id);
      setOrder(result.order);
      setConfirmingCancel(false);
    } catch (caught) {
      setCancelError(errorMessage(caught));
    } finally {
      setCancelling(false);
    }
  };

  const currentIndex = order.status === "cancelled" ? -1 : STEPS.indexOf(order.status);
  const fraction = PROGRESS[order.status] ?? 0.1;
  const first = order.items[0];
  const firstItem = first ? item(first.id) : undefined;
  const timeFor = (step: OrderStatus): string | null =>
    step === "received"
      ? order.createdAt
      : step === "brewing"
        ? order.startedAt
        : step === "ready"
          ? order.readyAt
          : step === "picked_up"
            ? order.servedAt
            : null;

  return (
    <Screen>
      <TopBar title={`Order #${order.orderNumber}`} onBack={() => router.replace("/(app)/home")} />

      <ScrollView className="flex-1 -mx-5 px-5" showsVerticalScrollIndicator={false}>
        <Box className="items-center mt-2">
          <Box className="w-[150px] h-[150px] items-center justify-center">
            <Svg width={150} height={150} viewBox="0 0 150 150">
              <Circle cx="75" cy="75" r={RADIUS} fill="none" stroke={brand.line} strokeWidth={12} />
              <Circle
                cx="75"
                cy="75"
                r={RADIUS}
                fill="none"
                stroke={brand.caramel}
                strokeWidth={12}
                strokeLinecap="round"
                strokeDasharray={`${CIRCUMFERENCE * fraction} ${CIRCUMFERENCE}`}
                transform="rotate(-90 75 75)"
              />
            </Svg>
            <Box className="absolute items-center">
              <Text className="text-[38px] font-bold tracking-tight text-ink leading-none">
                {order.status === "picked_up" ? "✓" : order.minutesLeft}
              </Text>
              <Text className="text-[12px] text-muted-foreground">
                {order.status === "picked_up" ? "done" : "min left"}
              </Text>
            </Box>
          </Box>
          <Text className="text-[16px] font-bold text-ink mt-1">{STATUS_LABEL[order.status]}</Text>
          <Text className="text-[12.5px] text-muted-foreground mt-0.5">{STATUS_HINT[order.status]}</Text>
        </Box>

        <Box className="mt-6">
          {STEPS.map((step, index) => {
            const done = currentIndex > index;
            const active = currentIndex === index;
            return (
              <Box key={step} className="flex-row gap-3.5 items-start h-[46px] relative">
                {index < STEPS.length - 1 ? (
                  <Box className="absolute left-[11px] top-6 bottom-0 w-0.5 bg-line" />
                ) : null}
                <Box
                  className={`size-6 rounded-full items-center justify-center z-10 ${
                    done ? "bg-sage" : active ? "bg-caramel" : "bg-card border-2 border-line"
                  }`}
                >
                  {done ? <Icon name="check" size={12} color={brand.onDark} /> : null}
                </Box>
                <Box className="flex-1">
                  <Text className={`text-[14px] font-bold ${done || active ? "text-ink" : "text-muted-foreground"}`}>
                    {STATUS_LABEL[step]}
                  </Text>
                  <Text className="text-[11.5px] text-muted-foreground">
                    {done && timeFor(step) ? clockTime(timeFor(step)!) : active ? STATUS_HINT[step] : ""}
                  </Text>
                </Box>
              </Box>
            );
          })}
          <Text className="text-[11px] text-muted-foreground mt-1">
            Placed at {clockTime(order.createdAt)} · updates automatically
          </Text>
        </Box>

        <Box className="bg-card rounded-xl p-3.5 mt-5 flex-row items-center gap-3" style={cardShadow}>
          <Box className="size-11 rounded-xl bg-latte items-center justify-center">
            <Illustration name={firstItem?.illustration ?? "cup"} size={34} />
          </Box>
          <Box className="flex-1">
            <Text className="text-[13px] font-bold text-ink" numberOfLines={1}>
              {order.items.map((entry) => `${entry.qty} × ${entry.name}`).join(", ")}
            </Text>
            <Text className="text-[11.5px] text-muted-foreground mt-0.5">
              {order.tableLabel ?? "Counter pickup"} · {taka(order.total)}
            </Text>
          </Box>
        </Box>

        {order.note ? (
          <Box className="rounded-xl bg-muted px-3.5 py-2.5 mt-3">
            <Text className="text-[11.5px] text-ink">
              <Text className="font-bold">Note: </Text>
              {order.note}
            </Text>
          </Box>
        ) : null}

        <HStack className="justify-between items-center mt-3">
          <Text className="text-[11.5px] text-muted-foreground">
            {order.paymentStatus === "paid"
              ? `Paid · ${order.paidAt ? clockTime(order.paidAt) : order.payment}`
              : order.paymentStatus === "pay_at_counter"
                ? "Pay at the counter"
                : "Payment pending"}
          </Text>
          {order.pointsDiscount > 0 ? (
            <Text className="text-[11.5px] text-muted-foreground">
              {order.redeemPoints} points · −{taka(order.pointsDiscount)}
            </Text>
          ) : null}
        </HStack>

        <Box className="gap-2 mt-4">
          {order.status === "received" ? (
            confirmingCancel ? (
              <HStack className="gap-2">
                <Box className="flex-1">
                  <PrimaryButton label="Keep order" variant="outline" onPress={() => setConfirmingCancel(false)} />
                </Box>
                <Box className="flex-1">
                  <PrimaryButton label="Yes, cancel" variant="soft" onPress={() => void cancel()} loading={cancelling} />
                </Box>
              </HStack>
            ) : (
              <PrimaryButton label="Cancel order" variant="outline" onPress={() => setConfirmingCancel(true)} />
            )
          ) : null}
          {cancelError ? <Text className="text-[11.5px] text-destructive text-center">{cancelError}</Text> : null}
          <PrimaryButton label="Back to home" variant="outline" onPress={() => router.replace("/(app)/home")} />
        </Box>
        <Box className="h-4" />
      </ScrollView>
    </Screen>
  );
}
