import React from "react";
import { router } from "expo-router";
import { Pressable } from "@/components/ui/pressable";
import { HStack } from "@/components/ui/hstack";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { Illustration } from "@/components/illustrations";
import { PrimaryButton, Screen } from "@/components/kit";

/** Welcome 1 of 2: illustrated onboarding, per the reference sheet. */
export default function WelcomeOneRoute() {
  return (
    <Screen padded={false} contentStyle={{ paddingBottom: 28 }}>
      <Box className="mx-4 mt-2 h-[330px] rounded-[34px] bg-latte items-center justify-center overflow-hidden">
        <Box className="absolute w-[300px] h-[300px] rounded-full bg-on-dark/35" />
        <Box className="absolute w-[210px] h-[210px] rounded-full bg-on-dark/40" />
        <Illustration name="cup" size={190} />
      </Box>

      <Box className="px-6 mt-6">
        <HStack className="gap-1.5 mb-4">
          <Box className="w-5 h-[7px] rounded-full bg-caramel" />
          <Box className="w-[7px] h-[7px] rounded-full bg-dots" />
          <Box className="w-[7px] h-[7px] rounded-full bg-dots" />
        </HStack>
        <Text className="text-[27px] leading-tight font-bold tracking-tight text-ink">Coffee, your way</Text>
        <Text className="text-[13.5px] text-muted-foreground mt-2.5 leading-relaxed">
          Pick your size, milk and extras. Every cup is made fresh for you.
        </Text>
      </Box>

      <HStack className="px-6 mt-auto pt-10 items-center gap-4">
        <Pressable accessibilityRole="button" onPress={() => router.push("/welcome-two")} className="w-16">
          <Text className="text-[14px] font-semibold text-muted-foreground">Skip</Text>
        </Pressable>
        <Box className="flex-1">
          <PrimaryButton label="Next" onPress={() => router.push("/welcome-two")} />
        </Box>
      </HStack>
    </Screen>
  );
}
