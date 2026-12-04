const allowedRoutes = new Set(['/tabs/recurringTransactions', '/tabs/notificationPreferences', '/tabs/goals', '/tabs/transactions']);

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data?.json() ?? {}; } catch { /* Always show a visible notification. */ }
  const url = allowedRoutes.has(payload.url) ? payload.url : '/';
  const title = typeof payload.title === 'string' && payload.title.trim() ? payload.title : 'Fintor';
  event.waitUntil(self.registration.showNotification(title, {
    body: typeof payload.body === 'string' ? payload.body : '',
    icon: '/pwa/icon-192.png',
    data: { url },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = allowedRoutes.has(event.notification.data?.url) ? event.notification.data.url : '/';
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = clients.find((client) => new URL(client.url).origin === self.location.origin);
    if (app) {
      await app.focus();
      app.postMessage({ type: 'fintor-notification-open', url });
    } else {
      await self.clients.openWindow(url);
    }
  })());
});
