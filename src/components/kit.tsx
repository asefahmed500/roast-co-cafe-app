/** Small building blocks shared by every screen, styled with the brand tokens. */
import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { VStack } from "@/components/ui/vstack";
import { Pressable } from "@/components/ui/pressable";
import { ScrollView } from "@/components/ui/scroll-view";
import { SafeAreaView } from "@/components/ui/safe-area-view";
import { Text } from "@/components/ui/text";
import { Input, InputField } from "@/components/ui/input";
import { Button, ButtonSpinner, ButtonText } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Icon, type IconName } from "./icons";
import { brand } from "@/theme";

export const cardShadow: ViewStyle = {
  shadowColor: "#3C230F",
  shadowOpacity: 0.12,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
};

/** The app column: full width on phones, a centred column on tablets/desktop. */
const APP_MAX_WIDTH = 520;

export function Screen({
  children,
  scroll = false,
  padded = true,
  contentStyle,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <Box className="flex-1 bg-background items-center">
      <SafeAreaView style={{ flex: 1, width: "100%", maxWidth: APP_MAX_WIDTH, alignSelf: "center" }}>
        {scroll ? (
          <ScrollView
            className="flex-1"
            contentContainerStyle={[{ flexGrow: 1, paddingBottom: 32 }, contentStyle]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <Box className={`flex-1 ${padded ? "px-5" : ""}`} style={contentStyle}>
            {children}
          </Box>
        )}
      </SafeAreaView>
    </Box>
  );
}

export function CircleButton({
  icon,
  onPress,
  label,
  tone = "light",
}: {
  icon: IconName;
  onPress?: () => void;
  label?: string;
  tone?: "light" | "dark" | "caramel";
}) {
  const background = tone === "dark" ? "bg-primary" : tone === "caramel" ? "bg-caramel" : "bg-card";
  const color = tone === "light" ? brand.ink : brand.onDark;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      onPress={onPress}
      className={`w-10 h-10 rounded-full items-center justify-center ${background}`}
      style={tone === "light" ? cardShadow : undefined}
    >
      <Icon name={icon} size={18} color={color} />
    </Pressable>
  );
}

export function TopBar({
  title,
  onBack,
  right,
}: {
  title?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <HStack className="items-center justify-between mt-1 mb-4">
      <HStack className="items-center gap-3">
        {onBack ? <CircleButton icon="back" onPress={onBack} label="Go back" /> : null}
        {title ? <Text className="text-[19px] font-bold tracking-tight text-ink">{title}</Text> : null}
      </HStack>
      {right}
    </HStack>
  );
}

export function PrimaryButton({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
  className = "",
}: {
  label: string;
  onPress?: () => void;
  variant?: "primary" | "outline" | "soft" | "caramel";
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  className?: string;
}) {
  const buttonVariant = variant === "outline" ? "outline" : variant === "soft" ? "secondary" : "default";
  const textColor = variant === "outline" ? brand.ink : brand.onDark;
  return (
    <Button
      accessibilityRole="button"
      variant={buttonVariant}
      onPress={onPress}
      disabled={disabled || loading}
      className={`h-[52px] rounded-xl ${variant === "outline" ? "bg-transparent border-line" : ""} ${variant === "caramel" ? "bg-caramel" : ""} ${className}`}
    >
      {loading ? (
        <ButtonSpinner color={textColor} />
      ) : icon ? (
        <Icon name={icon} size={18} color={textColor} />
      ) : null}
      <ButtonText className={`text-[15px] font-semibold ${variant === "outline" ? "text-ink" : ""}`}>{label}</ButtonText>
    </Button>
  );
}

export function Field({
  label,
  error,
  hint,
  ...props
}: { label: string; error?: string; hint?: string } & React.ComponentProps<typeof InputField>) {
  return (
    <Box className="mb-4">
      <Text className="text-[13px] font-bold text-ink mb-2">{label}</Text>
      <Input className={`h-[52px] rounded-xl bg-card ${error ? "border-destructive" : "border-line"}`}>
        <InputField placeholderTextColor={brand.placeholder} className="font-body text-[15px] text-ink px-4" {...props} />
      </Input>
      {error ? (
        <Text className="text-[11.5px] text-destructive mt-1.5">{error}</Text>
      ) : hint ? (
        <Text className="text-[11.5px] text-muted-foreground mt-1.5">{hint}</Text>
      ) : null}
    </Box>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`px-4 py-2 rounded-lg ${active ? "bg-primary" : "bg-card border border-line"}`}
    >
      <Text className={`text-[12.5px] font-semibold ${active ? "text-primary-foreground" : "text-ink"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function OptionPill({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`flex-1 py-2.5 rounded-lg items-center ${active ? "bg-primary" : "bg-card border border-line"}`}
    >
      <Text className={`text-[12.5px] font-semibold ${active ? "text-primary-foreground" : "text-ink"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Stepper({
  qty,
  onChange,
  compact = false,
}: {
  qty: number;
  onChange: (value: number) => void;
  compact?: boolean;
}) {
  const size = compact ? "w-7 h-7" : "w-9 h-9";
  return (
    <HStack className="items-center gap-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        onPress={() => onChange(qty - 1)}
        className={`${size} rounded-full border border-line bg-card items-center justify-center`}
      >
        <Icon name="minus" size={13} />
      </Pressable>
      <Text accessibilityLabel={`Quantity ${qty}`} className="text-[14px] font-bold text-ink w-5 text-center">
        {qty}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        onPress={() => onChange(qty + 1)}
        className={`${size} rounded-full bg-caramel items-center justify-center`}
      >
        <Icon name="plus" size={13} color={brand.onDark} />
      </Pressable>
    </HStack>
  );
}

export function Divider({ className = "" }: { className?: string }) {
  return <Box className={`h-px bg-line ${className}`} />;
}

export function SectionTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <HStack className="items-center justify-between mt-5 mb-3">
      <Text className="text-[16px] font-bold tracking-tight text-ink">{title}</Text>
      {action}
    </HStack>
  );
}

export function LoadingView({ label = "Loading…" }: { label?: string }) {
  return (
    <Box className="flex-1 items-center justify-center gap-3 bg-background">
      <Spinner size="lg" className="text-caramel" />
      <Text className="text-[13px] text-muted-foreground">{label}</Text>
    </Box>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Box className="flex-1 items-center justify-center gap-4 px-8 bg-background">
      <Text className="text-center text-[14px] text-ink">{message}</Text>
      {onRetry ? (
        <PrimaryButton label="Try again" variant="outline" onPress={onRetry} className="px-10" />
      ) : null}
    </Box>
  );
}

export function EmptyView({ title, body, icon = "bag" }: { title: string; body?: string; icon?: IconName }) {
  return (
    <VStack className="flex-1 items-center justify-center gap-2 px-8">
      <Box className="w-16 h-16 rounded-xl bg-caramel-tint items-center justify-center mb-2">
        <Icon name={icon} size={28} color={brand.caramel} />
      </Box>
      <Text className="text-[16px] font-bold text-ink text-center">{title}</Text>
      {body ? <Text className="text-[13px] text-muted-foreground text-center">{body}</Text> : null}
    </VStack>
  );
}
