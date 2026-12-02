import { useAppTheme } from "../shared/app-theme";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { RecurringPendingApprovalApiDTO } from "../../types/recurring";
import { AppIcon } from "../shared/AppIcon";
import { formatCalendarDate } from "../shared/calendar-date";

type PendingIncomeCardProps = {
  pendingTransactions: RecurringPendingApprovalApiDTO[];
  onConfirm: (pendingTransaction: RecurringPendingApprovalApiDTO) => void;
  onReject: (pendingTransaction: RecurringPendingApprovalApiDTO) => void;
  isSubmitting?: boolean;
};

function formatCurrency(amount: number, currencyCode: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function PendingIncomeCard({ pendingTransactions, onConfirm, onReject, isSubmitting = false }: PendingIncomeCardProps) {
  const { colors: themeColors } = useAppTheme();
  const { t, i18n } = useTranslation();

  if (!pendingTransactions.length) {
    return null;
  }

  const topPendingTransaction = pendingTransactions[0];
  const hasSecondLayer = pendingTransactions.length > 1;
  const hasThirdLayer = pendingTransactions.length > 2;

  return (
    <View className="mb-6">
      <View className="mb-3 flex-row items-center justify-between">
        <Text accessibilityRole="header" className="text-xl font-semibold text-app-textPrimary">{t("recurring.labels.pendingApproval")}</Text>
        <View className="rounded-full bg-app-accentBlue/20 px-2.5 py-1">
          <Text className="text-[10px] font-bold text-app-accentBlue">{pendingTransactions.length}</Text>
        </View>
      </View>

      <View className="relative pb-5 pt-1">
        {hasThirdLayer ? (
          <View className="absolute left-5 right-5 top-5 h-24 rounded-2xl border border-app-border bg-app-bgSecondary opacity-35" />
        ) : null}

        {hasSecondLayer ? (
          <View className="absolute left-4 right-4 top-4 h-24 rounded-2xl border border-app-border bg-app-surface opacity-40" />
        ) : null}

        <View className="rounded-2xl border border-app-border bg-app-surface px-4 py-3">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 flex-row items-center pr-3">
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-app-success/20">
                <AppIcon name={topPendingTransaction.icon || "WalletCards"} color={themeColors.success} size={18} />
              </View>

              <View className="flex-1">
                <Text className="text-sm font-semibold text-app-textPrimary">
                  {`${t("recurring.labels.pendingApproval")} ${
                    topPendingTransaction.transactionType === 0 ? t("recurring.type.income") : t("recurring.type.expense")
                  }`}
                </Text>
                <Text className="text-xs text-app-textSecondary" numberOfLines={1}>
                  {topPendingTransaction.description}
                </Text>
                <Text className="mt-1 text-2xl font-semibold tabular-nums text-app-textPrimary">
                  {formatCurrency(topPendingTransaction.amount, topPendingTransaction.currencyCode)}
                </Text>
              </View>
            </View>

            <Text className="text-xs font-medium text-app-textSecondary">
              {formatCalendarDate(topPendingTransaction.dueDate, i18n.language)}
            </Text>
          </View>
          <View className="mt-3 flex-row flex-wrap gap-2">
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() => onReject(topPendingTransaction)}
              className="min-h-11 flex-1 items-center justify-center rounded-xl border border-app-border px-3 py-2 disabled:opacity-50"
            >
              <Text className="text-sm font-semibold text-app-danger">{t("recurring.actions.reject")}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() => onConfirm(topPendingTransaction)}
              className="min-h-11 flex-1 items-center justify-center rounded-xl bg-app-actionFill px-3 py-2 disabled:opacity-50"
            >
              <Text className="text-sm font-semibold text-white">{t("recurring.actions.confirm")}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

