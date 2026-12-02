import { apiGet, apiPost, apiPut } from "./api.client";

export async function getDailyExpenseReminder(): Promise<{ time: string }> {
  return apiGet("/users/notifications/daily-reminder");
}

export async function syncDailyExpenseReminder(language: string, time?: string): Promise<void> {
  const timeZoneId = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!timeZoneId) {
    if (time !== undefined) throw new Error("Device time zone is unavailable.");
    return;
  }
  await apiPut("/users/notifications/daily-reminder", {
    timeZoneId,
    language: language.toLowerCase().startsWith("es") ? "es" : "en",
    ...(time !== undefined ? { time } : {}),
  });
}

type NotificationPreferenceResponse = {
  enabled?: boolean;
};

function readEnabledFlag(payload: NotificationPreferenceResponse): boolean {
  if (typeof payload.enabled === "boolean") {
    return payload.enabled;
  }
  return false;
}

export async function getServerNotificationPreferencesEnabled(): Promise<boolean> {
  const response = await apiGet<NotificationPreferenceResponse>(
    "/users/notifications/enabled",
  );
  return readEnabledFlag(response ?? {});
}

export async function sendNotificationTokenToBackend(
  token: string,
): Promise<void> {
  const normalizedToken = token.trim();

  if (!normalizedToken) {
    throw new Error("Push token is required");
  }

  await apiPost<unknown>("/users/notifications/token", {
    token: normalizedToken,
  });
  return;
}
