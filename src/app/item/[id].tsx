import React, { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Illustration } from "@/components/illustrations";
import { Icon } from "@/components/icons";
import {
  CircleButton,
  ErrorView,
  OptionPill,
  PrimaryButton,
  Stepper,
} from "@/components/kit";
import { useCart } from "@/context/cart";
import { useCatalog } from "@/context/catalog";
import { useFavorites } from "@/context/favorites";
import { taka } from "@/lib/format";
import { tintClass } from "@/lib/tint";
import { unitPriceFor } from "../../../shared/pricing";
import { brand } from "@/theme";

const SIZES = ["S", "M", "L"] as const;
const MILKS = ["Whole", "Oat", "Almond"] as const;

export default function ItemDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { item } = useCatalog();
  const { add } = useCart();
  const { isFavorite, toggle } = useFavorites();
  const menuItem = item(id);
  const [size, setSize] = useState<(typeof SIZES)[number]>("M");
  const [milk, setMilk] = useState<(typeof MILKS)[number]>("Whole");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (!menuItem) {
    return <ErrorView message="That item is no longer on the menu." onRetry={() => router.back()} />;
  }

  const drink = menuItem.category !== "Bakery";
  const options = drink ? { size, milk } : undefined;
  const unit = unitPriceFor(menuItem.price, options);
  const favorite = isFavorite(menuItem.id);

  const addToBag = () => {
    add(menuItem.id, qty, options, "");
    setAdded(true);
    setTimeout(() => router.push("/(app)/bag"), 150);
  };

  return (
    <Box className="flex-1 bg-background items-center">
      <Box className="flex-1 w-full max-w-[520px]">
        <Box className={`h-[250px] rounded-b-2xl relative overflow-hidden ${tintClass(menuItem.tint)}`}>
        <Box className="absolute inset-0 items-center justify-center" pointerEvents="none">
          <Box className="absolute w-[190px] h-[190px] rounded-full bg-on-dark/45" />
          <Box className="mt-4">
            <Illustration name={menuItem.illustration} size={190} />
          </Box>
        </Box>
        <HStack className="justify-between items-center px-5 pt-12">
          <CircleButton icon="back" label="Go back" onPress={() => router.back()} />
          <CircleButton
            icon="heart"
            label={favorite ? "Remove from favourites" : "Add to favourites"}
            onPress={() => toggle(menuItem.id)}
          />
        </HStack>
      </Box>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <HStack className="justify-between items-center mt-4">
          <Text className="text-[22px] font-bold tracking-tight text-ink flex-1 mr-2">{menuItem.name}</Text>
          <Text className="text-[18px] font-bold text-ink">{taka(menuItem.price)}</Text>
        </HStack>
        <HStack className="items-center gap-1.5 mt-1.5">
          <Icon name="star" size={15} />
          <Text className="text-[12px] font-bold text-ink">{menuItem.rating.toFixed(1)}</Text>
          <Text className="text-[12px] text-muted-foreground">({menuItem.reviews})</Text>
          <Text className="text-[12px] text-muted-foreground">·</Text>
          <Icon name="clock" size={14} color={brand.muted} />
          <Text className="text-[12px] text-muted-foreground">{menuItem.minutes} min</Text>
        </HStack>
        <Text className="text-[12.5px] text-muted-foreground mt-2 leading-relaxed">{menuItem.description}</Text>

        {drink ? (
          <>
            <Text className="text-[13px] font-bold text-ink mt-5 mb-2">Size</Text>
            <HStack className="gap-2">
              {SIZES.map((entry) => (
                <OptionPill key={entry} label={entry} active={size === entry} onPress={() => setSize(entry)} />
              ))}
            </HStack>

            <Text className="text-[13px] font-bold text-ink mt-5 mb-2">Milk</Text>
            <HStack className="gap-2">
              {MILKS.map((entry) => (
                <OptionPill key={entry} label={entry} active={milk === entry} onPress={() => setMilk(entry)} />
              ))}
            </HStack>
          </>
        ) : null}
        <Box className="h-6" />
      </ScrollView>

      <HStack className="px-5 pb-6 pt-3 items-center gap-3">
        <Box className="h-[52px] rounded-full bg-card border border-line items-center justify-center px-3">
          <Stepper qty={qty} onChange={(value) => setQty(Math.max(1, value))} />
        </Box>
        <Box className="flex-1">
          <PrimaryButton
            label={added ? "Added" : `Add to bag · ${taka(unit * qty)}`}
            onPress={addToBag}
          />
        </Box>
      </HStack>
      </Box>
    </Box>
  );
}
