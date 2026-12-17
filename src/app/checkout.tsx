import React, { useState } from "react";
import { router } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Icon } from "@/components/icons";
import {
  Divider,
  EmptyView,
  OptionPill,
  PrimaryButton,
  Screen,
  TopBar,
  cardShadow,
} from "@/components/kit";
import { useAuth } from "@/context/auth";
import { useCafe } from "@/context/cafe";
import { useCart } from "@/context/cart";
import { useTable } from "@/context/table";
import { api, errorMessage } from "@/lib/api";
import { taka } from "@/lib/format";
import type { PaymentMethod } from "../../shared/types";
import { brand } from "@/theme";

const SLOTS = ["ASAP", "15 min", "30 min"] as const;

const PAYMENTS: Array<{ value: PaymentMethod; label: string }> = [
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash at counter" },
];

export default function CheckoutRoute() {
  const { user } = useAuth();
  const { selectedCafe } = useCafe();
  const { table } = useTable();
  const { lines, promo, total, clear } = useCart();
  const [mode, setMode] = useState<"pickup" | "dine">(table ? "dine" : "pickup");
  const [slot, setSlot] = useState<string>("ASAP");
  const [payment, setPayment] = useState<PaymentMethod>("bkash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (lines.length === 0) {
    return (
      <Screen>
        <TopBar title="Checkout" onBack={() => router.back()} />
        <EmptyView title="Nothing to check out" body="Your bag is empty." />
        <PrimaryButton label="Browse the menu" onPress={() => router.replace("/(app)/menu")} />
      </Screen>
    );
  }

  const place = async () => {
    if (!user) {
      router.push("/sign-in");
      return;
    }
    if (!selectedCafe) {
      router.push("/choose-cafe");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const order = await api.createOrder({
        cafeId: selectedCafe.id,
        mode,
        payment,
        timeSlot: slot,
        tableId: mode === "dine" ? table?.id : undefined,
        promoCode: promo?.code,
        items: lines.map(({ id, qty, note, options }) => ({ id, qty, note, options })),
        idempotencyKey: `order-${Date.now()}`,
      });
      clear();
      router.replace(`/order/${order.id}`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Checkout" onBack={() => router.back()} />

      <ScrollView className="flex-1 -mx-5 px-5" showsVerticalScrollIndicator={false}>
        <Box className="flex-row bg-segment rounded-2xl p-1">
          {(["pickup", "dine"] as const).map((entry) => (
            <Pressable
              key={entry}
              accessibilityRole="radio"
              accessibilityState={{ selected: mode === entry }}
              onPress={() => setMode(entry)}
              className={`flex-1 py-2 rounded-[13px] items-center ${mode === entry ? "bg-primary" : ""}`}
            >
              <Text className={`text-[12.5px] font-semibold capitalize ${mode === entry ? "text-primary-foreground" : "text-ink"}`}>
                {entry === "pickup" ? "Pickup" : "Dine-in"}
              </Text>
            </Pressable>
          ))}
        </Box>

        <Pressable
          onPress={() => router.push("/choose-cafe")}
          className="flex-row items-center gap-3 bg-card rounded-2xl px-3.5 py-3 mt-3"
          style={cardShadow}
        >
          <Box className="w-10 h-10 rounded-full bg-caramel-tint items-center justify-center">
            <Icon name="pin" size={18} color={brand.caramel} />
          </Box>
          <Box className="flex-1">
            <Text className="text-[14px] font-bold text-ink">{selectedCafe?.name ?? "Pick a café"}</Text>
            <Text className="text-[11.5px] text-muted-foreground mt-0.5">
              {mode === "dine" ? (table ? `${table.label} · dine-in` : "Scan your table QR for dine-in") : "Counter pickup"}
            </Text>
          </Box>
          <Icon name="chevron" size={14} color={brand.muted} />
        </Pressable>

        <Text className="text-[13px] font-bold text-ink mt-4 mb-2">
          {mode === "dine" ? "Serve time" : "Pickup time"}
        </Text>
        <HStack className="gap-2">
          {SLOTS.map((entry) => (
            <OptionPill key={entry} label={entry} active={slot === entry} onPress={() => setSlot(entry)} />
          ))}
        </HStack>

        <Text className="text-[13px] font-bold text-ink mt-5 mb-2">Payment</Text>
        <Box className="gap-2">
          {PAYMENTS.map((entry) => {
            const active = payment === entry.value;
            return (
              <Pressable
                key={entry.value}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setPayment(entry.value)}
                className={`flex-row items-center gap-3 h-12 rounded-2xl bg-card px-3.5 border ${active ? "border-caramel" : "border-line"}`}
              >
                <Icon name={entry.value === "card" ? "card" : "check"} size={16} color={active ? brand.caramel : brand.muted} />
                <Text className="flex-1 text-[13.5px] font-semibold text-ink">{entry.label}</Text>
                <Box className={`w-5 h-5 rounded-full items-center justify-center ${active ? "bg-caramel" : "border border-line"}`}>
                  {active ? <Icon name="check" size={12} color={brand.onDark} /> : null}
                </Box>
              </Pressable>
            );
          })}
        </Box>

        <Box className="mt-4 mb-2">
          <Divider />
        </Box>
        <HStack className="justify-between items-center">
          <Text className="text-[14px] font-bold text-ink">Total</Text>
          <Text className="text-[19px] font-bold text-ink">{taka(total)}</Text>
        </HStack>
        <Text className="text-[11px] text-muted-foreground mt-1">
          Payments are recorded, not charged. You pay at the counter or by the chosen method.
        </Text>

        {error ? <Text className="text-[12.5px] text-destructive mt-3">{error}</Text> : null}
      </ScrollView>

      <Box className="pt-3 pb-2">
        <PrimaryButton
          label={`Place order · ${taka(total)}`}
          variant="caramel"
          onPress={() => void place()}
          loading={busy}
        />
      </Box>
    </Screen>
  );
}
