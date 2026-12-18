import React, { useState } from "react";
import { router } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Input, InputField } from "@/components/ui/input";
import { Illustration } from "@/components/illustrations";
import { Icon } from "@/components/icons";
import {
  Divider,
  EmptyView,
  PrimaryButton,
  Screen,
  Stepper,
  TopBar,
  cardShadow,
} from "@/components/kit";
import { useCart } from "@/context/cart";
import { useCafe } from "@/context/cafe";
import { useCatalog } from "@/context/catalog";
import { errorMessage } from "@/lib/api";
import { taka } from "@/lib/format";
import { tintClass } from "@/lib/tint";
import { unitPriceFor } from "../../../shared/pricing";
import { brand } from "@/theme";

export default function BagRoute() {
  const { lines, count, subtotal, discount, total, promo, setQty, applyPromo, removePromo } = useCart();
  const { selectedCafeId } = useCafe();
  const { item } = useCatalog();
  const [code, setCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const apply = async () => {
    if (!code.trim()) return;
    setApplying(true);
    try {
      await applyPromo(code, selectedCafeId ?? undefined);
      setCode("");
      setPromoError(null);
    } catch (caught) {
      setPromoError(errorMessage(caught));
    } finally {
      setApplying(false);
    }
  };

  return (
    <Screen>
      <TopBar title={`Your bag (${count})`} onBack={() => router.back()} />

      {lines.length === 0 ? (
        <EmptyView title="Your bag is empty" body="Browse the menu and add something warm." />
      ) : (
        <>
          <ScrollView className="flex-1 -mx-5 px-5" showsVerticalScrollIndicator={false}>
            {lines.map((line) => {
              const menuItem = item(line.id);
              if (!menuItem) return null;
              const unit = unitPriceFor(menuItem.price, line.options);
              return (
                <HStack key={line.key} className="items-center gap-3 bg-card rounded-xl p-2.5 mb-2.5" style={cardShadow}>
                  <Box className={`size-12 rounded-xl items-center justify-center ${tintClass(menuItem.tint)}`}>
                    <Illustration name={menuItem.illustration} size={38} />
                  </Box>
                  <Box className="flex-1 min-w-0">
                    <Text className="text-[14px] font-bold text-ink">{menuItem.name}</Text>
                    <Text className="text-[11.5px] text-muted-foreground" numberOfLines={1}>
                      {[line.options?.size, line.options?.milk ? `${line.options.milk} milk` : null, line.note]
                        .filter(Boolean)
                        .join(" · ") || "Regular"}
                    </Text>
                    <Text className="text-[13px] font-bold text-ink mt-0.5">{taka(unit * line.qty)}</Text>
                  </Box>
                  <Stepper compact qty={line.qty} onChange={(value) => setQty(line.key, value)} />
                </HStack>
              );
            })}

            {promo ? (
              <HStack className="items-center justify-between rounded-xl border border-dashed border-line-strong px-4 py-3 mt-1">
                <HStack className="items-center gap-2.5">
                  <Text className="text-[13px] font-bold text-caramel">{promo.code}</Text>
                </HStack>
                <HStack className="items-center gap-3">
                  <HStack className="items-center gap-1">
                    <Icon name="check" size={13} color={brand.sage} />
                    <Text className="text-[12px] font-bold text-sage">Applied</Text>
                  </HStack>
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove promo" onPress={removePromo}>
                    <Text className="text-[12px] font-semibold text-muted-foreground">Remove</Text>
                  </Pressable>
                </HStack>
              </HStack>
            ) : (
              <HStack className="items-center gap-2 mt-1">
                <Input className="flex-1 h-11 rounded-xl bg-card border-line">
                  <InputField
                    placeholder="Promo code (try COFFEE10)"
                    placeholderTextColor={brand.placeholder}
                    autoCapitalize="characters"
                    className="font-body text-[13px] text-ink"
                    value={code}
                    onChangeText={setCode}
                    onSubmitEditing={() => void apply()}
                  />
                </Input>
                <PrimaryButton
                  label="Apply"
                  variant="soft"
                  onPress={() => void apply()}
                  loading={applying}
                  className="h-11 px-5"
                />
              </HStack>
            )}
            {promoError ? <Text className="text-[11.5px] text-destructive mt-1.5">{promoError}</Text> : null}

            <Box className="mt-5 gap-2.5">
              <HStack className="justify-between">
                <Text className="text-[13px] text-muted-foreground">Subtotal</Text>
                <Text className="text-[13.5px] font-bold text-ink">{taka(subtotal)}</Text>
              </HStack>
              <HStack className="justify-between">
                <Text className="text-[13px] text-muted-foreground">Discount</Text>
                <Text className="text-[13.5px] font-bold text-sage">−{taka(discount)}</Text>
              </HStack>
              <Divider />
              <HStack className="justify-between items-center">
                <Text className="text-[14px] font-bold text-ink">Total</Text>
                <Text className="text-[19px] font-bold text-ink">{taka(total)}</Text>
              </HStack>
            </Box>
          </ScrollView>

          <Box className="pt-3 pb-2">
            <PrimaryButton label={`Checkout · ${taka(total)}`} onPress={() => router.push("/checkout")} />
          </Box>
        </>
      )}
    </Screen>
  );
}
