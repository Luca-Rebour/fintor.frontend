import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { GoalReminderFrequency } from "../../types/models/goal.model";
import { AppIcon } from "../shared/AppIcon";

const FREQUENCIES = {
  [GoalReminderFrequency.Daily]: "daily",
  [GoalReminderFrequency.Weekly]: "weekly",
  [GoalReminderFrequency.EveryTwoWeeks]: "everyTwoWeeks",
  [GoalReminderFrequency.Monthly]: "monthly",
  [GoalReminderFrequency.EveryThreeMonths]: "everyThreeMonths",
  [GoalReminderFrequency.EverySixMonths]: "everySixMonths",
  [GoalReminderFrequency.Yearly]: "yearly",
} as const;
const OPTIONS = [null, GoalReminderFrequency.Daily, GoalReminderFrequency.Weekly, GoalReminderFrequency.EveryTwoWeeks,
  GoalReminderFrequency.Monthly, GoalReminderFrequency.EveryThreeMonths, GoalReminderFrequency.EverySixMonths, GoalReminderFrequency.Yearly];

export function goalReminderLabel(frequency: GoalReminderFrequency | null) {
  return `goals.reminders.${frequency === null ? "off" : FREQUENCIES[frequency]}` as const;
}

export function GoalReminderOptions({ selected, onChoose, disabled = false }: {
  selected: GoalReminderFrequency | null;
  onChoose: (frequency: GoalReminderFrequency | null) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      <Text className="pb-2 text-sm text-app-textSecondary">{t("goals.reminders.pushHint")}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("goals.reminders.title")} className="gap-2">
        {OPTIONS.map((frequency) => (
          <Pressable key={frequency ?? "off"} accessibilityRole="radio" aria-checked={selected === frequency}
            disabled={disabled} onPress={() => onChoose(frequency)}
            className={`min-h-11 flex-row items-center justify-between rounded-xl border px-3 py-2 ${selected === frequency ? "border-app-primary bg-app-surface" : "border-app-border"}`}>
            <Text className="text-sm font-medium text-app-textPrimary">{t(goalReminderLabel(frequency))}</Text>
            {selected === frequency ? <AppIcon name="Check" size={17} /> : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}
