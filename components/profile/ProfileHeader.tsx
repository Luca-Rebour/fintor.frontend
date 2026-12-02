import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ScreenHeading } from "../shared/ScreenHeading";

export function ProfileHeader({ fullName, email }: { fullName: string; email?: string }) {
  const { t } = useTranslation();
  const initials = fullName.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();

  return (
    <>
      <ScreenHeading title={t("navigation.settings")} />
      {fullName || email ? (
        <View className="mb-5 flex-row items-center gap-4 rounded-2xl border border-app-border bg-app-card p-4">
          {initials ? (
            <View className="h-12 w-12 items-center justify-center rounded-xl bg-app-surface">
              <Text className="font-semibold text-app-primary">{initials}</Text>
            </View>
          ) : null}
          <View className="flex-1">
            <Text className="text-lg font-semibold text-app-textPrimary">{fullName}</Text>
            {email ? <Text className="text-sm text-app-textSecondary">{email}</Text> : null}
          </View>
        </View>
      ) : null}
    </>
  );
}
