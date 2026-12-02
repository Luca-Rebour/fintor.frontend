import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { ScreenHeading } from "../../components/shared/ScreenHeading";
import { AppRefreshControl } from "../../components/shared/AppRefreshControl";
import { usePullToRefresh } from "../../components/shared/usePullToRefresh";
import { DailyReminderSettings } from "../../components/shared/DailyReminderSettings";
import { disableWebPush, enableWebPush, prepareWebPush, sendWebPushTest, webPushAvailability } from "../../services/web-push.service";

export default function WebNotificationPreferences() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const availability = webPushAvailability();
  const [setup, setSetup] = useState<Awaited<ReturnType<typeof prepareWebPush>> | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [setupFailed, setSetupFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState("");
  const refresh = usePullToRefresh(async () => {
    if (availability !== "available" || busy) return;
    const current = await prepareWebPush();
    setSetup(current);
    setEnabled(current.enabled);
    setSetupFailed(false);
    setMessage("");
  });

  useEffect(() => {
    if (availability !== "available") return;
    let active = true;
    setSetupFailed(false);
    void prepareWebPush().then((result) => {
      if (!active) return;
      setSetup(result);
      setEnabled(result.enabled);
    }).catch(() => { if (active) setSetupFailed(true); });
    return () => { active = false; };
  }, [availability, attempt]);

  async function change(action: "enable" | "disable" | "test") {
    if (!setup || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (action === "enable") {
        const granted = await enableWebPush(setup, i18n.language);
        setEnabled(granted);
        if (!granted) setMessage(t("notifications.permissionDeniedMessage"));
      } else if (action === "disable") {
        await disableWebPush(setup.registration);
        setEnabled(false);
      } else {
        await sendWebPushTest(setup.registration);
        setMessage(t("notifications.web.testSent"));
      }
    } catch {
      setMessage(t(`notifications.web.${action}Failed`));
      if (action === "test") {
        const current = await prepareWebPush().catch(() => null);
        if (current) setEnabled(current.enabled);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView alwaysBounceVertical refreshControl={<AppRefreshControl {...refresh} />} className="flex-1 bg-app-bgPrimary" contentContainerClassName="mx-auto w-full max-w-2xl px-4 pb-8 pt-4">
      <Pressable accessibilityRole="button" onPress={() => router.replace("/tabs/profile")} className="mb-2 min-h-11 justify-center self-start">
        <Text className="font-semibold text-app-primary">{t("navigation.back")}</Text>
      </Pressable>
      <ScreenHeading title={t("notifications.title")} />
      <DailyReminderSettings />
      <View className="gap-3 rounded-2xl border border-app-border bg-app-card p-4">
        <Text className="font-semibold text-app-textPrimary">{t("notifications.features.recurring.label")}</Text>
        <Text className="text-sm text-app-textSecondary">{t("notifications.web.recurring")}</Text>
        {availability !== "available" ? (
          <Text className="text-sm text-app-textPrimary">{t(`notifications.web.${availability}`)}</Text>
        ) : setupFailed ? (
          <>
            <Text accessibilityRole="alert" className="text-sm text-app-danger">{t("notifications.web.setupFailed")}</Text>
            <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} className="min-h-11 justify-center self-start">
              <Text className="font-semibold text-app-primary">{t("common.retry")}</Text>
            </Pressable>
          </>
        ) : !setup ? (
          <Text accessibilityRole="alert" className="text-sm text-app-textSecondary">{t("notifications.web.loading")}</Text>
        ) : (
          <>
            <Text className="text-sm font-medium text-app-textPrimary">{t(enabled ? "notifications.web.enabled" : "notifications.web.disabled")}</Text>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => change(enabled ? "test" : "enable")} className="min-h-11 items-center justify-center rounded-xl bg-app-actionFill disabled:opacity-50">
              <Text className="font-semibold text-white">{t(enabled ? "notifications.web.test" : "notifications.actions.enable")}</Text>
            </Pressable>
            {enabled ? (
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => change("disable")} className="min-h-11 items-center justify-center rounded-xl border border-app-border disabled:opacity-50">
                <Text className="font-semibold text-app-textPrimary">{t("notifications.web.disable")}</Text>
              </Pressable>
            ) : null}
            {message ? <Text accessibilityRole="alert" className="text-sm text-app-textPrimary">{message}</Text> : null}
          </>
        )}
      </View>
    </ScrollView>
  );
}
