import React, { useEffect, useState } from "react";
import { router } from "expo-router";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { Illustration } from "@/components/illustrations";
import { useAuth } from "@/context/auth";
import { getStored } from "@/lib/storage";

/** Splash: waits for the session and sends the customer to welcome or home. */
export default function SplashRoute() {
  const { ready } = useAuth();
  const [seenWelcome, setSeenWelcome] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getStored("roastco.welcome").then((value) => {
      if (!cancelled) setSeenWelcome(value === "1");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || seenWelcome === null) return;
    const timer = setTimeout(() => {
      router.replace(seenWelcome ? "/(app)/home" : "/welcome-one");
    }, 700);
    return () => clearTimeout(timer);
  }, [ready, seenWelcome]);

  return (
    <Box className="flex-1 bg-primary items-center justify-center">
      <Box className="w-24 h-24 rounded-[32px] bg-caramel items-center justify-center mb-6">
        <Illustration name="bean" size={60} />
      </Box>
      <Text className="text-[30px] font-bold tracking-tight text-primary-foreground">Roast &amp; Co.</Text>
      <Text className="text-[13.5px] text-on-dark-muted mt-1.5">Specialty coffee, made your way</Text>
      <Box className="absolute bottom-12 flex-row gap-1.5">
        <Box className="w-5 h-[7px] rounded-full bg-caramel" />
        <Box className="w-[7px] h-[7px] rounded-full bg-on-dark-muted/50" />
        <Box className="w-[7px] h-[7px] rounded-full bg-on-dark-muted/50" />
      </Box>
    </Box>
  );
}
