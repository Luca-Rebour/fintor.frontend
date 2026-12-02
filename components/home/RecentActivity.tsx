import { useAppTheme } from "../shared/app-theme";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { TransactionModel } from "../../types/models/transaction.model";
import { AppIcon } from "../shared/AppIcon";

function formatMovement(amount: number, currency: string, language: string) {
  try {
    return new Intl.NumberFormat(language, { style: "currency", currency, currencyDisplay: "code", signDisplay: "exceptZero" }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function RecentActivity({ transactions, onViewActivity }: {
  transactions: readonly TransactionModel[];
  onViewActivity: () => void;
}) {
  const { colors: themeColors } = useAppTheme();
  const { t, i18n } = useTranslation();

  return (
    <View className="mb-5">
      <View className="mb-2 flex-row flex-wrap items-center justify-between gap-2">
        <Text accessibilityRole="header" className="text-xl font-semibold text-app-textPrimary">{t("navigation.recent")}</Text>
        <Pressable accessibilityRole="button" onPress={onViewActivity} className="min-h-11 justify-center rounded-lg px-2 active:bg-app-surface">
          <Text className="text-sm font-semibold text-app-primary">{t("navigation.viewActivity")}</Text>
        </Pressable>
      </View>
      <View className="overflow-hidden rounded-2xl border border-app-border bg-app-card">
        {transactions.length === 0 ? (
          <Text className="px-4 py-5 text-sm text-app-textSecondary">{t("navigation.recentEmpty")}</Text>
        ) : transactions.map((transaction, index) => {
          const isExpense = transaction.transactionType === 1;
          const direction = isExpense ? -1 : 1;
          const currency = transaction.currencyCode || "USD";
          const amount = formatMovement(direction * Math.abs(transaction.amount), currency, i18n.language);
          return (
            <View key={transaction.id} className={`min-h-16 flex-row flex-wrap items-center gap-3 px-4 py-3 ${index ? "border-t border-app-border" : ""}`}>
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-app-surface">
                <AppIcon name={transaction.icon || "Receipt"} size={17} color={themeColors.actionPrimary} />
              </View>
              <View className="min-w-24 flex-1">
                <Text numberOfLines={1} className="font-semibold text-app-textPrimary">{transaction.description || transaction.categoryName}</Text>
                <Text numberOfLines={1} className="mt-0.5 text-xs text-app-textSecondary">{transaction.accountName}</Text>
              </View>
              <Text className={`ml-auto text-right text-sm font-semibold tabular-nums ${isExpense ? "text-app-textPrimary" : "text-app-success"}`}>{amount}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
