import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../shared/AppIcon";

type DashboardHeaderProps = {
  userName: string;
};

export function DashboardHeader({ userName }: DashboardHeaderProps) {
  const { t } = useTranslation();
  const initials = userName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  return (
    <View className="mb-5 flex-row items-center gap-4 border-b border-app-border pb-4">
      <View className="flex-1">
        <Text className="text-sm text-app-textSecondary">{t("home.header.welcomeBack")}</Text>
        {userName ? (
          <Text accessibilityRole="header" className="mt-1 text-3xl font-semibold tracking-tight text-app-textPrimary">
            {userName}
          </Text>
        ) : null}
      </View>
      <View accessible={false} className="h-12 w-12 items-center justify-center rounded-2xl border border-app-border bg-app-surface">
        {initials ? (
          <Text className="text-sm font-semibold text-app-accentBlue">{initials}</Text>
        ) : (
          <AppIcon name="User" size={19} />
        )}
      </View>
    </View>
  );
}
