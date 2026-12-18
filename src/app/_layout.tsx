import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from "@expo-google-fonts/geist";
import { GluestackUIProvider } from "@/components/ui/gluestack-ui-provider";
import { AuthProvider } from "@/context/auth";
import { CatalogProvider } from "@/context/catalog";
import { CafeProvider } from "@/context/cafe";
import { CartProvider } from "@/context/cart";
import { FavoritesProvider } from "@/context/favorites";
import { TableProvider } from "@/context/table";
import { brand } from "@/theme";
import "../global.css";

export default function RootLayout() {
  // One family with four faces: the platform picks the face from fontWeight.
  // Loading is non-blocking - text renders with the fallback until it swaps in.
  useFonts([
    {
      fontFamily: "Geist",
      fontDefinitions: [
        { path: Geist_400Regular, weight: "400" },
        { path: Geist_500Medium, weight: "500" },
        { path: Geist_600SemiBold, weight: "600" },
        { path: Geist_700Bold, weight: "700" },
      ],
    },
  ]);

  return (
    <GluestackUIProvider mode="light">
      <AuthProvider>
        <CafeProvider>
          <CatalogProvider>
            <CartProvider>
              <TableProvider>
                <FavoritesProvider>
                  <StatusBar style="dark" />
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: { backgroundColor: brand.background },
                    }}
                  />
                </FavoritesProvider>
              </TableProvider>
            </CartProvider>
          </CatalogProvider>
        </CafeProvider>
      </AuthProvider>
    </GluestackUIProvider>
  );
}
