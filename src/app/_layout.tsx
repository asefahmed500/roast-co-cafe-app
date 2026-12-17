import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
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
  return (
    <GluestackUIProvider mode="light">
      <AuthProvider>
        <CatalogProvider>
          <CafeProvider>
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
          </CafeProvider>
        </CatalogProvider>
      </AuthProvider>
    </GluestackUIProvider>
  );
}
