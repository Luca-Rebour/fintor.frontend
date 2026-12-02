import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const user = { id: "user-1", name: "Ana", lastName: "Test", email: "ana@example.com", baseCurrencyCode: "USD" };

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

function browser() {
  return {
    localStorage: storage(), sessionStorage: storage(),
    isSecureContext: false, location: { href: "http://localhost:8081/", origin: "http://localhost:8081" },
  };
}

function server() {
  return {
    cookie: false, status: 200, calls: [],
    async fetch(url, config) {
      this.calls.push({ url, ...config });
      let status = 200;
      let payload;
      if (url.endsWith("/auth/login") || url.endsWith("/users/create-user")) {
        if (config.headers["X-Fintor-Web-Session"]) this.cookie = JSON.parse(config.body).rememberSession;
        payload = { token: "valid-token", user };
      } else if (url.endsWith("/auth/logout")) {
        this.cookie = false;
        payload = {};
      } else {
        status = this.status;
        if (status === 200 && config.headers.Authorization !== "Bearer valid-token" &&
            !(this.cookie && config.headers["X-Fintor-Web-Session"])) status = 401;
        payload = status === 200 ? user : { message: "Session unavailable" };
      }
      return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
    },
  };
}

// Load real auth, transport, mappers and storage into a fresh JS runtime on each
// simulated reload. Only native modules and the network boundary are replaced.
function app(window, backend, { platform = "web", secureStore = {}, apiUrl = "http://api.example/api" } = {}) {
  const context = vm.createContext({ window, URL, fetch: backend.fetch.bind(backend) });
  const modules = new Map();
  function load(file) {
    if (modules.has(file)) return modules.get(file).exports;
    const module = { exports: {} };
    modules.set(file, module);
    const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const require = (specifier) => {
      if (specifier === "expo-secure-store") return secureStore;
      if (specifier === "react-native") return { Platform: { OS: platform } };
      if (specifier === "../constants/env") return { API_BASE_URL: apiUrl, buildApiUrl: (route) => `${apiUrl}${route}` };
      if (!specifier.startsWith(".")) throw new Error(`Unexpected dependency: ${specifier}`);
      return load(path.resolve(path.dirname(file), `${specifier}.ts`));
    };
    vm.runInContext(`(function(require, module, exports) { ${outputText}\n})`, context, { filename: file })(require, module, module.exports);
    return module.exports;
  }
  return load(path.join(root, "services/auth.service.ts"));
}

test("cross-origin web session survives reload and reopening the browser", async () => {
  const window = browser();
  const backend = server();
  await app(window, backend).signInWithEmail(user.email, "password");
  assert.equal((await app(window, backend).loadAuthenticatedUser()).id, user.id);
  window.sessionStorage = storage();
  assert.equal((await app(window, backend).loadAuthenticatedUser()).id, user.id);
  assert.equal(backend.calls.at(-1).headers.Authorization, "Bearer valid-token");
});

test("opting out keeps the session on reload but removes previous persistent login", async () => {
  const window = browser();
  const backend = server();
  await app(window, backend).signInWithEmail(user.email, "password", true);
  await app(window, backend).signInWithEmail(user.email, "password", false);
  assert.equal(window.localStorage.getItem("auth.jwt"), null);
  assert.equal((await app(window, backend).loadAuthenticatedUser()).id, user.id);
  window.sessionStorage = storage();
  assert.equal(await app(window, backend).loadAuthenticatedUser(), null);
});

test("sign out removes credentials so a reload cannot restore the session", async () => {
  const window = browser();
  const backend = server();
  const service = app(window, backend);
  await service.signInWithEmail(user.email, "password");
  await service.signOut();
  assert.equal(service.getAuthUserSnapshot(), null);
  assert.equal(await app(window, backend).loadAuthenticatedUser(), null);
});

test("expired or rejected credentials are removed", async () => {
  const window = browser();
  const backend = server();
  await app(window, backend).signInWithEmail(user.email, "password");
  backend.status = 401;
  assert.equal(await app(window, backend).loadAuthenticatedUser(), null);
  assert.equal(window.localStorage.getItem("auth.jwt"), null);
});

test("temporary server failures preserve credentials for retry", async () => {
  const window = browser();
  const backend = server();
  await app(window, backend).signInWithEmail(user.email, "password");
  backend.status = 503;
  await assert.rejects(app(window, backend).loadAuthenticatedUser(), (error) => error.status === 503);
  backend.status = 200;
  assert.equal((await app(window, backend).loadAuthenticatedUser()).id, user.id);
});

test("secure same-origin sessions use cookies without saving JWTs in browser storage", async () => {
  const window = browser();
  window.isSecureContext = true;
  window.location = { href: "https://fintor.example/", origin: "https://fintor.example" };
  const backend = server();
  const options = { apiUrl: "https://fintor.example/api" };
  await app(window, backend, options).signInWithEmail(user.email, "password");
  assert.equal(window.localStorage.getItem("auth.jwt"), null);
  assert.equal(window.sessionStorage.getItem("auth.jwt"), null);
  const reloaded = app(window, backend, options);
  assert.equal((await reloaded.loadAuthenticatedUser()).id, user.id);
  assert.equal(backend.calls.at(-1).headers.Authorization, undefined);
  await reloaded.signOut();
  assert.equal(await app(window, backend, options).loadAuthenticatedUser(), null);
});

test("native sessions continue to persist through SecureStore", async () => {
  const persisted = storage();
  const secureStore = {
    setItemAsync: async (key, value) => persisted.setItem(key, value),
    getItemAsync: async (key) => persisted.getItem(key),
    deleteItemAsync: async (key) => persisted.removeItem(key),
  };
  const options = { platform: "ios", secureStore };
  const backend = server();
  await app(undefined, backend, options).signInWithEmail(user.email, "password");
  const reopened = app(undefined, backend, options);
  assert.equal((await reopened.loadAuthenticatedUser()).id, user.id);
  await reopened.signOut();
  assert.equal(await app(undefined, backend, options).loadAuthenticatedUser(), null);
});

test("signup sessions also survive a web reload", async () => {
  const window = browser();
  const backend = server();
  await app(window, backend).signUpWithEmail("Ana", "Test", user.email, "password", "1990-01-01", "USD");
  assert.equal((await app(window, backend).loadAuthenticatedUser()).id, user.id);
});

test("blocked browser storage still allows login for the current runtime", async () => {
  const window = browser();
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(window, name, { get() { throw new Error("Storage blocked"); } });
  }
  const backend = server();
  const service = app(window, backend);
  await service.signInWithEmail(user.email, "password");
  assert.equal((await service.loadAuthenticatedUser()).id, user.id);
  await service.signOut();
  assert.equal(await service.loadAuthenticatedUser(), null);
});
