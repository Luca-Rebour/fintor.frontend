import { useAppTheme } from "../shared/app-theme";
import { Pressable, Text, View } from "react-native";
import { AppIcon } from "../shared/AppIcon";

type AccountListCardProps = {
  iconName: string;
  accountName: string;
  subtitle: string;
  totalBalanceLabel: string;
  availableLabel: string;
  totalBalance: string;
  availableBalance: string;
  onPress: () => void;
};

export function AccountListCard({
  iconName,
  accountName,
  subtitle,
  totalBalanceLabel,
  availableLabel,
  totalBalance,
  availableBalance,
  onPress,
}: AccountListCardProps) {
  const { colors: themeColors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      className="mb-3 rounded-2xl border border-app-border bg-app-card p-4 active:bg-app-surface"
      onPress={onPress}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-app-surface">
            <AppIcon name={iconName} size={18} color={themeColors.actionPrimary} />
          </View>

          <View className="flex-1">
            <Text className="text-lg font-semibold text-app-textPrimary">{accountName}</Text>
            <Text className="text-xs text-app-textMuted">{subtitle}</Text>
          </View>
        </View>

        <AppIcon name="ChevronRight" size={16} color={themeColors.textMuted} />
      </View>

      <View className="my-4 h-px bg-app-border" />

      <View className="flex-row items-center justify-between">
        <View className="min-w-0 flex-1">
          <Text className="text-xs font-medium text-app-textSecondary">{totalBalanceLabel}</Text>
          <Text className="mt-1 text-xl font-semibold tabular-nums text-app-textPrimary" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {totalBalance}
          </Text>
        </View>

        <View className="min-w-0 flex-1 items-end">
          <Text className="text-xs font-medium text-app-textSecondary">{availableLabel}</Text>
          <Text className="mt-1 text-xl font-semibold tabular-nums text-app-primary" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {availableBalance}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
