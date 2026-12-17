/** Menu card and list row, shared by Home, Menu, Favourites and the scan flow. */
import React from "react";
import { router } from "expo-router";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Illustration } from "./illustrations";
import { Icon } from "./icons";
import { cardShadow } from "./kit";
import { taka } from "@/lib/format";
import { brand } from "@/theme";
import type { MenuItemDTO } from "../../shared/types";

const open = (id: string) => router.push(`/item/${id}`);

export function ProductCard({ item }: { item: MenuItemDTO }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${taka(item.price)}`}
      onPress={() => open(item.id)}
      className="w-[152px] bg-card rounded-[20px] p-2.5"
      style={cardShadow}
    >
      <Box className="h-[92px] rounded-[15px] items-center justify-center" style={{ backgroundColor: item.tint }}>
        <Illustration name={item.illustration} size={74} />
      </Box>
      <Text className="text-[13.5px] font-bold text-ink mt-2" numberOfLines={1}>
        {item.name}
      </Text>
      <HStack className="justify-between items-center mt-1">
        <Text className="text-[14px] font-bold text-ink">{taka(item.price)}</Text>
        <Box className="w-6 h-6 rounded-full bg-caramel items-center justify-center">
          <Icon name="plus" size={13} color={brand.onDark} />
        </Box>
      </HStack>
    </Pressable>
  );
}

export function MenuRow({ item }: { item: MenuItemDTO }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${taka(item.price)}`}
      onPress={() => open(item.id)}
      className="flex-row items-center gap-3 bg-card rounded-2xl p-2.5 mb-2.5"
      style={cardShadow}
    >
      <Box className="w-14 h-14 rounded-2xl items-center justify-center" style={{ backgroundColor: item.tint }}>
        <Illustration name={item.illustration} size={44} />
      </Box>
      <Box className="flex-1 min-w-0">
        <Text className="text-[14px] font-bold text-ink">{item.name}</Text>
        <Text className="text-[11.5px] text-muted-foreground" numberOfLines={1}>
          {item.description}
        </Text>
        <Text className="text-[13px] font-bold text-ink mt-0.5">{taka(item.price)}</Text>
      </Box>
      <Box className="w-7 h-7 rounded-full bg-caramel items-center justify-center">
        <Icon name="plus" size={15} color={brand.onDark} />
      </Box>
    </Pressable>
  );
}
