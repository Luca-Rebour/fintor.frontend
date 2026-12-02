import { useEffect, useRef } from "react";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function useNotificationNavigation(enabled: boolean): void {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const request = response.notification.request;
    if (handled.current === request.identifier || request.content.data?.url !== "/tabs/transactions") return;
    handled.current = request.identifier;
    router.navigate("/tabs/transactions");
    void Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }, [enabled, response, router]);
}
