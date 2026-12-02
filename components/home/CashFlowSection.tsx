import { useAppTheme } from "../shared/app-theme";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../shared/AppIcon";

import { CashFlowMetric } from "../../types/dashboard";

type CashFlowSectionProps = {
  metrics: CashFlowMetric[];
  period: string;
  balance?: string;
};

export function CashFlowSection({ metrics, period, balance }: CashFlowSectionProps) {
  const { colors: themeColors } = useAppTheme();
  const { t } = useTranslation();
  return (
    <View className="mb-5 rounded-[24px] px-5 pt-5" style={{ backgroundColor: themeColors.statement }}>
      <View className="mb-3 flex-row flex-wrap items-center justify-between gap-2">
        <Text accessibilityRole="header" className="text-sm font-semibold text-white">{t("navigation.monthFlow")}</Text>
        <Text className="text-xs" style={{ color: themeColors.statementMuted }}>{period}</Text>
      </View>
      {balance ? <Text className="mb-4 text-4xl font-semibold tracking-tight tabular-nums text-white">{balance}</Text> : null}
      {metrics.map((metric) => {
        const isIncome = metric.trend === "up";
        return (
          <View key={metric.id} className="min-h-14 flex-row flex-wrap items-center justify-between gap-2 border-t border-white/20 py-3">
            <View className="flex-row items-center gap-2">
              <AppIcon
                name={isIncome ? "ArrowDownLeft" : "ArrowUpRight"}
                size={17}
                color={isIncome ? "#8CDEBE" : "#FFC4C7"}
              />
              <Text className="text-sm" style={{ color: themeColors.statementMuted }}>{metric.label}</Text>
            </View>
            <Text className="ml-auto text-right text-base font-semibold tabular-nums text-white">
              {metric.amount}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

