import React, { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingView } from "@/components/ui/keyboard-avoiding-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Field, PrimaryButton, Screen } from "@/components/kit";
import { Illustration } from "@/components/illustrations";
import { useAuth } from "@/context/auth";
import { useCafe } from "@/context/cafe";
import { useSelectedCafe } from "@/hooks/use-selected-cafe";
import { useCart } from "@/context/cart";
import { useTable } from "@/context/table";
import { errorMessage, fieldIssues } from "@/lib/api";
import type { UserDTO } from "../../shared/types";

export default function SignInRoute() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { signIn, signInDemo } = useAuth();
  const selectedCafe = useSelectedCafe();
  const { pull } = useCart();
  const { table } = useTable();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"form" | "demo" | null>(null);

  const finish = async (signedIn: UserDTO) => {
    await pull(signedIn);
    // Return where the customer was headed (e.g. back to checkout).
    if (next) router.dismissTo(next);
    else if (table) router.replace("/(app)/menu");
    else router.replace(selectedCafe ? "/(app)/home" : "/choose-cafe");
  };

  const submit = async () => {
    setBusy("form");
    setError(null);
    setIssues({});
    try {
      const signedIn = await signIn(email.trim(), password);
      await finish(signedIn);
    } catch (caught) {
      setIssues(fieldIssues(caught));
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const demo = async () => {
    setBusy("demo");
    setError(null);
    try {
      const signedIn = await signInDemo();
      await finish(signedIn);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen className="pt-2">
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <Box className="size-11 rounded-lg bg-caramel items-center justify-center">
          <Illustration name="bean" size={26} />
        </Box>
        <Text className="text-[27px] leading-tight font-bold tracking-tight text-ink mt-5">
          Welcome{"\n"}back
        </Text>
        <Text className="text-[13.5px] text-muted-foreground mt-2">
          Sign in with your email to continue.
        </Text>

        <Box className="mt-7">
          <Field
            label="Email"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
            error={issues.email}
          />
          <Field
            label="Password"
            placeholder="Your password"
            secureTextEntry
            autoComplete="current-password"
            value={password}
            onChangeText={setPassword}
            error={issues.password}
          />
        </Box>

        {error ? <Text className="text-[12.5px] text-destructive mb-3">{error}</Text> : null}

        <PrimaryButton
          label="Continue"
          onPress={() => void submit()}
          loading={busy === "form"}
          disabled={busy !== null}
        />

        <HStack className="items-center gap-3 my-5">
          <Box className="flex-1 h-px bg-line" />
          <Text className="text-[12px] text-muted-foreground">or</Text>
          <Box className="flex-1 h-px bg-line" />
        </HStack>

        <PrimaryButton
          label="Explore demo account"
          variant="outline"
          icon="star"
          onPress={() => void demo()}
          loading={busy === "demo"}
          disabled={busy !== null}
        />

        <HStack className="justify-center items-center gap-1.5 mt-auto pt-8 pb-2">
          <Text className="text-[12.5px] text-muted-foreground">New here?</Text>
          <Pressable accessibilityRole="link" onPress={() => router.push("/sign-up")}>
            <Text className="text-[12.5px] font-bold text-caramel">Create an account</Text>
          </Pressable>
        </HStack>
      </KeyboardAvoidingView>
    </Screen>
  );
}
