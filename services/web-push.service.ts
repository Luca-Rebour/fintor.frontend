import { apiGet, apiPost } from "./api.client";

const path = "/users/notifications/web-push";

export function webPushAvailability() {
  if (typeof window === "undefined" || !window.isSecureContext) return "httpsRequired";
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
  if (ios && !standalone) return "installRequired";
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return "unsupported";
  return "available";
}

export async function prepareWebPush() {
  const [{ publicKey }] = await Promise.all([
    apiGet<{ publicKey: string }>(`${path}/public-key`),
    navigator.serviceWorker.register("/sw.js"),
  ]);
  const registration = await navigator.serviceWorker.ready;
  const applicationServerKey = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
  const subscription = await registration.pushManager.getSubscription();
  const enabled = subscription && Notification.permission === "granted"
    ? (await apiPost<{ enabled: boolean }>(`${path}/status`, { endpoint: subscription.endpoint })).enabled : false;
  return { registration, applicationServerKey, enabled };
}

export async function enableWebPush({ registration, applicationServerKey }: Awaited<ReturnType<typeof prepareWebPush>>, language: string) {
  // Permission must be requested directly from the user action on iOS.
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") return false;

  let subscription = await registration.pushManager.getSubscription();
  const previousKey = subscription?.options.applicationServerKey;
  if (subscription && previousKey && !new Uint8Array(previousKey).every((byte, index) => byte === applicationServerKey[index])) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ applicationServerKey, userVisibleOnly: true });
  const { keys } = subscription.toJSON();
  await apiPost(`${path}/subscribe`, { endpoint: subscription.endpoint, p256dh: keys?.p256dh, auth: keys?.auth, language: language.startsWith("es") ? "es" : "en" });
  return true;
}

export async function disableWebPush(registration?: ServiceWorkerRegistration) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const worker = registration ?? await navigator.serviceWorker.getRegistration();
  const subscription = await worker?.pushManager?.getSubscription();
  if (!subscription) return;
  const [server, browser] = await Promise.allSettled([
    apiPost(`${path}/unsubscribe`, { endpoint: subscription.endpoint }),
    subscription.unsubscribe(),
  ]);
  if (server.status === "rejected" && (browser.status === "rejected" || !browser.value)) throw server.reason;
}

export async function sendWebPushTest(registration: ServiceWorkerRegistration) {
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) throw new Error("Push subscription unavailable");
  await apiPost(`${path}/test`, { endpoint: subscription.endpoint });
}
