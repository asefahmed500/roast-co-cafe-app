import React from "react";
import { Tabs } from "expo-router";
import { Icon, type IconName } from "@/components/icons";
import { brand } from "@/theme";

function tabIcon(name: IconName) {
  return ({ color }: { color?: unknown }) => (
    <Icon name={name} color={typeof color === "string" ? color : brand.placeholder} size={22} />
  );
}

export default function AppTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: brand.caramel,
        tabBarInactiveTintColor: brand.placeholder,
        tabBarStyle: {
          backgroundColor: brand.card,
          borderTopWidth: 0,
          height: 76,
          paddingTop: 8,
          paddingBottom: 12,
          borderTopLeftRadius: 16,
          borderTopRightRadius: 16,
          // Keep the bar in the same centred column as the screens on web/tablet.
          maxWidth: 520,
          width: "100%",
          alignSelf: "center",
        },
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Home", tabBarIcon: tabIcon("home") }} />
      <Tabs.Screen name="menu" options={{ title: "Menu", tabBarIcon: tabIcon("menu") }} />
      <Tabs.Screen name="bag" options={{ title: "Bag", tabBarIcon: tabIcon("bag") }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: tabIcon("user") }} />
    </Tabs>
  );
}
