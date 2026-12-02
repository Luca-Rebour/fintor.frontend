import type { PropsWithChildren } from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "./app-theme";
import { AppIcon } from "./AppIcon";

export type ActionMenuProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  dismissible?: boolean;
  avoidKeyboard?: boolean;
}>;

export function ActionMenuHeader({ title, onClose, dismissible = true }: Pick<ActionMenuProps, "title" | "onClose" | "dismissible">) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  return (
    <View className="flex-row items-center gap-3 border-b border-app-border px-5 py-2">
      <Text accessibilityRole="header" className="flex-1 text-xl font-semibold text-app-textPrimary">
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
        disabled={!dismissible}
        onPress={onClose}
        className="h-12 w-12 items-center justify-center rounded-full active:bg-app-surface focus-visible:bg-app-surface"
      >
        <AppIcon name="X" size={19} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

export function ActionMenuRow({ label, icon, color, onPress, disabled, card = false }: {
  label: string;
  icon: string;
  color?: string;
  onPress: () => void;
  disabled?: boolean;
  card?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`min-h-14 flex-row items-center gap-3 py-2 active:bg-app-surface hover:bg-app-surface focus-visible:bg-app-surface disabled:opacity-50 ${card ? "rounded-2xl border border-app-border bg-app-card px-4" : "rounded-xl px-3"}`}
    >
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-app-surface">
        <AppIcon name={icon} size={18} color={color ?? colors.actionPrimary} />
      </View>
      <Text className="flex-1 text-base font-medium text-app-textPrimary">{label}</Text>
      <AppIcon name="ChevronRight" size={16} color={colors.textSecondary} />
    </Pressable>
  );
}
