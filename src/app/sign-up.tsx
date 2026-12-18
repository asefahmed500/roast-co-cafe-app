import React, { useState } from "react";
import { router } from "expo-router";
import { KeyboardAvoidingView } from "@/components/ui/keyboard-avoiding-view";
import { Pressable } from "@/components/ui/pressable";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Field, PrimaryButton, Screen, TopBar } from "@/components/kit";
import { useAuth } from "@/context/auth";
import { useCafe } from "@/context/cafe";
import { useSelectedCafe } from "@/hooks/use-selected-cafe";
import { useTable } from "@/context/table";
import { errorMessage, fieldIssues } from "@/lib/api";

export default function SignUpRoute() {
  const { signUp } = useAuth();
  const selectedCafe = useSelectedCafe();
  const { table } = useTable();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setIssues({});
    try {
      await signUp(name.trim(), email.trim(), password);
      if (table) router.replace("/(app)/menu");
      else router.replace(selectedCafe ? "/(app)/home" : "/choose-cafe");
    } catch (caught) {
      setIssues(fieldIssues(caught));
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <TopBar onBack={() => router.back()} />
        <Text className="text-[27px] leading-tight font-bold tracking-tight text-ink mt-2">
          Create your{"\n"}account
        </Text>
        <Text className="text-[13.5px] text-muted-foreground mt-2">
          One minute, then your first cup is on us to order.
        </Text>

        <Box className="mt-7">
          <Field label="Name" placeholder="Maya Rahman" autoComplete="name" value={name} onChangeText={setName} error={issues.name} />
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
            placeholder="At least 8 characters"
            secureTextEntry
            autoComplete="new-password"
            value={password}
            onChangeText={setPassword}
            error={issues.password}
            hint="8+ characters, letters and numbers."
          />
        </Box>

        {error ? <Text className="text-[12.5px] text-destructive mb-3">{error}</Text> : null}

        <PrimaryButton label="Create account" onPress={() => void submit()} loading={busy} />

        <HStack className="justify-center items-center gap-1.5 mt-auto pt-8 pb-2">
          <Text className="text-[12.5px] text-muted-foreground">Already have an account?</Text>
          <Pressable accessibilityRole="link" onPress={() => router.replace("/sign-in")}>
            <Text className="text-[12.5px] font-bold text-caramel">Sign in</Text>
          </Pressable>
        </HStack>
      </KeyboardAvoidingView>
    </Screen>
  );
}
