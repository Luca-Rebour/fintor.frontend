import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
function gesture(onRefresh, { scrollTop = 0, refreshing = false } = {}) {
  const listeners = new Map();
  const scroll = { scrollTop, tagName: "DIV", style: {} };
  const host = { lastElementChild: scroll, style: {}, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: (name) => listeners.delete(name) };
  scroll.parentElement = host;
  let refIndex = 0;
  let cleanup;
  const hooks = {
    useRef: () => ({ current: refIndex++ === 0 ? host : false }),
    useState: (value) => [value, () => {}],
    useEffect: (effect) => { cleanup = effect(); },
  };
  const module = { exports: {} };
  const { outputText } = ts.transpileModule(fs.readFileSync(new URL("../components/shared/AppRefreshControl.web.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const load = (name) => {
    if (name === "react") return hooks;
    if (name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return { View: "View", Text: "Text", ActivityIndicator: "ActivityIndicator" };
    if (name === "react-i18next") return { useTranslation: () => ({ t: (key) => key }) };
    if (name === "./app-theme") return { useAppTheme: () => ({ colors: {} }) };
    throw new Error(name);
  };
  vm.runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(load, module, module.exports);
  module.exports.AppRefreshControl({ onRefresh, refreshing });
  const send = (type, x = 0, y = 0) => listeners.get(type)?.({ target: scroll, touches: [{ clientX: x, clientY: y }], cancelable: true, preventDefault() {} });
  return { send, cleanup, listeners };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("a downward pull from the top refreshes once and waits for completion", async () => {
  let requests = 0;
  let finish;
  const { send } = gesture(() => { requests++; return new Promise((resolve) => { finish = resolve; }); });
  for (let attempt = 0; attempt < 2; attempt++) {
    send("touchstart"); send("touchmove", 0, 150); send("touchend");
    await tick();
  }
  assert.equal(requests, 1);
  finish();
  await tick();
  send("touchstart"); send("touchmove", 0, 150); send("touchend");
  await tick();
  assert.equal(requests, 2);
  finish();
});

test("short, horizontal, cancelled and scrolled gestures do not refresh", async () => {
  let requests = 0;
  for (const [options, x, y, cancel] of [[{}, 0, 50], [{}, 180, 150], [{}, 0, 150, true], [{ scrollTop: 10 }, 0, 150], [{ refreshing: true }, 0, 150]]) {
    const { send, cleanup, listeners } = gesture(() => { requests++; }, options);
    send("touchstart"); send("touchmove", x, y);
    if (cancel) send("touchcancel");
    send("touchend");
    cleanup();
    assert.equal(listeners.size, 0);
  }
  await tick();
  assert.equal(requests, 0);
});

test("a failed refresh releases the gesture for retry", async () => {
  let requests = 0;
  const { send } = gesture(async () => { requests++; throw new Error("offline"); });
  for (let i = 0; i < 2; i++) {
    send("touchstart"); send("touchmove", 0, 150); send("touchend");
    await tick();
  }
  assert.equal(requests, 2);
});
