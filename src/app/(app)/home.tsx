import React, { useMemo, useState } from "react";
import { router } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Icon } from "@/components/icons";
import { Illustration } from "@/components/illustrations";
import { Chip, CircleButton, Screen, SectionTitle } from "@/components/kit";
import { ProductCard } from "@/components/product";
import { useAuth } from "@/context/auth";
import { useCatalog } from "@/context/catalog";
import { useSelectedCafe } from "@/hooks/use-selected-cafe";
import { useTable } from "@/context/table";
import { CATEGORIES } from "@/data/menu";
import { greeting } from "@/lib/format";
import { brand } from "@/theme";

export default function HomeRoute() {
  const { user } = useAuth();
  const { menu, offline } = useCatalog();
  const selectedCafe = useSelectedCafe();
  const { table } = useTable();
  const [category, setCategory] = useState<string>("All");

  const popular = useMemo(() => {
    const filtered = category === "All" ? menu : menu.filter((item) => item.category === category);
    return filtered.slice(0, 6);
  }, [menu, category]);

  const firstName = user?.name.split(" ")[0] ?? "there";

  return (
    <Screen scroll>
      <HStack className="justify-between items-center mt-1">
        <Box>
          <Text className="text-[12.5px] text-muted-foreground">{greeting()}</Text>
          <Text className="text-[19px] font-bold tracking-tight text-ink">{firstName}</Text>
        </Box>
        <HStack className="gap-2">
          <CircleButton icon="bell" label="Orders" onPress={() => router.push("/order-history")} />
        </HStack>
      </HStack>

      <Pressable
        accessibilityRole="search"
        onPress={() => router.push("/(app)/menu")}
        className="flex-row items-center gap-2.5 h-[46px] rounded-xl bg-card px-4 mt-4"
      >
        <Icon name="search" size={18} color={brand.placeholder} />
        <Text className="text-[13px] text-placeholder">Search coffee, pastry…</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/choose-cafe")}
        className="flex-row items-center gap-2 mt-3"
      >
        <Icon name="pin" size={14} color={brand.caramel} />
        <Text className="text-[12px] font-semibold text-ink">
          {selectedCafe?.name ?? "Pick a café"}
        </Text>
        <Icon name="chevron" size={12} color={brand.muted} />
      </Pressable>

      {table ? (
        <Pressable
          onPress={() => router.push("/scan")}
          className="flex-row items-center gap-2 mt-3 rounded-xl bg-caramel-tint px-3.5 py-2.5"
        >
          <Icon name="table" size={16} color={brand.caramel} />
          <Text className="flex-1 text-[12.5px] font-semibold text-ink">
            Ordering for {table.label} · {table.cafeName}
          </Text>
          <Icon name="chevron" size={13} color={brand.muted} />
        </Pressable>
      ) : null}

      {offline ? (
        <Text className="text-[11.5px] text-caramel mt-3">Offline: showing the bundled menu.</Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/(app)/menu")}
        className="mt-4 rounded-xl bg-primary p-4 h-[124px] overflow-hidden"
      >
        <Text className="text-[10.5px] font-bold tracking-[1.5px] text-caramel">TODAY ONLY</Text>
        <Text className="text-[21px] leading-tight font-bold text-primary-foreground mt-1.5">
          Buy 1 Get 1{"\n"}Iced Latte
        </Text>
        <Box className="mt-2.5 self-start bg-caramel px-3.5 py-1.5 rounded-lg">
          <Text className="text-[12px] font-bold text-primary-foreground">Order now</Text>
        </Box>
        <Box className="absolute right-1.5 top-2.5">
          <Illustration name="iced" size={104} />
        </Box>
      </Pressable>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4 -mx-5 px-5">
        <HStack className="gap-2">
          {CATEGORIES.map((entry) => (
            <Chip key={entry} label={entry} active={category === entry} onPress={() => setCategory(entry)} />
          ))}
        </HStack>
      </ScrollView>

      <SectionTitle
        title="Popular"
        action={
          <Pressable onPress={() => router.push("/(app)/menu")}>
            <Text className="text-[12.5px] font-semibold text-caramel">See all</Text>
          </Pressable>
        }
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
        <HStack className="gap-3 pb-2">
          {popular.map((item) => (
            <ProductCard key={item.id} item={item} />
          ))}
        </HStack>
      </ScrollView>
    </Screen>
  );
}
