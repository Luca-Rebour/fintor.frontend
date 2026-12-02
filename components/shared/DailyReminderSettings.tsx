import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import { getDailyExpenseReminder, syncDailyExpenseReminder } from "../../services/notifications.service";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import { ReminderTimeInput } from "./ReminderTimeInput";
import { useAppTheme } from "./app-theme";
import { showSuccessToast } from "./toast";

export function DailyReminderSettings() {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const [time, setTime] = useState("20:00");
  const [savedTime, setSavedTime] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setSavedTime(null);
    setError("");
    void getDailyExpenseReminder().then((settings) => {
      if (!active) return;
      setTime(settings.time);
      setSavedTime(settings.time);
    }).catch((failure) => {
      if (active) setError(resolveApiErrorMessage(failure, t, "notifications.daily.loadFailed"));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t, attempt]));

  async function save() {
    if (pending.current || savedTime === null || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      await syncDailyExpenseReminder(i18n.language, time);
      setSavedTime(time);
      showSuccessToast(t("notifications.daily.saved"));
    } catch (failure) {
      setError(resolveApiErrorMessage(failure, t, "notifications.daily.saveFailed"));
    } finally { pending.current = false; setSaving(false); }
  }

  return <View className="mb-4 gap-3 rounded-2xl border border-app-border bg-app-card p-4">
    <Text accessibilityRole="header" className="text-base font-semibold text-app-textPrimary">{t("notifications.daily.title")}</Text>
    <Text className="text-sm text-app-textSecondary">{t("notifications.dailyExpenseReminder")}</Text>
    {loading ? <ActivityIndicator color={colors.actionPrimary} accessibilityLabel={t("notifications.daily.loading")} /> : savedTime !== null ? <>
      <Text className="text-sm font-medium text-app-textPrimary">{t("notifications.daily.timeLabel")}</Text>
      <ReminderTimeInput label={t("notifications.daily.timeLabel")} value={time} disabled={saving} onChange={setTime} />
      <Pressable accessibilityRole="button" disabled={saving || time === savedTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)} onPress={() => void save()}
        className="min-h-11 items-center justify-center rounded-xl bg-app-actionFill px-4 disabled:opacity-50">
        <Text className="font-semibold text-white">{t(saving ? "notifications.daily.saving" : "notifications.daily.save")}</Text>
      </Pressable>
    </> : <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} className="min-h-11 justify-center self-start">
      <Text className="font-semibold text-app-primary">{t("common.retry")}</Text>
    </Pressable>}
    {error ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{error}</Text> : null}
  </View>;
}
