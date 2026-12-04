import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function notificationsService(zone) {
  const calls = [];
  let savedTime = "20:00";
  const module = { exports: {} };
  const { outputText } = ts.transpileModule(fs.readFileSync(new URL("../services/notifications.service.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const context = {
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) },
  };
  vm.runInNewContext(`(function(require, module, exports) { ${outputText}\n})`, context)(
    () => ({
      apiGet: async () => ({ time: savedTime }),
      apiPut: async (url, body) => { calls.push({ url, body }); if (body.time) savedTime = body.time; },
    }), module, module.exports,
  );
  return { service: module.exports, calls };
}

test("daily reminder synchronization sends the device zone and supported language", async () => {
  const { service, calls } = notificationsService("America/Montevideo");
  await service.syncDailyExpenseReminder("es-UY");
  assert.equal(calls[0].url, "/users/notifications/daily-reminder");
  assert.equal(calls[0].body.timeZoneId, "America/Montevideo");
  assert.equal(calls[0].body.language, "es");
  await service.syncDailyExpenseReminder("fr");
  assert.equal(calls[1].body.language, "en");
});

test("an unavailable device zone never silently schedules at UTC", async () => {
  const { service, calls } = notificationsService(undefined);
  await service.syncDailyExpenseReminder("en");
  assert.equal(calls.length, 0);
});

test("a custom reminder time can be saved and loaded without foreground sync resetting it", async () => {
  const { service, calls } = notificationsService("America/Montevideo");
  assert.equal((await service.getDailyExpenseReminder()).time, "20:00");
  await service.syncDailyExpenseReminder("es", "09:45");
  assert.equal(calls[0].body.time, "09:45");
  await service.syncDailyExpenseReminder("en");
  assert.equal(calls[1].body.time, undefined);
  assert.equal((await service.getDailyExpenseReminder()).time, "09:45");
});

test("web push keeps the daily reminder destination and opens Movements", async () => {
  const listeners = new Map();
  let notification;
  let notificationTitle;
  let destination;
  const self = {
    addEventListener: (name, fn) => listeners.set(name, fn),
    registration: { showNotification: async (title, options) => { notificationTitle = title; notification = options; } },
    clients: { matchAll: async () => [], openWindow: async (url) => { destination = url; } },
  };
  vm.runInNewContext(fs.readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), { self, URL });
  let pending;
  listeners.get("push")({ data: { json: () => ({ title: "¿Registraste tus gastos?", body: "¡Recuerda registrar los gastos del día de hoy!", url: "/tabs/transactions" }) }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(notificationTitle, "¿Registraste tus gastos?");
  assert.equal(notification.body, "¡Recuerda registrar los gastos del día de hoy!");
  assert.equal(notification.data.url, "/tabs/transactions");
  listeners.get("notificationclick")({ notification: { ...notification, close() {} }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(destination, "/tabs/transactions");
  for (const title of [undefined, "", "   ", 42]) {
    listeners.get("push")({ data: { json: () => ({ title, body: "Legacy notification" }) }, waitUntil: (promise) => { pending = promise; } });
    await pending;
    assert.equal(notificationTitle, "Fintor");
  }
});

test("native notification taps wait for authentication, open Movements once and reject other destinations", async () => {
  const source = fs.readFileSync(new URL("../components/shared/useNotificationNavigation.native.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  let response = { actionIdentifier: "default", notification: { request: { identifier: "daily-1", content: { data: { url: "/tabs/transactions" } } } } };
  const navigations = [];
  let cleared = 0;
  const handled = { current: null };
  const module = { exports: {} };
  const load = (name) => {
    if (name === "react") return { useRef: () => handled, useEffect: (effect) => effect() };
    if (name === "expo-router") return { useRouter: () => ({ navigate: (url) => navigations.push(url) }) };
    if (name === "expo-notifications") return {
      DEFAULT_ACTION_IDENTIFIER: "default", useLastNotificationResponse: () => response,
      setNotificationHandler() {}, clearLastNotificationResponseAsync: async () => { cleared++; },
    };
    throw new Error(name);
  };
  vm.runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(load, module, module.exports);
  const hook = module.exports.useNotificationNavigation;
  hook(false);
  assert.equal(navigations.length, 0);
  hook(true);
  hook(true);
  assert.deepEqual(navigations, ["/tabs/transactions"]);
  assert.equal(cleared, 1);
  response = { actionIdentifier: "default", notification: { request: { identifier: "other", content: { data: { url: "https://other.example" } } } } };
  hook(true);
  assert.equal(navigations.length, 1);
});
