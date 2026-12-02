import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);

// Exercise the screen's real event handlers without loading Expo native modules.
function screenWithDelete(deleteCategoryById) {
  const state = [];
  let cursor = 0;
  const hooks = {
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = index === 0 ? false : initial;
      return [state[index], (next) => { state[index] = typeof next === "function" ? next(state[index]) : next; }];
    },
    useRef(initial) {
      const index = cursor++;
      return state[index] ??= { current: initial };
    },
    useMemo: (fn) => fn(),
    useEffect() {},
  };
  const module = { exports: {} };
  const source = fs.readFileSync(new URL("../app/tabs/categories.tsx", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const load = (name) => {
    if (name === "react") return hooks;
    if (name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return new Proxy({ Alert: { alert() {} } }, { get: (target, key) => target[key] ?? key });
    if (name === "react-i18next") return { useTranslation: () => ({ t: (key) => key }) };
    if (name.endsWith("app-theme")) return { useAppTheme: () => ({ colors: {} }) };
    if (name.endsWith("categories.service")) return { deleteCategoryById, getCategories: async () => [] };
    if (name.endsWith("auth.service")) return { getAuthUserSnapshot: () => null };
    if (name.endsWith("resolve-api-error-message")) return { resolveApiErrorMessage: () => "Deletion failed" };
    if (name.endsWith("/toast")) return { showSuccessToast() {}, showErrorToast() {} };
    return new Proxy({}, { get: (_, key) => key });
  };
  vm.runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(load, module, module.exports);
  return () => { cursor = 0; return module.exports.default(); };
}

function find(tree, type) {
  if (!tree || typeof tree !== "object") return undefined;
  if (tree.type === type) return tree;
  return [tree.props?.children].flat(Infinity).map((child) => find(child, type)).find(Boolean);
}

function request(render) {
  const list = find(render(), "FlatList");
  const row = list.props.renderItem({ item: { id: "cat-1", label: "Food", color: "#123456", totalSpent: 0 } });
  button(row, "categories.actions.delete").props.onPress();
}

function button(tree, label) {
  const buttons = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (node.type === "Pressable" && find(node, "Text")?.props.children === label) buttons.push(node);
    [node.props?.children].flat(Infinity).forEach(visit);
  }
  visit(tree);
  assert.equal(buttons.length, 1, `Expected button ${label}`);
  return buttons[0];
}

{
  test("opens confirmation on web and deletes only after confirming", async () => {
    const deleted = [];
    const render = screenWithDelete(async (id) => deleted.push(id));
    request(render);
    const dialog = find(render(), "BottomActionMenu");
    assert.ok(dialog?.props.visible, "A visible cross-platform confirmation is required");
    assert.deepEqual(deleted, []);
    await button(dialog, "categories.delete.confirm").props.onPress();
    assert.deepEqual(deleted, ["cat-1"]);
    assert.ok(!find(render(), "BottomActionMenu")?.props.visible);
  });
}

test("cancel leaves the category intact", () => {
  const deleted = [];
  const render = screenWithDelete(async (id) => deleted.push(id));
  request(render);
  button(render(), "common.cancel").props.onPress();
  assert.deepEqual(deleted, []);
  assert.ok(!find(render(), "BottomActionMenu")?.props.visible);
});

test("confirmation cannot submit twice while deleting", async () => {
  let finish;
  const deleted = [];
  const render = screenWithDelete((id) => { deleted.push(id); return new Promise((resolve) => { finish = resolve; }); });
  request(render);
  const confirm = button(render(), "categories.delete.confirm");
  const pending = confirm.props.onPress();
  confirm.props.onPress();
  assert.deepEqual(deleted, ["cat-1"]);
  assert.equal(button(render(), "common.cancel").props.disabled, true);
  assert.equal(find(render(), "BottomActionMenu").props.dismissible, false);
  finish();
  await pending;
});

test("failed deletion keeps confirmation open for retry", async () => {
  let attempts = 0;
  const render = screenWithDelete(async () => { if (++attempts === 1) throw new Error("offline"); });
  request(render);
  await button(render(), "categories.delete.confirm").props.onPress();
  assert.ok(find(render(), "BottomActionMenu")?.props.visible);
  assert.equal(button(render(), "categories.delete.confirm").props.disabled, false);
  await button(render(), "categories.delete.confirm").props.onPress();
  assert.equal(attempts, 2);
  assert.ok(!find(render(), "BottomActionMenu")?.props.visible);
});

test("General has no delete action", () => {
  const render = screenWithDelete(async () => assert.fail("must not delete General"));
  const row = find(render(), "FlatList").props.renderItem({ item: { id: "general", label: "General", color: "#123456", totalSpent: 0 } });
  assert.equal(find(row, "Pressable"), undefined);
});
