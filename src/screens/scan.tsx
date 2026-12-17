import React, { useCallback, useEffect, useState } from "react";
import { Box } from "@/components/ui/box";
import { ScrollView } from "@/components/ui/scroll-view";
import { Text } from "@/components/typography";
import { router, useLocalSearchParams } from "expo-router";
import { StatusLine, PrimaryButton, LoadingView, ErrorView, tintClass } from "@/components/kit";
import { Illustration } from "@/components/illustrations";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/context/auth";
import { useCafe } from "@/context/cafe";
import { useTable } from "@/context/table";
import type { ScannedTableDTO } from "../../shared/types";

/** Landing page behind a table QR code: /scan?t=<qrToken>. */
export function ScanScreen() {
  const { t } = useLocalSearchParams<{ t?: string }>();
  const { user, isSignedIn } = useAuth();
  const { selectCafe } = useCafe();
  const { setTable } = useTable();
  const [table, setTableInfo] = useState<ScannedTableDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!t) {
      setError("This QR code is missing its table token.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await api.getTable(t);
      setTableInfo(result.table);
      setTable(result.table);
      selectCafe(result.table.cafeId);
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [t, setTable, selectCafe]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingView label="Reading your table…" />;
  if (error || !table) return <ErrorView message={error ?? "We couldn't read that QR code."} onRetry={() => void load()} />;

  return (
    <Box className="flex-1 bg-background">
      <StatusLine />
      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: 32 }}>
        <Box className="items-center mt-10">
          <Box className={`w-24 h-24 rounded-[32px] items-center justify-center ${tintClass("#F6E8D3")}`}>
            <Illustration name="cup" size={72} />
          </Box>
          <Text className="text-[12px] font-bold text-caramel tracking-[2px] mt-6">SCAN SUCCESSFUL</Text>
          <Text className="text-[27px] leading-tight font-bold tracking-tight mt-2 text-center text-ink">
            You&apos;re at {table.label}
          </Text>
          <Text className="text-[13.5px] text-muted mt-2 text-center">
            {table.cafeName} · {table.seats} seats
          </Text>
          <Text className="text-[13px] text-muted mt-4 text-center max-w-[300px]">
            Order from your phone and we&apos;ll bring it to your table.
          </Text>
        </Box>

        <Box className="mt-auto pt-10">
          <PrimaryButton
            label={isSignedIn ? "Start my order" : "Sign in to order"}
            onPress={() => router.replace((isSignedIn ? "/menu" : "/sign-in") as never)}
          />
          <Box className="mt-3">
            <PrimaryButton
              label="Change table or café"
              variant="outline"
              onPress={() => router.replace("/choose-cafe" as never)}
            />
          </Box>
          {user ? (
            <Text className="text-[11.5px] text-muted text-center mt-3">
              Signed in as {user.email}
            </Text>
          ) : null}
        </Box>
      </ScrollView>
    </Box>
  );
}
