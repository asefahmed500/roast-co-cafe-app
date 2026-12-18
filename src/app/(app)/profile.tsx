import React from "react";
import { router } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Icon, type IconName } from "@/components/icons";
import { CircleButton, PrimaryButton, Screen } from "@/components/kit";
import { useAuth } from "@/context/auth";
import { useCafe } from "@/context/cafe";
import { useCart } from "@/context/cart";
import { useTable } from "@/context/table";
import { useSelectedCafe } from "@/hooks/use-selected-cafe";
import { pointsToNextTier, STAMPS_PER_REWARD, TIERS } from "../../../shared/loyalty";
import { brand } from "@/theme";

export default function ProfileRoute() {
  const { user, signOut } = useAuth();
  const selectedCafe = useSelectedCafe();
  const { clear } = useCart();
  const { setTable } = useTable();

  if (!user) {
    return (
      <Screen>
        <Box className="flex-1 items-center justify-center gap-3">
          <Text className="text-[16px] font-bold text-ink">You are browsing as a guest</Text>
          <Text className="text-[13px] text-muted-foreground text-center">
            Sign in to earn points and keep your orders.
          </Text>
          <PrimaryButton label="Sign in" onPress={() => router.push("/sign-in")} className="px-10 mt-2" />
        </Box>
      </Screen>
    );
  }

  const points = user.points;
  const toNext = pointsToNextTier(points);
  const current = [...TIERS].reverse().find((entry) => points >= entry.min) ?? TIERS[0];
  const next = TIERS.find((entry) => entry.min > points);
  const progress = next
    ? Math.min(1, Math.max(0, (points - current.min) / (next.min - current.min)))
    : 1;
  const stamps = user.coffeeStamps;

  const links: Array<{ icon: IconName; label: string; onPress: () => void }> = [
    { icon: "clock", label: "Order history", onPress: () => router.push("/order-history") },
    { icon: "heart", label: "Favourites", onPress: () => router.push("/favorites") },
    { icon: "pin", label: selectedCafe ? `Café · ${selectedCafe.name}` : "Choose a café", onPress: () => router.push("/choose-cafe") },
  ];

  return (
    <Screen scroll>
      <HStack className="justify-between items-center mt-1">
        <HStack className="items-center gap-3">
          <Box className="w-[46px] h-[46px] rounded-full bg-caramel items-center justify-center">
            <Text className="text-[17px] font-bold text-primary-foreground">{user.name.charAt(0)}</Text>
          </Box>
          <Box>
            <Text className="text-[17px] font-bold tracking-tight text-ink">{user.name}</Text>
            <Text className="text-[11.5px] text-muted-foreground">{user.tier} member</Text>
          </Box>
        </HStack>
        <CircleButton icon="gear" label="Café settings" onPress={() => router.push("/choose-cafe")} />
      </HStack>

      <Box className="rounded-xl bg-primary mt-4 p-5">
        <Text className="text-[11px] font-bold tracking-[1.5px] text-caramel">POINTS</Text>
        <Text className="text-[32px] font-bold tracking-tight text-primary-foreground mt-0.5">
          {points.toLocaleString("en-US")}
        </Text>
        <Box className="h-[7px] rounded-full bg-on-dark/15 mt-3 overflow-hidden">
          <Box className="h-full rounded-full bg-caramel" style={{ width: `${Math.round(progress * 100)}%` }} />
        </Box>
        <Text className="text-[11.5px] text-on-dark-muted mt-2">
          {next ? `${toNext} points to ${next.name}` : "You are at the top tier"}
        </Text>
      </Box>

      <HStack className="justify-between items-center mt-5 mb-2">
        <Text className="text-[14px] font-bold text-ink">Coffee card</Text>
        <Text className="text-[12.5px] text-muted-foreground">
          {stamps} of {STAMPS_PER_REWARD}
        </Text>
      </HStack>
      <Box className="bg-card rounded-xl p-3.5 flex-row flex-wrap gap-2.5 items-center justify-center">
        {Array.from({ length: STAMPS_PER_REWARD }).map((_, index) => (
          <Box
            key={index}
            className={`w-[46px] h-[46px] rounded-full items-center justify-center ${
              index < stamps ? "bg-latte" : "border border-line-strong"
            }`}
          >
            {index < stamps ? (
              <Text className="text-[18px] text-espresso">☕</Text>
            ) : (
              <Text className="text-[11px] text-placeholder">{index + 1}</Text>
            )}
          </Box>
        ))}
      </Box>

      <Box className="gap-2 mt-5">
        {links.map((entry) => (
          <Pressable
            key={entry.label}
            accessibilityRole="button"
            onPress={entry.onPress}
            className="flex-row items-center gap-3 h-[46px] px-3.5 rounded-xl bg-card"
          >
            <Icon name={entry.icon} size={17} color={brand.caramel} />
            <Text className="flex-1 text-[13.5px] font-semibold text-ink">{entry.label}</Text>
            <Icon name="chevron" size={14} color={brand.muted} />
          </Pressable>
        ))}
      </Box>

      <Box className="mt-5">
        <PrimaryButton
          label="Sign out"
          variant="outline"
          onPress={() => {
            // Nothing of this account's session stays on the device.
            clear();
            setTable(null);
            void signOut().then(() => router.replace("/sign-in"));
          }}
        />
      </Box>
    </Screen>
  );
}
