import React, { useMemo, useState } from "react";
import { router } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Input, InputField } from "@/components/ui/input";
import { Icon } from "@/components/icons";
import { Chip, CircleButton, Screen, TopBar } from "@/components/kit";
import { MenuRow } from "@/components/product";
import { useCatalog } from "@/context/catalog";
import { useTable } from "@/context/table";
import { CATEGORIES } from "@/data/menu";
import { brand } from "@/theme";

export default function MenuRoute() {
  const { menu, offline } = useCatalog();
  const { table } = useTable();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return menu.filter((item) => {
      const inCategory = category === "All" || item.category === category;
      const matches = !needle || `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(needle);
      return inCategory && matches;
    });
  }, [menu, query, category]);

  return (
    <Screen>
      <TopBar
        title="Menu"
        right={<CircleButton icon="bag" label="Open bag" onPress={() => router.push("/(app)/bag")} />}
      />

      {table ? (
        <HStack className="items-center gap-2 mb-3 rounded-xl bg-caramel-tint px-3.5 py-2.5">
          <Icon name="table" size={16} color={brand.caramel} />
          <Text className="flex-1 text-[12.5px] font-semibold text-ink">
            Dine-in · {table.label} at {table.cafeName}
          </Text>
        </HStack>
      ) : null}

      <Box className="relative">
        <Input className="h-11 rounded-xl bg-card border-line">
          <InputField
            placeholder="Search the menu…"
            placeholderTextColor={brand.placeholder}
            className="font-body text-[13px] pl-9 text-ink"
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Search the menu"
          />
        </Input>
        <Box className="absolute left-3 top-1/2 -translate-y-1/2">
          <Icon name="search" size={17} color={brand.placeholder} />
        </Box>
      </Box>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3 -mx-5 px-5">
        <HStack className="gap-2">
          {CATEGORIES.map((entry) => (
            <Chip key={entry} label={entry} active={category === entry} onPress={() => setCategory(entry)} />
          ))}
        </HStack>
      </ScrollView>

      <ScrollView className="flex-1 -mx-5 px-5 mt-3" showsVerticalScrollIndicator={false}>
        {offline ? (
          <Text className="text-[11.5px] text-caramel mb-2">Offline: showing the bundled menu.</Text>
        ) : null}
        {visible.map((item) => (
          <MenuRow key={item.id} item={item} />
        ))}
        {visible.length === 0 ? (
          <Text className="text-[13px] text-muted-foreground text-center mt-10">
            Nothing matches that search.
          </Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
