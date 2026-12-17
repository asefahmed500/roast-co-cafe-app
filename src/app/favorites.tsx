import React from "react";
import { router } from "expo-router";
import { ScrollView } from "@/components/ui/scroll-view";
import { EmptyView, PrimaryButton, Screen, TopBar } from "@/components/kit";
import { MenuRow } from "@/components/product";
import { useCatalog } from "@/context/catalog";
import { useFavorites } from "@/context/favorites";

export default function FavoritesRoute() {
  const { favorites } = useFavorites();
  const { item } = useCatalog();
  const items = favorites.map((id) => item(id)).filter((entry) => entry !== undefined);

  return (
    <Screen>
      <TopBar title="Favourites" onBack={() => router.back()} />
      {items.length === 0 ? (
        <>
          <EmptyView title="Nothing saved yet" body="Tap the heart on any item to keep it here." icon="heart" />
          <PrimaryButton label="Browse the menu" onPress={() => router.replace("/(app)/menu")} />
        </>
      ) : (
        <ScrollView className="flex-1 -mx-5 px-5" showsVerticalScrollIndicator={false}>
          {items.map((entry) => (
            <MenuRow key={entry.id} item={entry} />
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}
