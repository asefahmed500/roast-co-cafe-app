import React, { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Icon } from "@/components/icons";
import { PrimaryButton, Screen, TopBar } from "@/components/kit";
import { useCatalog } from "@/context/catalog";
import { useCafe } from "@/context/cafe";
import { useSelectedCafe } from "@/hooks/use-selected-cafe";
import { brand } from "@/theme";

export default function ChooseCafeRoute() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { cafes, loading, offline } = useCatalog();
  const { selectCafe } = useCafe();
  const selectedCafe = useSelectedCafe();
  const [picked, setPicked] = useState<string | null>(selectedCafe?.id ?? null);

  const confirm = () => {
    const id = picked ?? cafes[0]?.id;
    if (!id) return;
    selectCafe(id);
    if (next) router.dismissTo(next);
    else router.replace("/(app)/home");
  };

  return (
    <Screen>
      <TopBar title="Pick your café" onBack={() => router.back()} />
      {offline ? (
        <Text className="text-[12px] text-caramel mb-3">Offline: showing the bundled café list.</Text>
      ) : null}

      <ScrollView className="flex-1 -mx-5 px-5" showsVerticalScrollIndicator={false}>
        {cafes.map((cafe) => {
          const active = (picked ?? cafes[0]?.id) === cafe.id;
          return (
            <Pressable
              key={cafe.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setPicked(cafe.id)}
              className={`flex-row items-center gap-3 rounded-xl bg-card px-3.5 py-3 mb-2.5 border ${active ? "border-caramel" : "border-line"}`}
            >
              <Box className={`size-10 rounded-full items-center justify-center ${active ? "bg-caramel-tint" : "bg-latte"}`}>
                <Icon name="pin" size={18} color={active ? brand.caramel : brand.ink} />
              </Box>
              <Box className="flex-1">
                <Text className="text-[14px] font-bold text-ink">{cafe.name}</Text>
                <Text className="text-[11.5px] text-muted-foreground mt-0.5">{cafe.address}</Text>
              </Box>
              <Text className="text-[12.5px] font-bold text-ink">{cafe.distance}</Text>
            </Pressable>
          );
        })}
        {!loading && cafes.length === 0 ? (
          <Text className="text-[13px] text-muted-foreground text-center mt-10">
            No cafés are available right now.
          </Text>
        ) : null}
      </ScrollView>

      <Box className="pt-4 pb-2">
        <PrimaryButton label="Confirm café" onPress={confirm} disabled={cafes.length === 0} />
      </Box>
    </Screen>
  );
}
