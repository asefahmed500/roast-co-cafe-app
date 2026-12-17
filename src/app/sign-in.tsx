import React, { useState } from "react";
import { router } from "expo-router";
import { KeyboardAvoidingView } from "@/components/ui/keyboard-avoiding-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Field, PrimaryButton, Screen } from "@/components/kit";
import { Illustration } from "@/components/illustrations";
import { useAuth } from "@/context/auth";
import { useCafe } from "@/context/cafe";
import { useCart } from "@/context/cart";
import { useTable } from "@/context/table";
import { errorMessage, fieldIssues } from "@/lib/api";

export default function SignInRoute() {
  const { signIn, signInDemo } = useAuth();
  const { selectedCafe } = useCafe();
  const { pull } = useCart();
  const { table } = useTable();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"form" | "demo" | null>(null);

  const finish = async () => {
    await pull();
    // A scanned table means the customer is already seated: continue to the menu.
    if (table) router.replace("/(app)/menu");
    else router.replace(selectedCafe ? "/(app)/home" : "/choose-cafe");
  };

  const submit = async () => {
    setBusy("form");
    setError(null);
    setIssues({});
    try {
      await signIn(email.trim(), password);
      await finish();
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
      await signInDemo();
      await finish();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen contentStyle={{ paddingTop: 8 }}>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <Box className="w-11 h-11 rounded-[15px] bg-caramel items-center justify-center">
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
