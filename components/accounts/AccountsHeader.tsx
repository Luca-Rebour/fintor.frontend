import { APP_COLORS } from "../../constants/colors";
import { useTranslation } from "react-i18next";
import { Pressable, Text } from "react-native";
import { AppIcon } from "../shared/AppIcon";
import { ScreenHeading } from "../shared/ScreenHeading";

type AccountsHeaderProps = {
  onAddPress?: () => void;
};

export function AccountsHeader({ onAddPress }: AccountsHeaderProps) {
  const { t } = useTranslation();

  return (
    <ScreenHeading title={t("accounts.title")} action={
      <Pressable accessibilityRole="button" onPress={onAddPress} className="min-h-11 flex-row items-center gap-2 rounded-xl bg-app-actionFill px-3">
        <AppIcon name="Plus" size={16} color={APP_COLORS.onAction} />
        <Text className="text-sm font-semibold text-white">{t("accounts.addAccountButton")}</Text>
      </Pressable>
    } />
  );
}

