import React from "react";
import { router } from "expo-router";
import { HStack } from "@/components/ui/hstack";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { Illustration } from "@/components/illustrations";
import { PrimaryButton, Screen } from "@/components/kit";
import { setStored } from "@/lib/storage";

/** Welcome 2 of 2: the last step marks onboarding as seen. */
export default function WelcomeTwoRoute() {
  const finish = () => {
    void setStored("roastco.welcome", "1");
    router.replace("/sign-in");
  };

  return (
    <Screen padded={false} contentStyle={{ paddingBottom: 28 }}>
      <Box className="mx-4 mt-2 h-[330px] rounded-[34px] bg-sage-tint items-center justify-center overflow-hidden">
        <Box className="absolute w-[300px] h-[300px] rounded-full bg-on-dark/35" />
        <Box className="absolute w-[210px] h-[210px] rounded-full bg-on-dark/40" />
        <Illustration name="croi" size={190} />
      </Box>

      <Box className="px-6 mt-6">
        <HStack className="gap-1.5 mb-4">
          <Box className="w-[7px] h-[7px] rounded-full bg-dots" />
          <Box className="w-5 h-[7px] rounded-full bg-caramel" />
          <Box className="w-[7px] h-[7px] rounded-full bg-dots" />
        </HStack>
        <Text className="text-[27px] leading-tight font-bold tracking-tight text-ink">
          Order ahead, skip the queue
        </Text>
        <Text className="text-[13.5px] text-muted-foreground mt-2.5 leading-relaxed">
          Order from your phone and pick it up when it&apos;s ready. Scan the table QR and we&apos;ll bring it to you.
        </Text>
      </Box>

      <HStack className="px-6 mt-auto pt-10 items-center gap-4">
        <Box className="w-16" />
        <Box className="flex-1">
          <PrimaryButton label="Get started" onPress={finish} />
        </Box>
      </HStack>
    </Screen>
  );
}
