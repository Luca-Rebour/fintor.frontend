import { useAppTheme } from "../shared/app-theme";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../shared/AppIcon";

type TransactionSummaryCardsProps = {
  monthlySpending: number;
  monthlyIncome: number;
  balance: number | null;
  currencyCode: string;
};

export function TransactionSummaryCards({
  monthlySpending,
  monthlyIncome,
  balance,
  currencyCode,
}: TransactionSummaryCardsProps) {
  const { colors: themeColors } = useAppTheme();
  const { t } = useTranslation();
  const normalizedCurrencyCode = currencyCode?.trim().toUpperCase() || "USD";

  return (
    <View className="mx-4 mt-4 rounded-2xl border border-app-border bg-app-card px-4 pt-4">
      <Text accessibilityRole="header" className="text-sm font-medium text-app-textSecondary">
        {t("transactions.summary.balance")}
      </Text>
      <Text className="mb-4 mt-1 text-3xl font-semibold tracking-tight tabular-nums text-app-textPrimary">
          {normalizedCurrencyCode} {balance === null ? "—" : balance.toFixed(2)}
      </Text>
      {[
        { label: t("transactions.summary.monthlyIncome"), amount: monthlyIncome, icon: "ArrowDownLeft", color: themeColors.success },
        { label: t("transactions.summary.monthlySpending"), amount: monthlySpending, icon: "ArrowUpRight", color: themeColors.danger },
      ].map(({ label, amount, icon, color }) => (
        <View key={icon} className="min-h-12 flex-row flex-wrap items-center justify-between gap-2 border-t border-app-border py-2">
          <View className="flex-row items-center gap-2">
            <AppIcon name={icon} size={16} color={color} />
            <Text className="text-sm text-app-textSecondary">{label}</Text>
          </View>
          <Text className="ml-auto text-right text-base font-semibold tabular-nums text-app-textPrimary">
            {normalizedCurrencyCode} {amount.toFixed(2)}
          </Text>
        </View>
      ))}
    </View>
  );
}

