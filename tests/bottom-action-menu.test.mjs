import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

function menu(dismissible = true) {
  const module = { exports: {} };
  const source = fs.readFileSync(new URL("../components/shared/BottomActionMenu.web.tsx", import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const load = (name) => {
    if (name === "react") return { useEffect() {}, useId: () => "title", useRef: (current) => ({ current }) };
    if (name === "react/jsx-runtime") return require(name);
    if (name === "react-i18next") return { useTranslation: () => ({ t: (key) => key }) };
    if (name === "./AppIcon") return { AppIcon: "Icon" };
    if (name.endsWith(".css")) return {};
    throw new Error(name);
  };
  vm.runInNewContext(`(function(require, module, exports) { ${output}\n})`, { HTMLDialogElement: { prototype: {} } })(load, module, module.exports);
  return module.exports.BottomActionMenu({ visible: true, title: "Account", onClose() {}, dismissible }).props;
}

function gesture(props, startY, endY) {
  let closed = false;
  let consumed = false;
  const dialog = { getBoundingClientRect: () => ({ left: 0, right: 390, top: 300, bottom: 844 }), close: () => { closed = true; } };
  const event = (y) => ({ currentTarget: dialog, clientX: 100, clientY: y, preventDefault() {}, stopPropagation() { consumed = true; } });
  props.onPointerDown(event(startY));
  props.onPointerUp?.(event(endY));
  assert.equal(closed, false, "keep background blocked until the click is consumed");
  props.onClick?.(event(endY));
  return { closed, consumed };
}

test("outside tap consumes the click before dismissing so it cannot activate an account", () => {
  assert.deepEqual(gesture(menu(), 150, 150), { closed: true, consumed: true });
});

test("inside taps and drags from the panel to the backdrop keep the menu open", () => {
  assert.equal(gesture(menu(), 400, 400).closed, false);
  assert.equal(gesture(menu(), 400, 150).closed, false);
});

test("outside taps cannot dismiss while submitting", () => {
  assert.equal(gesture(menu(false), 150, 150).closed, false);
});
