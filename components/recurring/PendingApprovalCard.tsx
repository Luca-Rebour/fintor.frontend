import { useAppTheme } from "../shared/app-theme";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../shared/AppIcon";
import { RecurringPendingApprovalApiDTO } from "../../types/recurring";
import { PendingTransactionStatus } from "../../types/enums/pendingTransactionStatus";
import { formatCalendarDate } from "../shared/calendar-date";

type PendingApprovalCardProps = {
  approval: RecurringPendingApprovalApiDTO;
  onConfirm?: (approval: RecurringPendingApprovalApiDTO) => void;
  onReschedule?: (approval: RecurringPendingApprovalApiDTO) => void;
  onReject: (approval: RecurringPendingApprovalApiDTO) => void;
  disabled?: boolean;
};

function formatCurrency(amount: number, currencyCode: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function PendingApprovalCard({ approval, onConfirm, onReschedule, onReject, disabled }: PendingApprovalCardProps) {
  const { colors: themeColors } = useAppTheme();
  const { t, i18n } = useTranslation();
  const isRescheduled =
    approval.status === PendingTransactionStatus.Rescheduled ||
    String(approval.status).toLowerCase() === "rescheduled";

  return (
    <View className="mb-6 rounded-3xl border border-app-border bg-app-surface p-4">
      <View className="mb-3 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Text className="text-xs font-semibold tracking-widest text-app-textSecondary">{t("recurring.labels.pendingApproval")}</Text>
          
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("recurring.actions.reject")}
          onPress={() => onReject(approval)}
          disabled={disabled}
          className="h-11 w-11 items-center justify-center rounded-full bg-app-border disabled:opacity-50"
        >
          <AppIcon name="Trash2" color={themeColors.danger} size={16} />
        </Pressable>
      </View>

      <View className="mb-4 flex-row items-center rounded-2xl bg-app-bgSecondary px-3 py-3">
        <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-app-surface">
          <AppIcon name={approval.icon || "WalletCards"} color={themeColors.actionPrimary} size={18} />
        </View>

        <View className="flex-1">
          <Text className="text-xs text-app-textSecondary">{approval.description}</Text>
          <Text className="mt-0.5 text-2xl font-semibold tabular-nums text-app-textPrimary">{formatCurrency(approval.amount, approval.currencyCode)}</Text>
          <Text className="mt-1 text-xs font-semibold tracking-wide text-app-textSecondary">
            {approval.currencyCode}
          </Text>
        </View>

        <View className="items-end">
          <Text className="text-[10px] font-semibold tracking-wide text-app-textSecondary">{t("recurring.labels.expected")}</Text>
          <Text className="mt-0.5 text-base font-bold text-app-accentBlue">{formatCalendarDate(approval.dueDate, i18n.language)}</Text>
        </View>
      </View>

      <View className="flex-row gap-3">
        {onConfirm && !isRescheduled ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onConfirm(approval)}
            disabled={disabled}
            className="flex-1 rounded-2xl bg-app-actionFill px-4 py-3 disabled:opacity-50"
          >
            <Text className="text-center text-sm font-semibold text-white">{t("recurring.actions.confirm")}</Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => onReschedule?.(approval)}
          disabled={disabled}
          className={`${isRescheduled ? "w-full" : "flex-1"} rounded-2xl border border-app-border bg-app-border px-4 py-3 disabled:opacity-50`}
        >
          <Text className="text-center text-sm font-semibold text-app-textSecondary">{t("recurring.actions.reschedule")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

