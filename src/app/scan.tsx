import React, { useCallback, useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { Illustration } from "@/components/illustrations";
import { ErrorView, LoadingView, Screen } from "@/components/kit";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/context/auth";
import { useCafe } from "@/context/cafe";
import { useTable } from "@/context/table";
import type { ScannedTableDTO } from "../../shared/types";

/**
 * Landing page behind a table QR code: /scan?t=<qrToken>.
 * The table and café are attached automatically, then the customer is taken
 * straight into the menu (or to sign-in first, which continues into the menu).
 */
export default function ScanRoute() {
  const { t } = useLocalSearchParams<{ t?: string }>();
  const { user, ready } = useAuth();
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
      const result = await api.table(t);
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

  // Once the table is known (and the session has been checked), move on by
  // itself: signed-in customers go to the menu, guests sign in first.
  useEffect(() => {
    if (!table || !ready) return;
    const timer = setTimeout(() => {
      router.replace(user ? "/(app)/menu" : "/sign-in");
    }, 700);
    return () => clearTimeout(timer);
  }, [table, ready, user]);

  if (loading) return <LoadingView label="Reading your table…" />;
  if (error || !table) {
    return <ErrorView message={error ?? "We couldn't read that QR code."} onRetry={() => void load()} />;
  }

  return (
    <Screen contentStyle={{ paddingBottom: 24 }}>
      <Box className="items-center mt-10">
        <Box className="w-24 h-24 rounded-[32px] bg-caramel-tint items-center justify-center">
          <Illustration name="cup" size={72} />
        </Box>
        <Text className="text-[12px] font-bold text-caramel tracking-[2px] mt-6">SCAN SUCCESSFUL</Text>
        <Text className="text-[27px] leading-tight font-bold tracking-tight mt-2 text-center text-ink">
          You&apos;re at {table.label}
        </Text>
        <Text className="text-[13.5px] text-muted-foreground mt-2 text-center">
          {table.cafeName} · {table.seats} seats
        </Text>
        <Text className="text-[13px] text-muted-foreground mt-4 text-center max-w-[300px]">
          {user
            ? "Taking you to the menu…"
            : "Taking you to sign in, then straight to the menu…"}
        </Text>
      </Box>
    </Screen>
  );
}
